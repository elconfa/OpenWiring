// Rete della libreria dei simboli della comunità: indice e file dal sito della libreria; invio con
// l'account GitHub (accesso con codice da confermare nel browser, poi fork, ramo, file e pull request).
// La chiave di accesso si salva cifrata dal sistema operativo; senza cifratura resta solo in memoria.
import { kvGet, kvSet } from './storage';
import { COMMUNITY_REPO, COMMUNITY_SITE, DECLARATION } from '../model/community';
import { parseLibraryIndex, type LibraryIndex } from '../model/communityItems';
import { tx } from '../i18n/ui';

/**
 * Client ID dell'applicazione OAuth «OpenWiring» registrata su GitHub con il device flow attivo (non è
 * un segreto). Vuoto = invio con l'account non disponibile, resta quello dal browser.
 */
export const GITHUB_CLIENT_ID = 'Ov23li1MqbmEGBfEXAA3';
const TOKEN_KEY = 'communityGithubToken';
let memoryToken: string | undefined;

const bridge = () => (typeof window !== 'undefined' ? window.elettro : undefined);

async function http(url: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<{ status: number; text: string }> {
  const b = bridge();
  if (b?.communityHttp) return b.communityHttp({ url, ...init });
  const res = await fetch(url, init);
  return { status: res.status, text: await res.text() };
}

export async function fetchIndex(): Promise<LibraryIndex> {
  const r = await http(`${COMMUNITY_SITE}index.json?t=${Date.now()}`);
  if (r.status !== 200) throw new Error(tx('Libreria della comunità non raggiungibile (HTTP {0})', r.status));
  return parseLibraryIndex(r.text);
}

/** File di un simbolo, cartiglio o articolo della libreria */
export async function fetchItemText(e: { path: string }, label: string): Promise<string> {
  const r = await http(COMMUNITY_SITE + e.path.split('/').map(encodeURIComponent).join('/'));
  if (r.status !== 200) throw new Error(tx('{0}: non scaricato (HTTP {1})', label, r.status));
  return r.text;
}

export const accountAvailable = () => !!GITHUB_CLIENT_ID && !!bridge()?.communityHttp;

export async function savedToken(): Promise<string | undefined> {
  if (memoryToken) return memoryToken;
  const enc = await kvGet<string>(TOKEN_KEY);
  if (!enc) return undefined;
  const t = await bridge()?.decrypt?.(enc);
  if (t) memoryToken = t;
  return t ?? undefined;
}

export async function forgetToken() {
  memoryToken = undefined;
  await kvSet(TOKEN_KEY, '');
}

async function keepToken(t: string) {
  memoryToken = t;
  const enc = await bridge()?.encrypt?.(t);
  if (enc) await kvSet(TOKEN_KEY, enc);
}

const form = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');

export interface DeviceCode { device_code: string; user_code: string; verification_uri: string; interval: number; expires_in: number }

/** Primo passo dell'accesso: codice da scrivere nella pagina di GitHub */
export async function startLogin(): Promise<DeviceCode> {
  const r = await http('https://github.com/login/device/code', {
    method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form({ client_id: GITHUB_CLIENT_ID, scope: 'public_repo' }),
  });
  const j = JSON.parse(r.text) as DeviceCode & { error?: string };
  if (r.status !== 200 || !j.device_code) throw new Error(tx('Accesso a GitHub non riuscito: {0}', j.error ?? r.status));
  return j;
}

/** Attende la conferma nel browser; restituisce il nome dell'account */
export async function waitLogin(dc: DeviceCode, cancelled: () => boolean): Promise<string> {
  let wait = Math.max(5, dc.interval) * 1000;
  const end = Date.now() + dc.expires_in * 1000;
  while (Date.now() < end) {
    await new Promise(r => setTimeout(r, wait));
    if (cancelled()) throw new Error(tx('Accesso annullato'));
    const r = await http('https://github.com/login/oauth/access_token', {
      method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ client_id: GITHUB_CLIENT_ID, device_code: dc.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }),
    });
    const j = JSON.parse(r.text) as { access_token?: string; error?: string };
    if (j.access_token) { await keepToken(j.access_token); return (await me(j.access_token)).login; }
    if (j.error === 'slow_down') wait += 5000;
    else if (j.error && j.error !== 'authorization_pending') throw new Error(tx('Accesso a GitHub non riuscito: {0}', j.error));
  }
  throw new Error(tx('Codice scaduto: riprova'));
}

