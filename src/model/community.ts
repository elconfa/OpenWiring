// Libreria della comunità: repository pubblico elconfa/OpenWiring-library (licenza CC BY 4.0), con simboli,
// cartigli e articoli (questi ultimi in communityItems.ts). Qui i simboli:
// - Scaricare: l'indice del sito della libreria dice quali simboli ci sono; confrontandolo con la
//   libreria personale si vedono i nuovi e gli aggiornati, che si installano nella cartella «Comunità».
// - Condividere: i simboli creati o modificati qui (non quelli importati da EPLAN, produttori,
//   QElectroTech, PDF o DXF) si inviano dal browser (issue già pronta) o con l'account GitHub (pull request).
// L'impronta canonicalHash deve dare lo stesso risultato di scripts/lib.mjs del repository.
import type { SymbolDef } from './types';
import { guessFunction } from './symbolFunctions';
import { tx, tn } from '../i18n/ui';

export const COMMUNITY_REPO = 'elconfa/OpenWiring-library';
export const COMMUNITY_SITE = 'https://elconfa.com/OpenWiring-library/';
export const COMMUNITY_LICENSE = 'CC-BY-4.0';
/** Cartella della libreria personale dove vanno i simboli installati */
export const COMMUNITY_CATEGORY = 'Comunità';
/** Provenienza dei simboli installati dalla comunità */
export const COMMUNITY_SOURCE = 'OpenWiring-library';
/** Provenienza dei simboli installati con la 2.2.0 (prima del cambio di nome del repository) */
export const COMMUNITY_SOURCE_OLD = 'OpenWiring-symbols';
/** Provenienze che si possono condividere (assente = disegnato qui) */
/** Disegno DXF dichiarato proprio da chi l'ha importato (non di un produttore) */
export const DXF_OWN = 'DXF (disegno proprio)';
/**
 * Provenienze degli import che non si condividono (EPLAN, EDZ, Data Portal, QElectroTech, PDF, DXF di
 * produttori). Ogni altro testo è un riferimento scritto dall'utente (es. il manuale da cui ha disegnato
 * il simbolo) e non blocca l'invio. Uguale a IMPORTED in scripts/lib.mjs del repository.
 */
export const IMPORTED_SOURCE = /EPLAN|\bEDZ\b|Data Portal|QElectroTech|^Import PDF$|^DXF$/i;
/** Simboli presi da OpenECraft: sono già nella libreria della comunità con la loro licenza */
export const OPENECRAFT_SOURCE = /^OpenECraft\b/;
/** Dimensione massima di un file della libreria (come MAX_BYTES del repository) */
export const MAX_FILE_BYTES = 1024 * 1024;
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

const NOT_CONTENT = new Set(['id', 'category', 'community', 'aliases', 'textDef', 'format', 'version', 'replaces', 'source', 'modified', 'builtin']);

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

/** Perché un simbolo non si può condividere (undefined = si può) */
export function shareBlock(s: SymbolDef): string | undefined {
  if (s.hidden || s.plcGroup) return tx('simbolo interno del programma');
  if (s.source && IMPORTED_SOURCE.test(s.source)) return tx('importato ({0}): si condividono solo i simboli disegnati da te', s.source);
  if (s.source && OPENECRAFT_SOURCE.test(s.source)) return tx('simbolo di OpenECraft: è già nella libreria della comunità con la sua licenza');
  if (!s.prims.length) return tx('senza grafica');
  const kb = Math.round(JSON.stringify(s, null, 1).length / 1024);
  if (kb * 1024 > MAX_FILE_BYTES) return tx('troppo grande ({0} KB, massimo 1024 KB): semplifica la grafica', kb);
  return undefined;
}

/** pending: inviato (collegato) ma non ancora nella libreria: in attesa di approvazione, o il modulo non è stato spedito */
export type LocalState = 'new' | 'modified' | 'shared' | 'pending';

/** Simboli della libreria personale con il loro stato rispetto alla comunità */
/**
 * Simboli della libreria personale con il loro stato rispetto alla comunità. Un simbolo collegato (inviato
 * o installato: community) e poi modificato qui è «modified» e si invia come aggiornamento dello stesso id;
 * link: collegamento da salvare per un simbolo proprio trovato nella comunità ma non ancora collegato.
 */
