// Libreria della comunità: cartigli (titleblocks/) e articoli (parts/), e l'invio unico che mette insieme
// simboli, cartigli e articoli. Un articolo collegato a un simbolo personale porta con sé il simbolo
// (se si può condividere); i campi degli articoli sono solo quelli scritti dall'utente: niente prezzi,
// fornitori, foto, file o attributi dei cataloghi. Dei documenti vanno solo gli indirizzi web (schede
// tecniche e manuali pubblici del costruttore), la fonte dei dati dell'articolo.
import { oecFieldsOf } from '../io/oecItem';
import type { Part, SymbolDef, TitleBlockTemplate } from './types';
import { BUILTIN_SYMBOLS } from './symbols';
import {
  canonicalHash, COMMUNITY_LICENSE, COMMUNITY_REPO, COMMUNITY_SOURCE, COMMUNITY_SOURCE_OLD, ISSUE_MAX_CHARS, localStates, repoDir,
  repoSafeName, shareBlock, shareCategory, sharedSymbol, type CommunityEntry,
} from './community';
import { tx } from '../i18n/ui';
import { isWebDoc } from './partDocs';

export interface TitleBlockEntry { id: string; path: string; preview: string; name: string; author: string; license: string; h: string; updated?: string }
export interface PartEntry {
  id: string; path: string; partNr: string; manufacturer: string; typeNr: string; descr1: string; productGroup: string;
  symbolId?: string; preview?: string; author: string; license: string; h: string; updated?: string;
}
export interface LibraryIndex { symbols: CommunityEntry[]; titleblocks: TitleBlockEntry[]; parts: PartEntry[] }
export type ItemKind = keyof LibraryIndex;

/**
 * Provenienze degli articoli importati, che non si condividono: file dei produttori (XML, EDZ, ZIP, HTML),
 * listini (CSV), Excel, EPLAN Data Portal. Ogni altra provenienza (vuota, «ElettroCAD» o «OpenWiring» per gli
 * articoli scritti a mano, «inserimento manuale», libreria della comunità) si può condividere.
 * Uguale a IMPORTED_PART in scripts/lib.mjs del repository.
 */
export const IMPORTED_PART = /\.(xml|edz|zip|csv|xlsx?|html?)\b|EPLAN|Data Portal|\bEDZ\b|^Excel$/i;
/** Campi degli articoli che si condividono */
const PART_FIELDS = ['partNr', 'typeNr', 'orderNr', 'manufacturer', 'descr1', 'descr2', 'productGroup', 'subGroup', 'voltage', 'current', 'power', 'width', 'height', 'depth', 'weight', 'powerLoss', 'symbolId', 'functionTemplates', 'cable', 'kit', 'connectorType', 'terminal',
  // Campi di OpenECraft (come PART_FIELDS di scripts/lib.mjs nel repository OpenWiring-library)
  'descriptions', 'topGroup', 'identifier', 'techData', 'certificates', 'mounting', 'mountingData', 'accessory', 'accessoryMount',
  'accessories', 'fits', 'connectionPoints', 'oecExtra'] as const;
/**
 * Campi che arrivano solo con gli articoli presi da altri progetti (prezzo di listino, confezione, note e licenza del
 * loro file): quelli dell'utente restano suoi e non si inviano
 */
