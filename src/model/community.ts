// Libreria dei simboli della comunità: repository pubblico elconfa/OpenWiring-symbols (licenza CC BY 4.0).
// - Scaricare: l'indice del sito della libreria dice quali simboli ci sono; confrontandolo con la
//   libreria personale si vedono i nuovi e gli aggiornati, che si installano nella cartella «Comunità».
// - Condividere: i simboli creati o modificati qui (non quelli importati da EPLAN, produttori,
//   QElectroTech, PDF o DXF) si inviano dal browser (issue già pronta) o con l'account GitHub (pull request).
// L'impronta canonicalHash deve dare lo stesso risultato di scripts/lib.mjs del repository.
import type { SymbolDef } from './types';
import { guessFunction } from './symbolFunctions';
import { tx, tn } from '../i18n/ui';

export const COMMUNITY_REPO = 'elconfa/OpenWiring-symbols';
export const COMMUNITY_SITE = 'https://elconfa.com/OpenWiring-symbols/';
export const COMMUNITY_LICENSE = 'CC-BY-4.0';
/** Cartella della libreria personale dove vanno i simboli installati */
export const COMMUNITY_CATEGORY = 'Comunità';
/** Provenienza dei simboli installati dalla comunità */
export const COMMUNITY_SOURCE = 'OpenWiring-symbols';
/** Provenienze che si possono condividere (assente = disegnato qui) */
/** Disegno DXF dichiarato proprio da chi l'ha importato (non di un produttore) */
export const DXF_OWN = 'DXF (disegno proprio)';
const ALLOWED_SOURCES = ['Formato testo', COMMUNITY_SOURCE, DXF_OWN];
/** Testo massimo incollato in una sola issue (il corpo di un'issue arriva a 65 536 caratteri) */
export const ISSUE_MAX_CHARS = 60000;

export interface CommunityEntry {
  id: string; path: string; preview: string; name: string; category: string; func: string;
  keywords?: string[]; maker?: string; series?: string;
  letter: string; role: string; pins: number; description: string; author: string; license: string;
  /** Impronta del contenuto */
  h: string;
  updated?: string;
}

const NOT_CONTENT = new Set(['id', 'category', 'community', 'aliases', 'textDef', 'format', 'version', 'replaces', 'source', 'modified']);

