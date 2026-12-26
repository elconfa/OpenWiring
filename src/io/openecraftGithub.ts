// OpenECraft su GitHub (nilres/OpenECraft, ramo master): lettura delle regole e dei cataloghi, scaricamento dei
// cataloghi e invio di articoli con una pull request fatta con l'account GitHub dell'utente (fork, un commit solo
// con tutti i file, ramo e richiesta di unione; il responsabile può correggere sul ramo, come ha fatto per le
// prime PR). La logica è in openecraftContrib.ts; qui solo la rete.
// Nell'app desktop le richieste passano da Electron (community-http, indirizzi consentiti): api.github.com e,
// solo in lettura, raw.githubusercontent.com/nilres/OpenECraft/.
import { savedToken, me } from './communityNet';
import { OEC_REPO, OEC_BRANCH, OEC_CATALOGS, OEC_PART_RS, parseOecRules, catalogPrefix, catalogNumbers, type OecRules, type OecTarget } from './openecraftContrib';
import { openEcraftFromFiles, type OecPart } from './openecraftParts';
import { tx } from '../i18n/ui';

type Http = (req: { url: string; method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ status: number; text: string }>;

const defaultHttp: Http = async req => {
  const b = typeof window !== 'undefined' ? window.elettro : undefined;
  if (b?.communityHttp) return b.communityHttp(req);
  const res = await fetch(req.url, { method: req.method, headers: req.headers, body: req.body });
  return { status: res.status, text: await res.text() };
};
let http: Http = defaultHttp;
/** Per i test: rete finta */
export const setOecHttp = (h?: Http) => { http = h ?? defaultHttp; };

const RAW = `https://raw.githubusercontent.com/${OEC_REPO}/${OEC_BRANCH}/`;

async function api<T>(path: string, opts: { method?: string; body?: unknown; token?: string } = {}): Promise<{ status: number; data: T }> {
  const token = opts.token ?? await savedToken().catch(() => undefined);
  const r = await http({
    url: `https://api.github.com${path}`, method: opts.method ?? 'GET',
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data: T;
  try { data = JSON.parse(r.text) as T; } catch { data = undefined as T; }
  return { status: r.status, data };
}

const fail = (what: string, status: number) => new Error(status === 403 || status === 429
  ? tx('{0}: GitHub ha raggiunto il limite di richieste; collega l\'account GitHub o riprova fra un\'ora', what)
  : tx('{0}: GitHub ha risposto HTTP {1}', what, status));

/** File del loro repository (ramo master) */
export async function rawFile(path: string): Promise<string> {
  let r: { status: number; text: string };
  try { r = await http({ url: RAW + path.split('/').map(encodeURIComponent).join('/') }); } catch (e) {
    throw new Error(tx('GitHub non raggiungibile ({0})', (e as Error).message ?? String(e)));
  }
  if (r.status !== 200) throw fail(path, r.status);
  return r.text;
}

/** Regole (gruppi, sottogruppi, tipi di funzione) dal loro part.rs */
export async function loadRules(): Promise<OecRules> {
  const r = parseOecRules(await rawFile(OEC_PART_RS));
  if (!Object.keys(r.groups).length || !r.kinds.size) throw new Error(tx('Non riesco a leggere i gruppi di OpenECraft: forse hanno cambiato il formato di part.rs'));
  return r;
}

export interface OecCatalogDir { id: string; sha: string }

/** Cartelle dei cataloghi, con lo SHA che cambia quando cambia un file dentro */
export async function listCatalogDirs(): Promise<OecCatalogDir[]> {
  const r = await api<{ name: string; sha: string; type: string }[]>(`/repos/${OEC_REPO}/contents/${OEC_CATALOGS}?ref=${OEC_BRANCH}`);
  if (r.status !== 200 || !Array.isArray(r.data)) throw fail(tx('Cataloghi di OpenECraft'), r.status);
  return r.data.filter(e => e.type === 'dir').map(e => ({ id: e.name, sha: e.sha }));
}

/** File di un catalogo (percorso relativo alla sua cartella → SHA del file) */
export async function catalogFiles(dir: OecCatalogDir): Promise<Map<string, string>> {
  const r = await api<{ tree?: { path: string; sha: string; type: string }[]; truncated?: boolean }>(`/repos/${OEC_REPO}/git/trees/${dir.sha}?recursive=1`);
  if (r.status !== 200 || !r.data?.tree) throw fail(dir.id, r.status);
  return new Map(r.data.tree.filter(e => e.type === 'blob').map(e => [e.path, e.sha]));
}

const normName = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ü/g, 'ue').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Cartella del catalogo di un costruttore: stesso nome (Weidmüller → weidmueller), o il primo pezzo (Schneider → schneider_electric) */
export function catalogFor(manufacturer: string, dirs: OecCatalogDir[]): OecCatalogDir | undefined {
  const raw = manufacturer.toLowerCase().replace(/ü/g, 'ue').replace(/ö/g, 'oe').replace(/ä/g, 'ae');
  const n = normName(raw);
  return dirs.find(d => d.id === n) ?? dirs.find(d => d.id.split('_')[0] === n.split('_')[0]);
}

/** Catalogo di destinazione per l'invio: costruttore, prefisso, codici presenti e catalog.json */
export async function loadTarget(dir: OecCatalogDir): Promise<OecTarget> {
  const [files, json] = await Promise.all([catalogFiles(dir), rawFile(`${OEC_CATALOGS}/${dir.id}/catalog.json`)]);
  let manufacturer = '';
  try { manufacturer = (JSON.parse(json) as { catalog?: { manufacturer?: string } }).catalog?.manufacturer ?? ''; } catch { /* sotto */ }
  if (!manufacturer) throw new Error(tx('{0}: catalog.json senza costruttore', dir.id));
  const paths = [...files.keys()];
  return { id: dir.id, manufacturer, prefix: catalogPrefix(paths), catalogJson: json, numbers: catalogNumbers(paths) };
}

/** Scarica più file insieme (pochi alla volta) */
async function pool<T, R>(xs: T[], n: number, job: (x: T) => Promise<R>, progress?: (done: number) => void): Promise<R[]> {
  const out: R[] = new Array(xs.length);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(n, xs.length) }, async () => {
    while (next < xs.length) { const i = next++; out[i] = await job(xs[i]); progress?.(++done); }
  }));
  return out;
}