const UPSTREAM_ONLY_FIELDS = ['price', 'currency', 'priceUnit', 'packQty', 'qtyUnit', 'note', 'notes', 'license'] as const;
/** Documenti condivisi: al massimo 10 indirizzi web con nome e tipo */
const MAX_DOCS = 10;
export const sharedDocs = (docs: Part['docs']) => {
  // Come scripts/lib.mjs del repository: solo https, senza spazi
  const web = (docs ?? []).filter(d => /^https:\/\/[^\s"'<>]+$/i.test(d.path) && d.path.length <= 500).slice(0, MAX_DOCS)
    .map(d => ({ name: d.name.slice(0, 120) || d.path, path: d.path, ...(d.kind ? { kind: d.kind } : {}), ...(d.oec ? { oec: d.oec } : {}) }));
  return web.length ? web : undefined;
};
/** Articoli presi dai cataloghi di OpenECraft: sono già nella libreria della comunità, con la loro licenza */
export const OPENECRAFT_PART = /^OpenECraft\b/;
const BUILTIN = new Set(BUILTIN_SYMBOLS.map(s => s.id));
const safePath = (p: unknown, dir: string) => typeof p === 'string' && p.startsWith(`${dir}/`) && !p.includes('..');

export function parseLibraryIndex(text: string): LibraryIndex {
  const j = JSON.parse(text) as { format?: string; symbols?: CommunityEntry[]; titleblocks?: TitleBlockEntry[]; parts?: PartEntry[] };
  if (j.format !== 'openwiring-symbols-index' || !Array.isArray(j.symbols)) throw new Error(tx('Indice della libreria della comunità non valido'));
  const ok = (e: { id?: unknown; path?: unknown }, dir: string) => typeof e.id === 'string' && e.id.startsWith('comm:') && safePath(e.path, dir);
  return {
    symbols: j.symbols.filter(e => ok(e, 'symbols') && e.path.endsWith('.ecsym')),
    titleblocks: (j.titleblocks ?? []).filter(e => ok(e, 'titleblocks') && e.path.endsWith('.ectb')),
    parts: (j.parts ?? []).filter(e => ok(e, 'parts') && e.path.endsWith('.ecpart')),
  };
}

// --- Cartigli ---

export function sharedTitleBlock(t: TitleBlockTemplate, author: string): Record<string, unknown> {
  const own = t.community && t.community.author?.trim().toLowerCase() === author.trim().toLowerCase();
  return { ...(own ? { id: t.community!.id } : {}), name: t.name, prims: t.prims, community: { author: author.trim() } };
}

/** Perché un cartiglio non si può condividere */
export const titleBlockBlock = (t: TitleBlockTemplate): string | undefined =>
  t.builtin ? tx('cartiglio incluso nel programma') : !t.prims.length ? tx('senza grafica') : undefined;

/** Testi fissi del cartiglio (senza segnaposto): da controllare che non ci siano nomi di ditte o clienti */
export const fixedTexts = (t: TitleBlockTemplate): string[] =>
  [...new Set(t.prims.flatMap(p => (p.t === 'text' && p.s.trim().length > 2 && !/\{[^}]+\}/.test(p.s) ? [p.s.trim()] : [])))];

export function installedTitleBlock(e: TitleBlockEntry, text: string): TitleBlockTemplate {
  const j = JSON.parse(text) as Partial<TitleBlockTemplate> & { format?: string; community?: { author?: string } };
  if (j.format !== 'openwiring-cartiglio' || !Array.isArray(j.prims)) throw new Error(tx('{0}: non è un cartiglio OpenWiring', e.path));
  return { id: e.id, name: j.name || e.name, prims: j.prims, community: { id: e.id, h: e.h, author: j.community?.author ?? e.author } };
}

// --- Articoli ---

/** Perché un articolo non si può condividere */
export function partBlock(p: Part): string | undefined {
  if (p.source && IMPORTED_PART.test(p.source)) return tx('importato ({0}): si condividono solo gli articoli scritti da te', p.source);
  if (p.source && OPENECRAFT_PART.test(p.source)) return tx('articolo di OpenECraft: è già nella libreria della comunità con la sua licenza');
  return undefined;
}

export function sharedPart(p: Part, author: string, symbolId?: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of PART_FIELDS) if (p[k] !== undefined && p[k] !== '') out[k] = p[k];
  // Campi di OpenECraft ancora negli attributi delle versioni fino alla 2.2.12
  const f = oecFieldsOf(p);
  const legacy: Record<string, unknown> = { identifier: f.identifier, techData: f.techData, mounting: f.mounting, accessories: f.accessories.length ? f.accessories : undefined, accessory: f.accessory || undefined, accessoryMount: f.accessory ? f.accessoryMount || undefined : undefined };
  for (const [k, v] of Object.entries(legacy)) if (out[k] === undefined && v) out[k] = v;
  if (f.english && !p.descriptions?.en) out.descriptions = { ...(p.descriptions ?? {}), en: f.english };
  const docs = sharedDocs(p.docs);
  if (docs) out.docs = docs;
  if (symbolId) out.symbolId = symbolId; else delete out.symbolId;
  if (!out.functionTemplates) out.functionTemplates = [];
  const own = p.community && p.community.author?.trim().toLowerCase() === author.trim().toLowerCase();
  if (own) out.id = p.community!.id;
  out.community = { author: author.trim() };
  return out;
}