function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${stable(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

/** Impronta del contenuto del simbolo (grafica, punti, testi, dati), senza id, categoria e dati della comunità */
export async function canonicalHash(sym: SymbolDef | Record<string, unknown>): Promise<string> {
  const c: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(sym)) if (!NOT_CONTENT.has(k)) c[k] = v;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stable(c)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

/** Impronta del simbolo come verrebbe inviato (con la funzione proposta se manca): per riconoscerlo nell'indice */
export const shareHash = (s: SymbolDef) => canonicalHash({ ...s, func: s.func && s.func !== 'altro' ? s.func : guessFunction(s) });

export function parseIndex(text: string): CommunityEntry[] {
  const j = JSON.parse(text) as { format?: string; symbols?: CommunityEntry[] };
  if (j.format !== 'openwiring-symbols-index' || !Array.isArray(j.symbols)) throw new Error(tx('Indice della libreria della comunità non valido'));
  return j.symbols.filter(e => typeof e.id === 'string' && e.id.startsWith('comm:') && typeof e.path === 'string' && /^symbols\/[^]+\.ecsym$/.test(e.path) && !e.path.includes('..'));
}

/** Perché un simbolo non si può condividere (undefined = si può) */
export function shareBlock(s: SymbolDef): string | undefined {
  if (s.hidden || s.plcGroup) return tx('simbolo interno del programma');
  if (s.source !== undefined && !ALLOWED_SOURCES.includes(s.source)) return tx('importato ({0}): si condividono solo i simboli disegnati da te', s.source);
  if (!s.prims.length) return tx('senza grafica');
  return undefined;
}

export type LocalState = 'new' | 'modified' | 'shared';

/** Simboli della libreria personale con il loro stato rispetto alla comunità */
export async function localStates(library: SymbolDef[], index: CommunityEntry[]): Promise<{ sym: SymbolDef; state: LocalState; h: string; entry?: CommunityEntry; block?: string }[]> {
  const byHash = new Map(index.map(e => [e.h, e]));
  const byId = new Map(index.map(e => [e.id, e]));
  const out = [];
  for (const sym of library) {
    if (sym.category.startsWith('Eliminare') || sym.category.startsWith('Deleted')) continue;
    const h = await canonicalHash(sym);
    const same = byHash.get(h) ?? byHash.get(await shareHash(sym));
    const entry = (sym.community && byId.get(sym.community.id)) ?? same;
    const state: LocalState = same ? 'shared' : sym.community && h === sym.community.h ? 'shared' : sym.community ? 'modified' : 'new';
    out.push({ sym, state, h, entry, block: state === 'shared' ? undefined : shareBlock(sym) });
  }
  return out;
}

export type RemoteState = 'new' | 'update' | 'installed' | 'conflict';

/**
 * Simboli della comunità rispetto alla libreria personale: nuovo, aggiornato (la copia locale non è
 * stata modificata), installato, o cambiato da entrambe le parti (conflict: si installa come copia)
 */
export async function remoteStates(index: CommunityEntry[], library: SymbolDef[]): Promise<{ entry: CommunityEntry; state: RemoteState; local?: SymbolDef }[]> {
  const byId = new Map(library.filter(s => s.community).map(s => [s.community!.id, s]));
  const hashes = new Set([...(await Promise.all(library.map(s => canonicalHash(s)))), ...(await Promise.all(library.map(shareHash)))]);
  const out = [];
  for (const entry of index) {
    const local = byId.get(entry.id);
    if (!local) { out.push({ entry, state: (hashes.has(entry.h) ? 'installed' : 'new') as RemoteState }); continue; }
    if (local.community!.h === entry.h) { out.push({ entry, state: 'installed' as RemoteState, local }); continue; }
    const localH = await canonicalHash(local);
    out.push({ entry, state: (localH === entry.h ? 'installed' : localH === local.community!.h ? 'update' : 'conflict') as RemoteState, local });
  }
  return out;
}

/** Simbolo installato dal file della libreria */
export function installedSymbol(entry: CommunityEntry, text: string, opts: { copy?: boolean } = {}): SymbolDef {
  const j = JSON.parse(text) as SymbolDef & { format?: string; version?: number; community?: SymbolDef['community'] & { declaration?: boolean; issue?: number } };
  if (j.format !== 'elettrocad-simbolo' || !Array.isArray(j.prims) || !Array.isArray(j.pins)) throw new Error(tx('{0}: non è un simbolo OpenWiring', entry.path));
  const { format: _f, version: _v, community, ...sym } = j;
  const out: SymbolDef = {
    ...sym,
    id: opts.copy ? `${entry.id}:${Date.now().toString(36)}` : entry.id,
    name: opts.copy ? `${sym.name} (${tx('comunità')})` : sym.name,
    category: `${COMMUNITY_CATEGORY} / ${entry.category}`,
    letter: sym.letter ?? '', role: sym.role ?? 'single',
    source: COMMUNITY_SOURCE,
    community: { id: entry.id, h: entry.h, author: community?.author ?? entry.author, license: COMMUNITY_LICENSE, ...(community?.github ? { github: community.github } : {}) },
  };
  return out;
}

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;
/** Nome di file come lo sceglie il repository (scripts/lib.mjs) */
export function repoSafeName(s: string, fallback = 'simbolo'): string {
  let n = s.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 _.,()+&'=-]+/g, '-')
    .replace(/\s+/g, ' ').replace(/-{2,}/g, '-').replace(/^[ .-]+|[ .-]+$/g, '').slice(0, 80).trim();
  if (!n) n = fallback;
  return RESERVED.test(n) ? `${n}_` : n;
}

/** Categoria del simbolo nella libreria della comunità (senza la cartella «Comunità» davanti) */
export function shareCategory(s: SymbolDef): string {
  const c = s.category.replace(new RegExp(`^${COMMUNITY_CATEGORY}\\s*/\\s*`), '').trim();
  return !c || /^simboli personali$/i.test(c) ? 'Varie' : c;
}

export function repoDir(category: string): string {
  return category.split(/\s*[/·]\s*/).filter(Boolean).slice(0, 3).map(x => repoSafeName(x, 'gruppo')).join('/') || 'Varie';
}

/** Simbolo da inviare: senza i dati locali, con funzione, autore e (per gli aggiornamenti propri) l'id della comunità */
export async function sharedSymbol(s: SymbolDef, author: string): Promise<Record<string, unknown>> {
  const { category: _c, textDef: _t, community, aliases: _a, replaces: _r, source, id: _id, modified: _m, ...rest } = s;
  const sym: Record<string, unknown> = { ...rest, func: s.func && s.func !== 'altro' ? s.func : guessFunction(s) };
  if (source && source !== COMMUNITY_SOURCE) sym.source = source;
  // Aggiornamento di un proprio simbolo già nella comunità: stesso id; un simbolo di altri modificato è nuovo
  const own = community && community.author?.trim().toLowerCase() === author.trim().toLowerCase();
  if (own) sym.id = community!.id;
  sym.community = { author: author.trim() };
  return sym;
}

/** Testo da incollare nell'issue «Nuovo simbolo», diviso in parti se troppo lungo */
export async function sharePayloads(symbols: SymbolDef[], author: string): Promise<string[]> {
  const items = await Promise.all(symbols.map(async s => ({ ...(await sharedSymbol(s, author)), category: shareCategory(s) })));
  const parts: Record<string, unknown>[][] = [[]];
  const text = (list: Record<string, unknown>[]) => JSON.stringify({ format: 'openwiring-share', version: 1, symbols: list });
  for (const it of items) {
    const cur = parts[parts.length - 1];
    if (cur.length && (text([...cur, it]).length > ISSUE_MAX_CHARS || cur.length >= 50)) parts.push([it]);
    else cur.push(it);
  }
  return parts.filter(p => p.length).map(text);
}

/** Indirizzo dell'issue «Nuovo simbolo» con il titolo già scritto (solo nomi dei simboli) */
export function issueUrl(names: string[], part?: { i: number; n: number }): string {
  const title = `Simboli: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''}${part && part.n > 1 ? ` (${part.i}/${part.n})` : ''}`;
  return `https://github.com/${COMMUNITY_REPO}/issues/new?template=simbolo.yml&title=${encodeURIComponent(title)}`;
}

/** File del repository per un simbolo inviato con l'account GitHub (stesso percorso che sceglierebbe l'issue) */
export async function repoFile(s: SymbolDef, author: string, github: string, index: CommunityEntry[], taken: Set<string>): Promise<{ path: string; text: string; id: string }> {
  const sym = await sharedSymbol(s, author);
  if (typeof sym.id !== 'string') sym.id = `comm:${await canonicalHash(sym)}`;
  const id = sym.id as string;
  const out = { format: 'elettrocad-simbolo', version: 1, ...sym, community: { author: author.trim(), github, license: COMMUNITY_LICENSE, declaration: true } };
  let path = index.find(e => e.id === id)?.path;
  if (!path) {
    const dir = `symbols/${repoDir(shareCategory(s))}`, base = repoSafeName(s.name);
    for (let n = 1; ; n++) { path = `${dir}/${base}${n > 1 ? ` (${n})` : ''}.ecsym`; if (!taken.has(path.toLowerCase())) break; }
  }
  taken.add(path.toLowerCase());
  return { path, text: JSON.stringify(out, null, 1) + '\n', id };
}

/** Testo della dichiarazione dell'autore (uguale a quello del repository) */
export const DECLARATION = tn('Dichiaro di aver disegnato io questi simboli o di avere il diritto di condividerli; non li ho copiati da EPLAN, da cataloghi di produttori o da altre librerie protette. Li rilascio con licenza CC BY 4.0 e ne rispondo personalmente.');
