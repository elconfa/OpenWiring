// Articoli scambiati con OpenECraft su GitHub: quelli presi dai cataloghi (con lo SHA del file, per riconoscere
// gli aggiornamenti) e quelli inviati con una pull request (con l'articolo inviato, per vedere e riprendere le
// correzioni del responsabile dopo l'unione). Gli invii si ricordano nel database dell'app (kv «oecSent»).
import type { Part, PartDoc } from '../model/types';
import { oecToPart, type OecPart } from './openecraftParts';
import { partFromOecItem, oecItemFromPart, oecFieldsOf, LEGACY_ATTRS } from './oecItem';
import { type OecDraft, type OecTarget, draftItem, draftPath } from './openecraftContrib';
import type { DownloadedCatalog } from './openecraftGithub';
import { kvGet, kvSet } from './storage';
import { tn, uiLang } from '../i18n/ui';

/** Provenienza degli articoli presi dai cataloghi su GitHub (inizia con «OpenECraft»: non si ricondividono) */
export const OEC_GITHUB_SOURCE = 'OpenECraft · GitHub';
/** Attributo con catalogo, file e SHA del file preso: «siemens/parts/SIE/3RV2011-1KA10.json@<sha>» */
export const OEC_FILE = 'OpenECraft file';

export const fromGithub = (p: Part) => !!p.source?.startsWith(OEC_GITHUB_SOURCE);

/** Articolo di un catalogo scaricato da GitHub come articolo della libreria */
export function githubPart(p: OecPart, cat: DownloadedCatalog): Part {
  const part = oecToPart(p, `${OEC_GITHUB_SOURCE} ${cat.id}${cat.version ? ` ${cat.version}` : ''} (Apache-2.0)`, cat.links, cat.manufacturer);
  const f = cat.files.get(p.number);
  if (f) part.attrs[OEC_FILE] = `${cat.id}/${f.path}@${f.sha}`;
  return part;
}

/** Catalogo, percorso e SHA dall'attributo */
export function takenFile(p: Part): { catalog: string; path: string; sha: string } | undefined {
  const m = /^([^/]+)\/(.+)@([0-9a-f]{40})$/.exec(p.attrs?.[OEC_FILE] ?? '');
  return m ? { catalog: m[1], path: m[2], sha: m[3] } : undefined;
}

// --- Invii ---

export interface OecSent {
  /** Codice nella libreria locale e in OpenECraft */
  partNr: string; number: string;
  catalog: string;
  /** Percorso nel loro repository */
  path: string;
  /** Pull request (0 = inviato prima che l'app tenesse traccia: articolo trovato nel catalogo) */
  pr: number; url: string;
  /** Articolo inviato (o, se l'invio non è stato fatto dall'app, quello proposto dai dati propri) */
  item: Record<string, unknown>;
  state: 'open' | 'merged' | 'closed' | 'applied';
  date: string;
}

const KEY = 'oecSent';
export const loadSent = async (): Promise<OecSent[]> => (await kvGet<OecSent[]>(KEY)) ?? [];
export const saveSent = (xs: OecSent[]) => kvSet(KEY, xs);

/** Ricorda gli articoli appena inviati (sostituisce gli invii precedenti dello stesso articolo) */
export async function recordSent(drafts: OecDraft[], target: OecTarget, pr: { number: number; url: string }): Promise<void> {
  const sent = drafts.filter(d => d.include);
  const old = (await loadSent()).filter(s => !sent.some(d => d.partNr === s.partNr));
  const date = new Date().toISOString().slice(0, 10);
  await saveSent([...old, ...sent.map(d => ({
    partNr: d.partNr, number: d.number, catalog: target.id, path: draftPath(target, d.number), pr: pr.number, url: pr.url, item: draftItem(d), state: 'open' as const, date,
  }))]);
}

export interface FieldChange { field: string; before: string; after: string }

const show = (v: unknown) => (v === undefined || v === null ? '' : typeof v === 'string' ? v : JSON.stringify(v));
/** Campi che non si confrontano: li decide OpenECraft o non hanno un corrispettivo nell'app */
const IGNORE = new Set(['supplier', 'note', 'top_group', 'price', 'currency', 'price_unit', 'quantity_unit', 'certificates', 'licence', 'links', 'picture', 'revision', 'catalog', 'model_2d', 'model_3d']);

/** Differenze fra l'articolo inviato e quello che c'è ora in OpenECraft */
export function itemChanges(before: Record<string, unknown>, after: Record<string, unknown>): FieldChange[] {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k => !IGNORE.has(k));
  const empty = (v: unknown) => v === undefined || v === '' || v === 0 || v === false || (Array.isArray(v) && !v.length);
  return keys.filter(k => !(empty(before[k]) && empty(after[k])) && show(before[k]) !== show(after[k]))
    .map(k => ({ field: k, before: show(before[k]), after: show(after[k]) }));
}