export function installedPart(e: PartEntry, text: string): Part {
  const j = JSON.parse(text) as Record<string, unknown> & { format?: string; partNr?: string; community?: { author?: string } };
  if (j.format !== 'openwiring-articolo' || typeof j.partNr !== 'string') throw new Error(tx('{0}: non è un articolo OpenWiring', e.path));
  const p: Part = { partNr: j.partNr, functionTemplates: [], attrs: {}, source: COMMUNITY_SOURCE, community: { id: e.id, h: e.h, author: j.community?.author ?? e.author } };
  const upstream = !!(j.community as { upstream?: string } | undefined)?.upstream;
  for (const k of [...PART_FIELDS, ...(upstream ? UPSTREAM_ONLY_FIELDS : [])]) if (j[k] !== undefined && k !== 'partNr') (p as unknown as Record<string, unknown>)[k] = j[k];
  const docs = Array.isArray(j.docs) ? sharedDocs((j.docs as Part['docs'])!.filter(d => d && typeof d.path === 'string' && typeof d.name === 'string')) : undefined;
  if (docs) p.docs = docs;
  // Dati presi da un altro progetto (es. OpenECraft, Apache-2.0): la licenza e la fonte restano scritte
  const c = j.community as { license?: string; upstream?: string } | undefined;
  if (c?.license && c.license !== COMMUNITY_LICENSE && !p.license) p.license = [c.license, c.upstream].filter(Boolean).join(' · ');
  return p;
}

// --- Stati rispetto alla comunità ---

/**
 * differs: stesso produttore e codice già nella propria libreria, non collegato alla comunità e con dati
 * diversi (si può aggiornare, guardando prima le differenze)
 */
export type ItemState = 'new' | 'update' | 'installed' | 'conflict' | 'present' | 'differs';
const hashOf = (x: Record<string, unknown>) => canonicalHash(x);

/** Cartigli della comunità rispetto ai propri */
export async function remoteTitleBlocks(index: TitleBlockEntry[], local: TitleBlockTemplate[]): Promise<{ entry: TitleBlockEntry; state: ItemState }[]> {
  const byId = new Map(local.filter(t => t.community).map(t => [t.community!.id, t]));
  const hashes = new Set(await Promise.all(local.map(t => hashOf(sharedTitleBlock(t, '')))));
  return Promise.all(index.map(async entry => {
    const l = byId.get(entry.id);
    if (!l) return { entry, state: (hashes.has(entry.h) ? 'installed' : 'new') as ItemState };
    if (l.community!.h === entry.h) return { entry, state: 'installed' as ItemState };
    const h = await hashOf(sharedTitleBlock(l, ''));
    return { entry, state: (h === entry.h ? 'installed' : h === (l.community!.lh ?? l.community!.h) ? 'update' : 'conflict') as ItemState };
  }));
}

/** Simbolo collegato come sarà nella comunità (simbolo personale → id della comunità, se c'è) */
export type SymbolMap = Map<string, string>;
const mapSym = (id: string | undefined, m?: SymbolMap) => (id ? m?.get(id) ?? id : undefined);

/**
 * Articoli della comunità rispetto alla libreria. Si riconoscono dall'id della comunità (anche con il codice
 * cambiato, es. con il prefisso del produttore) o dal codice; un codice già presente non collegato è
 * «installed» se ha gli stessi dati, altrimenti «differs» (non si sovrascrive senza sceglierlo).
 */
export async function remoteParts(index: PartEntry[], local: Part[], symbolMap?: SymbolMap): Promise<{ entry: PartEntry; state: ItemState; local?: Part }[]> {
  const byNr = new Map(local.map(p => [p.partNr.trim().toLowerCase(), p]));
  const byId = new Map(local.filter(p => p.community).map(p => [p.community!.id, p]));
  return Promise.all(index.map(async entry => {
    const l = byId.get(entry.id) ?? byNr.get(entry.partNr.trim().toLowerCase());
    if (!l) return { entry, state: 'new' as ItemState };
    const h = () => hashOf(sharedPart(l, '', mapSym(l.symbolId, symbolMap)));
    if (l.community?.id !== entry.id) {
      if (l.community) return { entry, state: 'present' as ItemState, local: l };
      return { entry, state: ((await h()) === entry.h ? 'installed' : 'differs') as ItemState, local: l };
    }
    if (l.community.h === entry.h && l.partNr === entry.partNr) return { entry, state: 'installed' as ItemState, local: l };
    const lh = await h();
    return { entry, state: (lh === entry.h ? 'installed' : lh === (l.community.lh ?? l.community.h) ? 'update' : 'conflict') as ItemState, local: l };
  }));
}