export interface DownloadedCatalog {
  id: string; name: string; manufacturer?: string; version?: string;
  parts: OecPart[];
  /** Codice → { percorso, SHA del file } per riconoscere poi gli aggiornamenti */
  files: Map<string, { path: string; sha: string }>;
  links: { kind?: string; url?: string; title?: string }[];
}

/** Catalogo intero (o solo i file indicati) dal ramo master */
export async function downloadCatalog(dir: OecCatalogDir, progress?: (done: number, total: number) => void, only?: Set<string>): Promise<DownloadedCatalog> {
  const files = await catalogFiles(dir);
  const wanted = [...files.keys()].filter(p => /\.json$/i.test(p) && (p === 'catalog.json' || (/^parts\//.test(p) && (!only || only.has(p)))));
  const texts = await pool(wanted, 8, async p => ({ name: p, text: await rawFile(`${OEC_CATALOGS}/${dir.id}/${p}`) }), d => progress?.(d, wanted.length));
  const cat = openEcraftFromFiles(texts);
  const byNumber = new Map<string, { path: string; sha: string }>();
  for (const t of texts) {
    try { const n = (JSON.parse(t.text) as { item?: { number?: string } }).item?.number; if (n) byNumber.set(n, { path: t.name, sha: files.get(t.name)! }); } catch { /* non è un articolo */ }
  }
  return {
    id: dir.id, name: cat?.catalog?.name ?? dir.id, manufacturer: cat?.catalog?.manufacturer, version: cat?.catalog?.version,
    parts: cat?.parts ?? [], files: byNumber, links: cat?.part_links ?? [],
  };
}

// --- Invio ---

const b64 = (s: string) => { const u = new TextEncoder().encode(s); let bin = ''; for (const c of u) bin += String.fromCharCode(c); return btoa(bin); };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export interface SentPr { url: string; number: number; login: string; branch: string }

/**
 * Pull request a nilres/OpenECraft: fork dell'utente (creato se manca), un commit con tutti i file sopra il
 * master attuale, ramo nuovo e richiesta di unione con le modifiche del responsabile ammesse.
 */
export async function sendOecPullRequest(files: { path: string; text: string }[], branch: string, pr: { title: string; message: string; body: string }, log: (s: string) => void, wait = sleep): Promise<SentPr> {
  const token = await savedToken();
  if (!token) throw new Error(tx('Collega prima l\'account GitHub'));
  const { login } = await me(token);
  const call = <T>(path: string, method = 'GET', body?: unknown) => api<T>(path, { method, body, token });
  log(tx('Copia di OpenECraft nel tuo account (fork)…'));
  const f = await call<{ full_name?: string }>(`/repos/${OEC_REPO}/forks`, 'POST', { default_branch_only: true });
  if (f.status >= 300 || !f.data?.full_name) throw fail(tx('Fork'), f.status);
  const fork = f.data.full_name;
  for (let i = 0; i < 20; i++) {
    if ((await call(`/repos/${fork}/git/ref/heads/${OEC_BRANCH}`)).status === 200) break;
    await wait(3000);
  }
  await call(`/repos/${fork}/merge-upstream`, 'POST', { branch: OEC_BRANCH });
  const head = await call<{ object: { sha: string } }>(`/repos/${OEC_REPO}/git/ref/heads/${OEC_BRANCH}`);
  if (head.status !== 200) throw fail(OEC_REPO, head.status);
  const base = await call<{ tree: { sha: string } }>(`/repos/${OEC_REPO}/git/commits/${head.data.object.sha}`);
  if (base.status !== 200) throw fail(OEC_REPO, base.status);
  log(tx('Invio di {0} file…', files.length));
  const blobs: { path: string; mode: string; type: string; sha: string }[] = [];
  for (const file of files) {
    const b = await call<{ sha: string }>(`/repos/${fork}/git/blobs`, 'POST', { content: b64(file.text), encoding: 'base64' });
    if (b.status >= 300) throw fail(file.path, b.status);
    blobs.push({ path: file.path, mode: '100644', type: 'blob', sha: b.data.sha });
  }
  const tree = await call<{ sha: string }>(`/repos/${fork}/git/trees`, 'POST', { base_tree: base.data.tree.sha, tree: blobs });
  if (tree.status >= 300) throw fail(tx('Albero dei file'), tree.status);
  const commit = await call<{ sha: string }>(`/repos/${fork}/git/commits`, 'POST', { message: pr.message, tree: tree.data.sha, parents: [head.data.object.sha] });
  if (commit.status >= 300) throw fail(tx('Commit'), commit.status);
  let name = branch;
  for (let i = 2; ; i++) {
    const ref = await call(`/repos/${fork}/git/refs`, 'POST', { ref: `refs/heads/${name}`, sha: commit.data.sha });
    if (ref.status < 300) break;
    if (ref.status !== 422 || i > 9) throw fail(tx('Ramo'), ref.status);
    name = `${branch}-${i}`;
  }
  log(tx('Apertura della pull request…'));
  const r = await call<{ html_url?: string; number?: number; message?: string }>(`/repos/${OEC_REPO}/pulls`, 'POST', {
    title: pr.title, head: `${fork.split('/')[0]}:${name}`, base: OEC_BRANCH, body: pr.body, maintainer_can_modify: true,
  });
  if (r.status >= 300 || !r.data?.html_url) throw new Error(tx('Pull request non creata: {0}', r.data?.message ?? r.status));
  return { url: r.data.html_url, number: r.data.number ?? 0, login, branch: name };
}

/** Stato di una pull request: aperta, unita o chiusa senza unione */
export async function prState(n: number): Promise<'open' | 'merged' | 'closed'> {
  const r = await api<{ state?: string; merged?: boolean }>(`/repos/${OEC_REPO}/pulls/${n}`);
  if (r.status !== 200) throw fail(`PR #${n}`, r.status);
  return r.data.merged ? 'merged' : r.data.state === 'open' ? 'open' : 'closed';
}

/** Account GitHub collegato (senza aprire niente) */
export async function linkedLogin(): Promise<string | undefined> {
  const t = await savedToken().catch(() => undefined);
  if (!t) return undefined;
  try { return (await me(t)).login; } catch { return undefined; }
}
