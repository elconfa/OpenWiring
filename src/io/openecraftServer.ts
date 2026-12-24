// Server pubblico degli articoli di OpenECraft (parts-server.openecraft.org, API in
// crates/openecraft-parts/src/api.rs del loro repository): ricerca, «Prendi» che copia l'articolo nella
// libreria locale (si lavora anche senza internet) e controllo degli aggiornamenti degli articoli presi.
// Solo lettura, senza account: nell'app desktop le richieste passano da Electron (indirizzi consentiti).
import type { Part } from '../model/types';
import { oecToPart, OEC_REVISION, type OecPart } from './openecraftParts';
import { tx } from '../i18n/ui';

export const OEC_SERVER = 'https://parts-server.openecraft.org';
const API = `${OEC_SERVER}/api/v1`;
/** Provenienza degli articoli presi dal server (inizia con «OpenECraft»: non si ricondividono nella comunità) */
export const OEC_SERVER_SOURCE = 'OpenECraft · server';

export interface OecCatalogInfo { id: string; name: string; manufacturer?: string; parts?: number; licence?: string }
export interface OecSearch { total: number; parts: OecPart[] }

async function call(path: string, body?: unknown): Promise<unknown> {
  const url = API + path;
  const init = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const b = typeof window !== 'undefined' ? window.elettro : undefined;
  let r: { status: number; text: string };
  try {
    if (b?.communityHttp) r = await b.communityHttp({ url, ...init });
    else { const res = await fetch(url, init); r = { status: res.status, text: await res.text() }; }
  } catch (e) {
    throw new Error(tx('Server di OpenECraft non raggiungibile ({0})', (e as Error).message ?? String(e)));
  }
  if (r.status !== 200) throw new Error(tx('Server di OpenECraft: risposta HTTP {0}', r.status));
  return JSON.parse(r.text);
}

/** Cataloghi del server (un costruttore ciascuno, con il numero di articoli) */
export async function oecCatalogs(): Promise<OecCatalogInfo[]> {
  const d = await call('/catalogs');
  return Array.isArray(d) ? (d as OecCatalogInfo[]).filter(c => c && typeof c.id === 'string') : [];
}

/** Ricerca: ogni parola deve esserci (codice, tipo, costruttore, descrizione, gruppi); senza i modelli 3D */
export async function oecSearch(q: string, catalog = '', offset = 0, limit = 50): Promise<OecSearch> {
  const p = new URLSearchParams({ brief: 'true', offset: String(offset), limit: String(limit) });
  if (q.trim()) p.set('q', q.trim());
  if (catalog) p.set('catalog', catalog);
  const d = await call(`/parts?${p}`) as { total?: number; parts?: OecPart[] };
  return { total: d.total ?? 0, parts: (d.parts ?? []).filter(x => typeof x?.number === 'string') };
}

/** Articoli completi (con la foto) per codice, a gruppi di 100 */
export async function oecFetch(numbers: string[]): Promise<OecPart[]> {
  const out: OecPart[] = [];
  for (let i = 0; i < numbers.length; i += 100) {
    const d = await call('/search', { numbers: numbers.slice(i, i + 100), brief: true, limit: 100 }) as { parts?: OecPart[] };
    out.push(...(d.parts ?? []).filter(x => typeof x?.number === 'string'));
  }
  return out;
}

/** Articolo del server come articolo della libreria */
export const serverPart = (p: OecPart): Part =>
  oecToPart(p, `${OEC_SERVER_SOURCE}${p.catalog ? ` ${p.catalog}` : ''} (${OEC_SERVER.replace('https://', '')})`);

/** Articolo della libreria preso dal server di OpenECraft */
export const fromServer = (p: Part) => !!p.source?.startsWith(OEC_SERVER_SOURCE);

/** Revisione dell'articolo preso (0 se manca) */
export const takenRevision = (p: Part) => Number(p.attrs?.[OEC_REVISION] ?? 0) || 0;

/**
 * Articolo preso aggiornato dal server: i dati vengono dal server, restano i dati propri (prezzo,
 * fornitore, simbolo scelto, note aggiunte, file PDF collegati, attributi propri)
 */
export function updatedPart(own: Part, remote: Part): Part {
  const files = (own.docs ?? []).filter(d => !/^https?:\/\//i.test(d.path));
  const docs = [...files, ...(remote.docs ?? [])];
  return {
    ...remote,
    price: own.price ?? remote.price, supplier: own.supplier, symbolId: own.symbolId ?? remote.symbolId, macro: own.macro,
    picture: remote.picture ?? own.picture,
    ...(docs.length ? { docs } : { docs: undefined }),
    attrs: { ...own.attrs, ...remote.attrs },
  };
}