/**
 * Articolo della comunità installato sopra quello proprio (aggiornamento): i campi condivisi vengono dalla
 * comunità, restano i dati propri (prezzo, fornitore, foto, attributi, note, file PDF collegati)
 */
export function mergeCommunityPart(own: Part, remote: Part): Part {
  const out: Part = { ...own };
  for (const k of PART_FIELDS) delete (out as unknown as Record<string, unknown>)[k];
  for (const k of PART_FIELDS) if (remote[k] !== undefined) (out as unknown as Record<string, unknown>)[k] = remote[k];
  out.partNr = remote.partNr;
  out.functionTemplates = remote.functionTemplates ?? [];
  const files = (own.docs ?? []).filter(d => !isWebDoc(d.path));
  const docs = [...files, ...(remote.docs ?? []).filter(d => !files.some(f => f.path === d.path))];
  if (docs.length) out.docs = docs; else delete out.docs;
  out.attrs = { ...own.attrs, ...remote.attrs };
  if (remote.license) out.license = remote.license;
  out.community = remote.community;
  // Articolo proprio aggiornato dalla comunità: resta proprio (si può ancora condividere)
  if (!own.source || own.source === COMMUNITY_SOURCE) out.source = remote.source; else out.source = own.source;
  return out;
}

export type ShareState = 'new' | 'modified' | 'shared' | 'pending';

type Link = { id: string; h: string; author?: string; lh?: string };

/** I propri cartigli rispetto alla comunità; link: collegamento da salvare se è già nella comunità ma non collegato */
export async function localTitleBlocks(local: TitleBlockTemplate[], index: TitleBlockEntry[]) {
  const byHash = new Map(index.map(e => [e.h, e]));
  return Promise.all(local.filter(t => !t.builtin).map(async t => {
    const h = await hashOf(sharedTitleBlock(t, ''));
    const same = byHash.get(h);
    const named = index.find(e => e.name.trim().toLowerCase() === t.name.trim().toLowerCase());
    // Collegato a un id che non c'è più: si ricollega al cartiglio con lo stesso nome, se c'è
    const stale = t.community && index.length && !index.some(e => e.id === t.community!.id) ? named : undefined;
    const c = stale ? undefined : t.community;
    // Non collegato e modificato: lo stesso nome nella comunità è lo stesso cartiglio, da aggiornare
    const byName = !same && !c ? named : undefined;
    const state: ShareState = same ? 'shared' : c && (c.lh ?? c.h) === h ? (index.some(e => e.id === c.id) ? 'shared' : 'pending') : c || byName ? 'modified' : 'new';
    const link: Link | undefined = same && !c ? { id: same.id, h: same.h, author: same.author, lh: h } : byName ? { id: byName.id, h: byName.h, author: byName.author } : undefined;
    return { item: t, state, block: state === 'shared' ? undefined : titleBlockBlock(t), warn: fixedTexts(t), link };
  }));
}

/**
 * I propri articoli rispetto alla comunità (symbolMap: simboli personali già nella comunità, per confrontare
 * l'articolo come sarebbe inviato). Un articolo collegato e poi modificato è «modified» e si invia come
 * aggiornamento; link: collegamento da salvare se è già nella comunità ma non collegato.
 */