export async function localStates(library: SymbolDef[], index: CommunityEntry[]): Promise<{ sym: SymbolDef; state: LocalState; h: string; entry?: CommunityEntry; block?: string; link?: NonNullable<SymbolDef['community']> }[]> {
  const byHash = new Map(index.map(e => [e.h, e]));
  const byId = new Map(index.map(e => [e.id, e]));
  const out = [];
  for (const sym of library) {
    if (sym.category.startsWith('Eliminare') || sym.category.startsWith('Deleted')) continue;
    const h = await canonicalHash(sym), cur = await shareHash(sym);
    const same = byHash.get(h) ?? byHash.get(cur);
    const nameMatch = () => index.find(e => e.name.trim().toLowerCase() === sym.name.trim().toLowerCase() && e.category === shareCategory(sym));
    // Collegato a un id che non c'è più (es. doppione unito nella libreria) ma con lo stesso nome nella
    // comunità: si ricollega a quello
    const stale = sym.community && index.length && !byId.has(sym.community.id) ? nameMatch() : undefined;
    if (stale) {
      out.push({ sym, state: (same ? 'shared' : 'modified') as LocalState, h, entry: stale, block: same ? undefined : shareBlock(sym), link: { id: stale.id, h: stale.h, author: stale.author, ...(same ? { lh: cur } : {}) } });
      continue;
    }
    const c = sym.community;
    const entry = (c && byId.get(c.id)) ?? same;
    const unchanged = !!c && [h, cur].includes(c.lh ?? c.h);
    // Non collegato (inviato da un'altra installazione o prima della 2.2.4) e modificato: lo stesso nome nella
    // stessa categoria della comunità è lo stesso simbolo, da aggiornare e non da inviare come nuovo
    const byName = !same && !c ? nameMatch() : undefined;
    const state: LocalState = same ? 'shared' : unchanged ? (byId.has(c!.id) ? 'shared' : 'pending') : c || byName ? 'modified' : 'new';
    const link = same && !c ? { id: same.id, h: same.h, author: same.author, lh: cur } : byName ? { id: byName.id, h: byName.h, author: byName.author } : undefined;
    out.push({ sym, state, h, entry, block: state === 'shared' ? undefined : shareBlock(sym), ...(link ? { link } : {}) });
  }
  return out;
}

/** differs: un proprio simbolo non collegato con lo stesso nome e la stessa categoria, ma disegno o dati diversi */
export type RemoteState = 'new' | 'update' | 'installed' | 'conflict' | 'differs';

/**
 * Simboli della comunità rispetto alla libreria personale: nuovo, aggiornato (la copia locale non è
 * stata modificata), installato, cambiato da entrambe le parti (conflict: si installa come copia) o
 * diverso da un proprio simbolo con lo stesso nome non ancora collegato (differs: si aggiorna quello)
 */
export async function remoteStates(index: CommunityEntry[], library: SymbolDef[]): Promise<{ entry: CommunityEntry; state: RemoteState; local?: SymbolDef }[]> {
  const byId = new Map(library.filter(s => s.community).map(s => [s.community!.id, s]));
  const hashes = new Set([...(await Promise.all(library.map(s => canonicalHash(s)))), ...(await Promise.all(library.map(shareHash)))]);
  const own = library.filter(s => !s.community && !s.hidden);
  const out = [];
  for (const entry of index) {
    const local = byId.get(entry.id);
    if (!local) {
      if (hashes.has(entry.h)) { out.push({ entry, state: 'installed' as RemoteState }); continue; }
      const named = own.find(s => s.name.trim().toLowerCase() === entry.name.trim().toLowerCase() && shareCategory(s) === entry.category);
      out.push(named ? { entry, state: 'differs' as RemoteState, local: named } : { entry, state: 'new' as RemoteState });
      continue;
    }
    if (local.community!.h === entry.h) { out.push({ entry, state: 'installed' as RemoteState, local }); continue; }
    const localH = await canonicalHash(local), cur = await shareHash(local);
    const base = local.community!.lh ?? local.community!.h;
    out.push({ entry, state: (localH === entry.h || cur === entry.h ? 'installed' : localH === base || cur === base ? 'update' : 'conflict') as RemoteState, local });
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
    community: { id: entry.id, h: entry.h, author: community?.author ?? entry.author, license: (community as { license?: string } | undefined)?.license ?? entry.license ?? COMMUNITY_LICENSE, ...(community?.github ? { github: community.github } : {}) },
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
  // Il file originale di OpenECraft (licenza loro) non va con un simbolo dell'utente
  const { category: _c, textDef: _t, community, aliases: _a, replaces: _r, source, id: _id, modified: _m, oec: _o, ...rest } = s;
  const sym: Record<string, unknown> = { ...rest, func: s.func && s.func !== 'altro' ? s.func : guessFunction(s) };
  if (source && source !== COMMUNITY_SOURCE && source !== COMMUNITY_SOURCE_OLD) sym.source = source;
  // Aggiornamento di un proprio simbolo già nella comunità: stesso id; un simbolo di altri modificato è nuovo
  const own = community && community.author?.trim().toLowerCase() === author.trim().toLowerCase();
  if (own) sym.id = community!.id;
  sym.community = { author: author.trim() };
  return sym;
}

/** Testo della dichiarazione dell'autore (uguale a quello del repository) */
export const DECLARATION = tn('Dichiaro di aver disegnato io questi simboli, cartigli e articoli (o di averli scritti io) o di avere il diritto di condividerli; non li ho copiati da EPLAN, da cataloghi o listini di produttori o da altre librerie protette. Li rilascio con licenza CC BY 4.0 e ne rispondo personalmente.')