async function api<T>(token: string, path: string, method = 'GET', body?: unknown): Promise<{ status: number; data: T }> {
  const r = await http(`https://api.github.com${path}`, {
    method, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data: T;
  try { data = JSON.parse(r.text) as T; } catch { data = undefined as T; }
  return { status: r.status, data };
}

export async function me(token: string): Promise<{ login: string }> {
  const r = await api<{ login: string; message?: string }>(token, '/user');
  if (r.status !== 200) throw new Error(tx('Account GitHub non valido: collegalo di nuovo'));
  return r.data;
}

const b64 = (s: string) => { const u = new TextEncoder().encode(s); let bin = ''; for (const c of u) bin += String.fromCharCode(c); return btoa(bin); };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

/**
 * Pull request con i file (simboli, cartigli, articoli): nel fork dell'utente (creato se manca) un ramo
 * nuovo con i file, poi la richiesta di unione nel repository della comunità. Il responsabile del
 * repository lavora su un ramo suo.
 */
export async function sendPullRequest(build: (github: string) => Promise<{ path: string; text: string; label: string }[]>, author: string, log: (s: string) => void): Promise<string> {
  const token = await savedToken();
  if (!token) throw new Error(tx('Collega prima l\'account GitHub'));
  const { login } = await me(token);
  const [owner, repo] = COMMUNITY_REPO.split('/');
  let target = owner;
  if (login.toLowerCase() !== owner.toLowerCase()) {
    log(tx('Copia del repository nel tuo account (fork)…'));
    const f = await api<{ owner?: { login: string } }>(token, `/repos/${COMMUNITY_REPO}/forks`, 'POST', { default_branch_only: true });
    if (f.status >= 300) throw new Error(tx('Fork non riuscito (HTTP {0})', f.status));
    target = login;
    for (let i = 0; i < 20; i++) {
      if ((await api(token, `/repos/${target}/${repo}/git/ref/heads/main`)).status === 200) break;
      await sleep(3000);
    }
    await api(token, `/repos/${target}/${repo}/merge-upstream`, 'POST', { branch: 'main' });
  }
  const ref = await api<{ object: { sha: string } }>(token, `/repos/${target}/${repo}/git/ref/heads/main`);
  if (ref.status !== 200) throw new Error(tx('Repository non raggiungibile (HTTP {0})', ref.status));
  const branch = `invio-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const mk = await api(token, `/repos/${target}/${repo}/git/refs`, 'POST', { ref: `refs/heads/${branch}`, sha: ref.data.object.sha });
  if (mk.status >= 300) throw new Error(tx('Ramo non creato (HTTP {0})', mk.status));
  const files = await build(login);
  for (const f of files) {
    log(tx('Invio di «{0}»…', f.label));
    const enc = f.path.split('/').map(encodeURIComponent).join('/');
    const old = await api<{ sha?: string }>(token, `/repos/${target}/${repo}/contents/${enc}?ref=${branch}`);
    const put = await api(token, `/repos/${target}/${repo}/contents/${enc}`, 'PUT', {
      message: `${f.path.split('/')[0]}: ${f.label}`, content: b64(f.text), branch, ...(old.status === 200 && old.data.sha ? { sha: old.data.sha } : {}),
    });
    if (put.status >= 300) throw new Error(tx('{0}: file non inviato (HTTP {1})', f.label, put.status));
  }
  const names = files.map(f => f.label);
  const pr = await api<{ html_url?: string; message?: string }>(token, `/repos/${COMMUNITY_REPO}/pulls`, 'POST', {
    title: `Invio: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''}`,
    head: target === owner ? branch : `${login}:${branch}`, base: 'main',
    body: `Inviati da OpenWiring con l'account @${login} (autore: ${author.trim()}).\n\n- [x] ${DECLARATION}\n`,
  });
  if (pr.status >= 300 || !pr.data.html_url) throw new Error(tx('Pull request non creata: {0}', pr.data.message ?? pr.status));
  return pr.data.html_url;
}