export async function localParts(local: Part[], index: PartEntry[], symbolMap?: SymbolMap) {
  const byHash = new Map(index.map(e => [e.h, e]));
  const byNr = new Map(index.map(e => [`${e.manufacturer.trim().toLowerCase()}|${e.partNr.trim().toLowerCase()}`, e]));
  return Promise.all(local.map(async p => {
    const h = await hashOf(sharedPart(p, '', mapSym(p.symbolId, symbolMap)));
    const key = byNr.get(`${(p.manufacturer ?? '').trim().toLowerCase()}|${p.partNr.trim().toLowerCase()}`);
    const same = byHash.get(h);
    // Collegato a un id che non c'è più: si ricollega all'articolo con lo stesso produttore e codice, se c'è
    const stale = p.community && index.length && !index.some(e => e.id === p.community!.id) ? key : undefined;
    const c = stale ? undefined : p.community;
    // Non collegato e modificato: stesso produttore e codice nella comunità = lo stesso articolo, da aggiornare
    const byKey = !same && !c ? key : undefined;
    const state: ShareState = same ? 'shared' : c && (c.lh ?? c.h) === h ? (index.some(e => e.id === c.id) ? 'shared' : 'pending') : c || byKey ? 'modified' : 'new';
    const block = state === 'shared' ? undefined : partBlock(p) ?? (key && c && key.id !== c.id ? tx('nella comunità c\'è già un articolo con questo produttore e codice') : undefined);
    const link: Link | undefined = same && !c ? { id: same.id, h: same.h, author: same.author, lh: h } : byKey ? { id: byKey.id, h: byKey.h, author: byKey.author } : undefined;
    return { item: p, state, block, link };
  }));
}

// --- Invio unico ---

export interface ShareSelection { symbols: SymbolDef[]; titleblocks: TitleBlockTemplate[]; parts: Part[] }
export interface ShareItems {
  symbols: Record<string, unknown>[]; titleblocks: Record<string, unknown>[]; parts: Record<string, unknown>[]; added: SymbolDef[]; notes: string[];
  /** Collegamenti da salvare dopo l'invio (id locale o codice articolo → id nella comunità): le modifiche successive diventano aggiornamenti */
  links: { symbols: [string, Link][]; titleblocks: [string, Link][]; parts: [string, Link][] };
}

/**
 * Elementi da inviare: simboli, cartigli e articoli scelti; i simboli personali collegati agli articoli
 * scelti si aggiungono da soli (se si possono condividere), con l'id che avranno nella comunità
 */
export async function shareItems(sel: ShareSelection, author: string, ctx: { symbolLibrary: SymbolDef[]; index: LibraryIndex }): Promise<ShareItems> {
  const symbols = [...sel.symbols], notes: string[] = [], added: SymbolDef[] = [];
  const states = new Map((await localStates(ctx.symbolLibrary, ctx.index.symbols)).map(r => [r.sym.id, r]));
  const symIdFor = async (s: SymbolDef) => {
    const sh = await sharedSymbol(s, author);
    return typeof sh.id === 'string' ? sh.id : `comm:${await canonicalHash(sh)}`;
  };
  const partsOut: Record<string, unknown>[] = [];
  for (const p of sel.parts) {
    let sid = p.symbolId;
    if (sid && !BUILTIN.has(sid) && !sid.startsWith('comm:')) {
      const s = ctx.symbolLibrary.find(x => x.id === sid);
      const st = s && states.get(s.id);
      if (st?.state === 'shared' && st.entry) sid = st.entry.id;
      else if (s && !shareBlock(s)) {
        if (!symbols.some(x => x.id === s.id)) { symbols.push(s); added.push(s); }
        sid = await symIdFor(s);
      } else {
        notes.push(tx('{0}: il simbolo collegato non si può condividere, l\'articolo si invia senza simbolo', p.partNr));
        sid = undefined;
      }
    }
    partsOut.push(sharedPart(p, author, sid));
  }
  const linkOf = async (x: Record<string, unknown>): Promise<Link> => {
    const h = await canonicalHash(x);
    return { id: typeof x.id === 'string' ? x.id : `comm:${h}`, h, lh: h, author: author.trim() };
  };
  const symbolsOut = await Promise.all(symbols.map(async s => ({ ...(await sharedSymbol(s, author)), category: shareCategory(s) })));
  const tbOut = sel.titleblocks.map(t => sharedTitleBlock(t, author));
  return {
    symbols: symbolsOut, titleblocks: tbOut, parts: partsOut, added, notes,
    links: {
      symbols: await Promise.all(symbols.map(async (s, i) => [s.id, await linkOf(symbolsOut[i])] as [string, Link])),
      titleblocks: await Promise.all(sel.titleblocks.map(async (t, i) => [t.id, await linkOf(tbOut[i])] as [string, Link])),
      parts: await Promise.all(sel.parts.map(async (p, i) => [p.partNr, await linkOf(partsOut[i])] as [string, Link])),
    },
  };
}

