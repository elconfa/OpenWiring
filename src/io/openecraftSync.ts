// Articoli scambiati con OpenECraft su GitHub: quelli presi dai cataloghi (con lo SHA del file, per riconoscere
// gli aggiornamenti) e quelli inviati con una pull request (con l'articolo inviato, per vedere e riprendere le
// correzioni del responsabile dopo l'unione). Gli invii si ricordano nel database dell'app (kv «oecSent»).
import type { Part, PartDoc } from '../model/types';
import { oecToPart, functionsOf, type OecPart } from './openecraftParts';
import { looksItalian, type OecDraft, type OecTarget, draftItem, draftPath } from './openecraftContrib';
import type { DownloadedCatalog } from './openecraftGithub';
import { kvGet, kvSet } from './storage';
import { tn } from '../i18n/ui';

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
  mounting: tn('Montaggio'), mounting_data: tn('Potenza dissipata'), functions: tn('Modello funzione'), accessories: tn('Accessori'),
  accessory: tn('Accessorio'), accessory_mount: tn('Montaggio accessorio'),
};

/**
 * Articolo proprio con le correzioni di OpenECraft: si prendono solo i campi cambiati rispetto all'invio.
 * La descrizione inglese va nell'attributo «OpenECraft descrizione» (e nella descrizione se quella propria è
 * già in inglese); i codici di OpenECraft negli accessori e nel ponticello tornano ai codici della libreria.
 */
export function applyChanges(own: Part, upstream: Record<string, unknown>, changes: FieldChange[], localNr: (n: string) => string): Part {
  const p: Part = { ...own, attrs: { ...own.attrs } };
  const s = (k: string) => (typeof upstream[k] === 'string' ? (upstream[k] as string).trim() : '');
  const n = (k: string) => (typeof upstream[k] === 'number' && (upstream[k] as number) > 0 ? upstream[k] as number : undefined);
  const attr = (k: string, v: string | undefined) => { p.attrs[k] = v ?? ''; };
  for (const { field } of changes) {
    switch (field) {
      case 'description':
        attr('OpenECraft descrizione', s('description'));
        if (!own.descr1 || !looksItalian(own.descr1)) p.descr1 = s('description');
        break;
      case 'type_number': p.typeNr = s('type_number') || p.typeNr; break;
      case 'group': p.productGroup = s('group'); break;
      case 'subgroup': p.subGroup = s('subgroup'); break;
      case 'identifier': attr('Lettera di sigla', s('identifier')); break;
      case 'voltage': p.voltage = s('voltage') || undefined; break;
      case 'current': p.current = s('current') || undefined; break;
      case 'power': p.power = s('power') || undefined; break;
      case 'width': p.width = n('width'); break;
      case 'height': p.height = n('height'); break;
      case 'depth': p.depth = n('depth'); break;
      case 'weight': p.weight = n('weight'); break;
      case 'pack_quantity': p.packQty = n('pack_quantity'); break;
      case 'mounting': attr('Montaggio', s('mounting')); break;
      case 'mounting_data': p.powerLoss = (upstream.mounting_data as { power_loss?: number } | undefined)?.power_loss; break;
      case 'tech_data': {
        const t = s('tech_data');
        attr('Dati tecnici', t);
        const j = /^Jumper:\s*(\S+)/m.exec(t)?.[1];
        attr('Ponticello', j ? localNr(j) : '');
        break;
      }
      case 'accessory': attr('Accessorio', upstream.accessory ? 'sì' : ''); break;
      case 'accessory_mount': attr('Montaggio accessorio', s('accessory_mount')); break;
      case 'accessories': attr('Accessori', ((upstream.accessories as string[] | undefined) ?? []).map(localNr).join(', ')); break;
      case 'functions': {
        const fns = functionsOf((upstream.functions as { kind: string; pins?: string }[] | undefined) ?? []);
        if (fns.length || !own.functionTemplates.length) p.functionTemplates = fns;
        if (((upstream.functions as { kind: string }[] | undefined) ?? []).some(f => f.kind === 'Terminal')) p.terminal = p.terminal ?? { levels: 1 };
        break;
      }
      case 'datasheet': {
        const url = s('datasheet');
        const docs: PartDoc[] = (own.docs ?? []).filter(d => d.kind !== 'datasheet' || !/^https?:/i.test(d.path));
        if (url) docs.unshift({ name: tn('Scheda tecnica'), path: url, kind: 'datasheet' });
        p.docs = docs;
        break;
      }
      default: break;
    }
  }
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