/** Nomi dei campi di OpenECraft per l'utente */
export const FIELD_LABEL: Record<string, string> = {
  number: tn('Codice articolo'), type_number: tn('Tipo'), order_number: tn('Numero d\'ordine'), manufacturer: tn('Costruttore'),
  description: tn('Descrizione'), group: tn('Gruppo prodotto'), subgroup: tn('Sottogruppo'), identifier: tn('Lettera di sigla'),
  voltage: tn('Tensione'), current: tn('Corrente'), power: tn('Potenza'), tech_data: tn('Dati tecnici'), datasheet: tn('Scheda tecnica (link)'),
  width: tn('Larghezza'), height: tn('Altezza'), depth: tn('Profondità'), weight: tn('Peso'), pack_quantity: tn('Pezzi per confezione'),
  mounting: tn('Montaggio'), mounting_data: tn('Dati di montaggio'), functions: tn('Modello funzione'), accessories: tn('Accessori'),
  accessory: tn('Accessorio'), accessory_mount: tn('Montaggio accessorio'),
  note: tn('Nota'), descriptions: tn('Descrizioni in altre lingue'), notes: tn('Note in altre lingue'), top_group: tn('Gruppo principale'),
  certificates: tn('Certificati'), fits: tn('Si monta su'), connection_points: tn('Punti di connessione'), licence: tn('Licenza'),
  supplier: tn('Fornitore'), price: tn('Prezzo'), currency: tn('Valuta'), quantity_unit: tn('Unità di quantità'), links: tn('Collegamenti'),
};

/** Campi dell'articolo della libreria che vengono da ogni campo di OpenECraft */
const PART_KEYS: Record<string, (keyof Part)[]> = {
  description: ['descr1', 'descriptions'], descriptions: ['descr1', 'descriptions'], note: ['note'], notes: ['notes'],
  type_number: ['typeNr'], order_number: ['orderNr'], supplier: ['supplier'], top_group: ['topGroup'], group: ['productGroup'], subgroup: ['subGroup'],
  identifier: ['identifier'], price: ['price'], currency: ['currency'], price_unit: ['priceUnit'], pack_quantity: ['packQty'], quantity_unit: ['qtyUnit'],
  voltage: ['voltage'], current: ['current'], power: ['power'], tech_data: ['techData', 'terminal'], certificates: ['certificates'],
  width: ['width'], height: ['height'], depth: ['depth'], weight: ['weight'], mounting: ['mounting'], mounting_data: ['mountingData', 'powerLoss'],
  functions: ['functionTemplates', 'terminal'], accessories: ['accessories'], accessory: ['accessory', 'accessoryMount'], accessory_mount: ['accessoryMount'],
  fits: ['fits'], connection_points: ['connectionPoints'], licence: ['license'],
};

/**
 * Articolo proprio con le correzioni di OpenECraft: si prendono solo i campi cambiati rispetto all'invio, ognuno nel
 * suo campo. La descrizione nella lingua dell'app resta (l'inglese va in descriptions.en); i codici di OpenECraft
 * negli accessori, in fits e nel ponticello tornano ai codici della libreria.
 */
export function applyChanges(own: Part, upstream: Record<string, unknown>, changes: FieldChange[], localNr: (n: string) => string): Part {
  const lang = uiLang();
  const item = oecItemFromPart(own, { lang });
  // Articolo senza descrizione inglese: la descrizione era quella nella lingua dell'app e lì resta
  if (lang !== 'en' && own.descr1 && !oecFieldsOf(own).english && changes.some(c => c.field === 'description'))
    item.descriptions = { ...((item.descriptions as Record<string, string> | undefined) ?? {}), [lang]: own.descr1.trim() };
  for (const { field } of changes) {
    const v = upstream[field];
    if (field === 'accessories' || field === 'fits') item[field] = ((v as string[] | undefined) ?? []).map(localNr);
    else if (field === 'tech_data') item[field] = String(v ?? '').replace(/^(Jumper:\s*)(\S+)/gm, (_m, a: string, n: string) => a + localNr(n));
    else item[field] = v;
  }
  const fresh = partFromOecItem(item, { lang });
  const p: Part = { ...own, attrs: { ...own.attrs } };
  const set = p as unknown as Record<string, unknown>, from = fresh as unknown as Record<string, unknown>;
  for (const { field } of changes) {
    if (field === 'datasheet') {
      const sheet = (fresh.docs ?? []).find(d => d.oec === 'datasheet');
      const docs: PartDoc[] = (own.docs ?? []).filter(d => d.oec !== 'datasheet' && (d.kind !== 'datasheet' || !/^https?:/i.test(d.path)));
      p.docs = sheet ? [sheet, ...docs] : docs;
      continue;
    }
    for (const k of PART_KEYS[field] ?? []) { if (from[k] === undefined) delete set[k]; else set[k] = from[k]; }
  }
  // Gli attributi delle versioni precedenti ora sono campi
  for (const k of LEGACY_ATTRS) if (k in p.attrs || own.lite) p.attrs[k] = '';
  return p;
}

/** Codice della libreria per un codice di OpenECraft: stesso codice, oppure stesso costruttore e numero d'ordine */
export function localNumber(library: Part[], sent: OecSent[]): (n: string) => string {
  const bySent = new Map(sent.map(s => [s.number.toLowerCase(), s.partNr]));
  return (n: string) => {
    const key = n.toLowerCase();
    if (bySent.has(key)) return bySent.get(key)!;
    if (library.some(p => p.partNr.toLowerCase() === key)) return n;
    const order = n.replace(/^[^.]+\./, '').toLowerCase();
    return library.find(p => (p.orderNr ?? '').replace(/\s+/g, '').toLowerCase() === order)?.partNr ?? n;
  };
}

/** Articolo del file di OpenECraft (item) */
export function itemOf(text: string): Record<string, unknown> | undefined {
  try { const d = JSON.parse(text) as { kind?: string; item?: Record<string, unknown> }; return d?.kind === 'part' && d.item ? d.item : undefined; } catch { return undefined; }
}

/** Articolo di OpenECraft (dal file) come articolo della libreria, per confronti */
export const asPart = (item: Record<string, unknown>, src = OEC_GITHUB_SOURCE) => oecToPart(item as unknown as OecPart, src);