/** Testo da incollare nell'issue «Nuovo invio», diviso in parti se troppo lungo (i simboli prima degli articoli) */
export function sharePayloadParts(items: ShareItems): string[] {
  const all = [...items.symbols.map(x => ['symbols', x] as const), ...items.titleblocks.map(x => ['titleblocks', x] as const), ...items.parts.map(x => ['parts', x] as const)];
  const text = (list: (readonly [ItemKind, Record<string, unknown>])[]) => {
    const o: Record<string, unknown> = { format: 'openwiring-share', version: 2 };
    for (const k of ['symbols', 'titleblocks', 'parts'] as const) { const l = list.filter(x => x[0] === k).map(x => x[1]); if (l.length) o[k] = l; }
    return JSON.stringify(o);
  };
  const chunks: (readonly [ItemKind, Record<string, unknown>])[][] = [[]];
  for (const it of all) {
    const cur = chunks[chunks.length - 1];
    if (cur.length && (text([...cur, it]).length > ISSUE_MAX_CHARS || cur.length >= 100)) chunks.push([it]); else cur.push(it);
  }
  return chunks.filter(c => c.length).map(text);
}

/** Elementi troppo grandi per il modulo del browser (il testo di un'issue arriva a circa 64 KB) */
export function tooBigForIssue(items: ShareItems): { name: string; kb: number }[] {
  return [...items.symbols, ...items.titleblocks, ...items.parts]
    .map(x => ({ name: String(x.name ?? x.partNr), kb: Math.ceil(JSON.stringify(x).length / 1024) }))
    .filter(x => x.kb * 1024 > ISSUE_MAX_CHARS - 200);
}

export function submissionUrl(names: string[], part?: { i: number; n: number }): string {
  const title = `Invio: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''}${part && part.n > 1 ? ` (${part.i}/${part.n})` : ''}`;
  return `https://github.com/${COMMUNITY_REPO}/issues/new?template=simbolo.yml&title=${encodeURIComponent(title)}`;
}

/** File del repository per l'invio con l'account GitHub (stessi percorsi dell'invio dal browser) */
export async function repoFiles(items: ShareItems, github: string, index: LibraryIndex): Promise<{ path: string; text: string; label: string }[]> {
  const taken = new Set([...index.symbols, ...index.titleblocks, ...index.parts].map(e => e.path.toLowerCase()));
  const known = new Map([...index.symbols, ...index.titleblocks, ...index.parts].map(e => [e.id, e.path]));
  const free = (dir: string, base: string, ext: string) => { for (let n = 1; ; n++) { const p = `${dir}/${base}${n > 1 ? ` (${n})` : ''}${ext}`; if (!taken.has(p.toLowerCase())) { taken.add(p.toLowerCase()); return p; } } };
  const out: { path: string; text: string; label: string }[] = [];
  const add = async (kind: ItemKind, raw: Record<string, unknown>) => {
    const { category, ...d } = raw as Record<string, unknown> & { category?: string };
    const format = kind === 'symbols' ? 'elettrocad-simbolo' : kind === 'titleblocks' ? 'openwiring-cartiglio' : 'openwiring-articolo';
    if (typeof d.id !== 'string') d.id = `comm:${await canonicalHash(d)}`;
    const author = (d.community as { author: string }).author;
    const file = { format, version: 1, ...d, community: { author, github, license: COMMUNITY_LICENSE, declaration: true } };
    const path = known.get(d.id as string) ?? (kind === 'symbols' ? free(`symbols/${repoDir(category ?? 'Varie')}`, repoSafeName(String(d.name)), '.ecsym')
      : kind === 'titleblocks' ? free('titleblocks', repoSafeName(String(d.name), 'cartiglio'), '.ectb')
      : free(`parts/${repoSafeName(String(d.manufacturer || 'Varie'), 'Varie')}`, repoSafeName(String(d.partNr), 'articolo'), '.ecpart'));
    out.push({ path, text: JSON.stringify(file, null, 1) + '\n', label: String(d.name ?? d.partNr) });
  };
  for (const s of items.symbols) await add('symbols', s);
  for (const t of items.titleblocks) await add('titleblocks', t);
  for (const p of items.parts) await add('parts', p);
  return out;
}
