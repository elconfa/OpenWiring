// Articolo della libreria ↔ «item» di un articolo di OpenECraft (crates/openecraft-parts/src/part.rs, struct Part),
// in un solo posto e senza perdite: un articolo dei loro cataloghi letto e riscritto torna identico, campo per
// campo e nello stesso ordine (lo prova test/oecItem.test.ts su tutti i loro file). I campi che l'app non usa
// ancora restano in oecExtra; i campi di sola lettura del server (revisione, catalogo…) non si riscrivono.
import type { DocKind, FunctionTemplate, Part, PartDoc } from '../model/types';
import { isWebDoc, docKind } from '../model/partDocKind';

/** Nome italiano delle funzioni di OpenECraft (diventa la descrizione della funzione dell'articolo) */
export const FN_NAMES: Record<string, string> = {
  Coil: 'Bobina', No: 'Contatto NA', Nc: 'Contatto NC', Changeover: 'Contatto in scambio', PushbuttonNo: 'Pulsante NA',
  PushbuttonNc: 'Pulsante NC', MainContact: 'Contatto di potenza', MainContacts3: 'Contatto di potenza', MainContacts4: 'Contatto di potenza',
  Breaker1: 'Polo interruttore', Breaker2: 'Polo interruttore', Breaker3: 'Polo interruttore', Breaker4: 'Polo interruttore', MotorProtection: 'Polo salvamotore',
  Overload: 'Polo relè termico', Fuse: 'Fusibile', Fuse3: 'Fusibile', Disconnector3: 'Polo sezionatore', Disconnector4: 'Polo sezionatore',
  ResidualCurrent: 'Polo differenziale', SurgeProtection: 'Scaricatore di sovratensione', PowerSupply: 'Alimentatore', Signal: 'Segnalazione',
  SocketOutlet: 'Presa', PlcInput: 'Ingresso PLC', PlcOutput: 'Uscita PLC', PlcAnalogInput: 'Ingresso analogico', PlcAnalogOutput: 'Uscita analogica',
  Meter: 'Contatore di energia', CurrentTransformer: 'Trasformatore di corrente', PvGenerator: 'Generatore fotovoltaico',
  Battery: 'Batteria', FluidComponent: 'Componente fluidico', Generic: 'Funzione generica', Terminal: 'Morsetto',
};
/** Funzioni a più poli scritte «1 3 5 2 4 6» (prima gli ingressi, poi le uscite): nell'app una funzione per polo */
export const POLE_KINDS = /^(MainContacts\d|Breaker\d|MotorProtection|Overload|Fuse\d|Disconnector\d|ResidualCurrent)$/;

/**
 * Campi di «item» nell'ordine della struct Part; quelli con «?» si scrivono solo se non sono vuoti
 * (skip_serializing_if), gli altri sempre.
 */
const ORDER = ('number type_number order_number manufacturer supplier description note descriptions? notes? top_group group subgroup '
  + 'identifier erp_number? pdm_number? price currency price_unit prices? pack_quantity quantity_unit voltage current power tech_data '
  + 'certificates datasheet links? width height depth weight mounting mounting_data? functions symbol? plan_symbol? source_data? '
  + 'eplan_macro? eplan_variants? native_macro? picture? accessories required_accessories? accessory_list? accessory? accessory_mount? '
  + 'fits? components? model_2d? model_3d? photometry? connection_points? catalog? lifecycle? successor? variant_of? variant? '
  + 'variant_rule? attachments? revision? modified? portal_id? licence? drive_device_type?').split(' ');
const KEYS = ORDER.map(k => k.replace('?', ''));
const OPTIONAL = new Set(ORDER.filter(k => k.endsWith('?')).map(k => k.slice(0, -1)));
/** Campi che l'app legge e scrive con un campo proprio */
const MAPPED = new Set(['number', 'type_number', 'order_number', 'manufacturer', 'supplier', 'description', 'note', 'descriptions', 'notes',
  'top_group', 'group', 'subgroup', 'identifier', 'price', 'currency', 'price_unit', 'pack_quantity', 'quantity_unit', 'voltage', 'current',
  'power', 'tech_data', 'certificates', 'datasheet', 'width', 'height', 'depth', 'weight', 'mounting', 'mounting_data', 'functions',
  'accessories', 'accessory', 'accessory_mount', 'fits', 'connection_points', 'licence', 'picture']);
/** Campi del server di OpenECraft: si leggono (revisione, catalogo) ma non si inviano mai */
const SERVER_ONLY = new Set(['catalog', 'revision', 'modified', 'portal_id', 'attachments']);
const FN_KEYS = ['kind', 'pins', 'description'];

export interface OecLink { kind?: string; url?: string; title?: string }

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const t = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const pos = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined);
const nonEmpty = (v: unknown) => !(v === undefined || v === null || v === '' || v === 0 || v === false
  || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v as object).length));

/** Tipo del documento di un collegamento di OpenECraft (le pagine del prodotto non sono schede tecniche) */
const linkKind = (k: string | undefined): DocKind => (k === 'Manual' ? 'manual' : k === 'Datasheet' ? 'datasheet' : 'other');
const LINK_NAMES: Record<string, string> = { ProductPage: 'Pagina del prodotto', Downloads: 'Download', Datasheet: 'Scheda tecnica', Manual: 'Manuale' };

/** Funzioni di OpenECraft come modello funzione: i poli separati, tipo e campi in più conservati */
export function templatesOf(fns: Record<string, unknown>[]): FunctionTemplate[] {
  const out: FunctionTemplate[] = [];
  fns.forEach((f, i) => {
    const kind = str(f.kind) || 'Generic';
    const pins = str(f.pins).split(/\s+/).filter(Boolean);
    const own = str(f.description);
    const description = own || FN_NAMES[kind] || kind;
    const extra = Object.fromEntries(Object.entries(f).filter(([k, v]) => !FN_KEYS.includes(k) && typeof v === 'string' && v)) as Record<string, string>;
    const base = { kind, oecFn: i, ...(Object.keys(extra).length ? { oec: extra } : {}) };
    if (POLE_KINDS.test(kind) && pins.length >= 4 && pins.length % 2 === 0) {
      const n = pins.length / 2;
      for (let j = 0; j < n; j++) out.push({ pos: out.length + 1, description, connections: [pins[j], pins[j + n]], ...base });
      return;
    }
    // Contatti NA e NC con la categoria EPLAN (201, 202) usata dal controllo dei contatti
    const category = kind === 'No' || kind === 'PushbuttonNo' ? '201' : kind === 'Nc' || kind === 'PushbuttonNc' ? '202' : undefined;
    out.push({ pos: out.length + 1, description, connections: pins, ...(category ? { category } : {}), ...base });
  });
  return out;
}

/** Modello funzione come funzioni di OpenECraft; fallback per le funzioni senza tipo (articoli scritti a mano) */
export function oecFunctionsOf(ts: FunctionTemplate[], fallback: (run: FunctionTemplate[]) => Record<string, unknown>[]): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (let i = 0; i < ts.length;) {
    const f = ts[i];
    if (!f.kind) {
      const run: FunctionTemplate[] = [];
      while (i < ts.length && !ts[i].kind) run.push(ts[i++]);
      out.push(...fallback(run));
      continue;
    }
    const run: FunctionTemplate[] = [f];
    i++;
    if (f.oecFn !== undefined) while (i < ts.length && ts[i].kind === f.kind && ts[i].oecFn === f.oecFn) run.push(ts[i++]);
    const pins = run.length > 1 && run.every(r => r.connections.length === 2)
      ? [...run.map(r => r.connections[0]), ...run.map(r => r.connections[1])]
      : run.flatMap(r => r.connections);
    const d = f.description.trim();
    out.push({ kind: f.kind, pins: pins.join(' '), description: d === (FN_NAMES[f.kind] ?? f.kind) ? '' : d, ...(f.oec ?? {}) });
  }
  return out;
}

export interface FromOecOptions {
  /** Testo di Fonte (source) dell'articolo */
  source?: string;
  /** part_links del catalogo: modelli di indirizzo con {order_number}, {type_number}, {number} */
  catalogLinks?: OecLink[];
  /** Costruttore del catalogo, se l'articolo non lo dice */
  maker?: string;
  /** Lingua della descrizione dell'app (descr1): quella di «descriptions» se c'è, altrimenti l'inglese */
  lang?: string;
}

/** «item» di OpenECraft → articolo della libreria */
export function partFromOecItem(item: Record<string, unknown>, o: FromOecOptions = {}): Part {
  const lang = o.lang ?? 'it';
  const extra: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(item)) if (!MAPPED.has(k) && v !== undefined) extra[k] = v;
  const descriptions: Record<string, string> = { ...((item.descriptions as Record<string, string>) ?? {}) };
  const description = str(item.description);
  if (description) descriptions.en = description;
  const notes = (item.notes as Record<string, string>) ?? {};
  const md = { ...((item.mounting_data as Record<string, unknown>) ?? {}) };
  const fns = Array.isArray(item.functions) ? (item.functions as Record<string, unknown>[]) : [];
  const tech = str(item.tech_data);
  const docs: PartDoc[] = [];
  const sheet = str(item.datasheet);
  if (sheet) docs.push({ name: 'Scheda tecnica', path: sheet, kind: 'datasheet', oec: 'datasheet' });
  for (const l of (Array.isArray(item.links) ? item.links : []) as OecLink[])
    if (l.url && /^https?:\/\//i.test(l.url)) docs.push({ name: l.title || LINK_NAMES[l.kind ?? ''] || l.kind || 'Collegamento', path: l.url, oec: 'link', kind: linkKind(l.kind) });
  const fill = (url: string) => url.replace(/\{(order_number|type_number|number)\}/g, (_m, k: string) => encodeURIComponent(str(item[k]) || str(item.type_number) || str(item.number)));
  for (const l of o.catalogLinks ?? []) {
    if (!l.url || !/^https?:\/\//i.test(l.url) || (/\{order_number\}/.test(l.url) && !str(item.order_number))) continue;
    docs.push({ name: l.title || LINK_NAMES[l.kind ?? ''] || l.kind || 'Collegamento', path: fill(l.url), oec: 'catalog', kind: linkKind(l.kind) });
  }
  const list = (v: unknown) => (Array.isArray(v) && v.length ? (v as string[]).slice() : undefined);
  const picture = str(item.picture);
  const p: Part = {
    partNr: str(item.number),
    typeNr: t(item.type_number), orderNr: t(item.order_number), manufacturer: t(item.manufacturer) ?? o.maker, supplier: t(item.supplier),
    descr1: (descriptions[lang] ?? description) || undefined,
    ...(Object.keys(descriptions).length ? { descriptions } : {}),
    note: str(item.note) || undefined,
    ...(Object.keys(notes).length ? { notes: { ...notes } } : {}),
    topGroup: t(item.top_group), productGroup: t(item.group), subGroup: t(item.subgroup), identifier: t(item.identifier),
    price: pos(item.price), currency: t(item.currency), priceUnit: pos(item.price_unit), packQty: pos(item.pack_quantity), qtyUnit: t(item.quantity_unit),
    voltage: t(item.voltage), current: t(item.current), power: t(item.power),
    techData: tech || undefined, certificates: t(item.certificates),
    width: pos(item.width), height: pos(item.height), depth: pos(item.depth), weight: pos(item.weight),
    mounting: t(item.mounting),
    ...(Object.keys(md).length ? { mountingData: md } : {}),
    ...(pos(md.power_loss) ? { powerLoss: md.power_loss as number } : {}),
    functionTemplates: templatesOf(fns),
    // Morsetto: piani dalla riga «Levels: N» dei dati tecnici
    ...(fns.some(f => f.kind === 'Terminal') ? { terminal: { levels: Math.min(3, Number(/^Levels:\s*(\d)/m.exec(tech)?.[1]) || 1) } } : {}),
    accessories: list(item.accessories), fits: list(item.fits),
    ...(item.accessory ? { accessory: true, accessoryMount: str(item.accessory_mount) || undefined } : {}),
    ...(Array.isArray(item.connection_points) && item.connection_points.length ? { connectionPoints: item.connection_points as Record<string, unknown>[] } : {}),
    license: t(item.licence),
    ...(/^[A-Za-z0-9+/=\s]{40,}$/.test(picture) ? { picture: `data:image/jpeg;base64,${picture.replace(/\s+/g, '')}` } : {}),
    docs,
    ...(Object.keys(extra).length ? { oecExtra: extra } : {}),
    attrs: o.source ? { Fonte: o.source } : {},
    source: o.source,
  };
  for (const k of Object.keys(p) as (keyof Part)[]) if (p[k] === undefined) delete p[k];
  return p;
}

// --- Dall'articolo ---

const clean = (s: string | undefined) => (s ?? '').trim();
const num = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const yes = (s: string | undefined) => /^(sì|si|yes|true)$/i.test(clean(s));
const listOf = (s: string | undefined) => (s ?? '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);

/**
 * Campi di OpenECraft dell'articolo, anche dagli attributi con cui le versioni fino alla 2.2.12 li tenevano
 * (Lettera di sigla, Dati tecnici, Montaggio, Accessori, Accessorio, OpenECraft descrizione, OpenECraft gruppo)
 */
export function oecFieldsOf(p: Part) {
  const a = p.attrs ?? {};
  const legacyTech = clean(a['Dati tecnici']);
  let note = clean(p.note);
  // Fino alla 2.2.12 l'import metteva i dati tecnici anche nella nota, davanti alla nota vera
  if (!p.techData && legacyTech && note.startsWith(legacyTech)) note = note.slice(legacyTech.length).trim();
  return {
    english: clean(p.descriptions?.en) || clean(a['OpenECraft descrizione']),
    group: clean(a['OpenECraft gruppo']) || clean(p.productGroup),
    identifier: clean(p.identifier ?? a['Lettera di sigla']),
    techData: clean(p.techData ?? legacyTech),
    mounting: clean(p.mounting ?? a['Montaggio']),
    accessories: p.accessories ?? listOf(a['Accessori']),
    accessory: p.accessory ?? yes(a['Accessorio']),
    accessoryMount: clean(p.accessoryMount ?? a['Montaggio accessorio']),
    jumper: /^Jumper:\s*(\S+)/m.exec(clean(p.techData ?? legacyTech))?.[1] ?? clean(a['Ponticello']),
    note,
  };
}

/** Attributi delle versioni fino alla 2.2.12 che ora sono campi (vuoti: si tolgono dall'articolo) */
export const LEGACY_ATTRS = ['Lettera di sigla', 'Dati tecnici', 'Montaggio', 'Accessori', 'Accessorio', 'Montaggio accessorio', 'Ponticello', 'OpenECraft descrizione', 'OpenECraft gruppo', 'Gruppo'];

export interface ToOecOptions {
  /** Lingua di descr1 (vedi FromOecOptions.lang) */
  lang?: string;
  /** Licenza se l'articolo non ne ha una */
  licence?: string;
  /** Funzioni degli elementi senza tipo di OpenECraft (articoli scritti a mano): di serie una per elemento */
  functions?: (run: FunctionTemplate[]) => Record<string, unknown>[];
  /** Foto JPEG dell'articolo (base64) nel file: di serie no (le foto dei costruttori non si condividono) */
  picture?: boolean;
}

const plainFunctions = (run: FunctionTemplate[]) => run.filter(f => f.connections.length).map(f => ({ kind: 'Generic', pins: f.connections.join(' '), description: f.description.trim() }));

/** Articolo della libreria → «item» di OpenECraft, con i campi nell'ordine dei loro file */
export function oecItemFromPart(p: Part, o: ToOecOptions = {}): Record<string, unknown> {
  const lang = o.lang ?? 'it';
  const f = oecFieldsOf(p);
  const extra = p.oecExtra ?? {};
  const descr1 = clean(p.descr1);
  const description = lang === 'en' ? descr1 || f.english : f.english || descr1 || clean(p.descr2) || clean(p.typeNr);
  const descriptions: Record<string, string> = { ...(p.descriptions ?? {}) };
  delete descriptions.en;
  if (lang !== 'en' && descr1 && descr1 !== description) descriptions[lang] = descr1;
  const web = (p.docs ?? []).filter(d => isWebDoc(d.path) && d.oec !== 'catalog');
  const sheet = web.find(d => d.oec === 'datasheet') ?? web.find(d => !d.oec && docKind(d) === 'datasheet') ?? web.find(d => !d.oec);
  const ownLinks = web.filter(d => d !== sheet && !d.oec).map(d => ({ kind: docKind(d) === 'manual' ? 'Manual' : 'ProductPage', url: d.path, title: d.name }));
  const links = [...((extra.links as OecLink[] | undefined) ?? []), ...ownLinks];
  const md: Record<string, unknown> = { ...(p.mountingData ?? {}) };
  if (num(p.powerLoss)) md.power_loss = p.powerLoss; else delete md.power_loss;
  const functions = oecFunctionsOf(p.functionTemplates, o.functions ?? plainFunctions);
  if (p.terminal && !functions.length) for (let i = 0; i < p.terminal.levels; i++) functions.push({ kind: 'Terminal', pins: p.terminal.levels > 1 ? `${2 * i + 1} ${2 * i + 2}` : '1 2', description: '' });
  const sorted = (m: Record<string, string>) => Object.fromEntries(Object.keys(m).sort().filter(k => m[k]).map(k => [k, m[k]]));
  const jpeg = /^data:image\/jpeg;base64,(.+)$/.exec(p.picture ?? '')?.[1];
  const values: Record<string, unknown> = {
    ...extra,
    number: p.partNr.trim(), type_number: clean(p.typeNr), order_number: clean(p.orderNr), manufacturer: clean(p.manufacturer), supplier: clean(p.supplier),
    description, note: f.note, descriptions: sorted(descriptions), notes: sorted(p.notes ?? {}),
    top_group: clean(p.topGroup) || 'Electrical', group: f.group, subgroup: clean(p.subGroup), identifier: f.identifier,
    price: num(p.price), currency: clean(p.currency) || 'EUR', price_unit: p.priceUnit && p.priceUnit > 0 ? Math.round(p.priceUnit) : 1,
    pack_quantity: p.packQty && p.packQty > 0 ? Math.round(p.packQty) : 1, quantity_unit: clean(p.qtyUnit) || 'pcs',
    voltage: clean(p.voltage), current: clean(p.current), power: clean(p.power), tech_data: f.techData, certificates: clean(p.certificates),
    datasheet: sheet?.path ?? '', links,
    width: num(p.width), height: num(p.height), depth: num(p.depth), weight: num(p.weight),
    mounting: f.mounting, mounting_data: md, functions,
    ...(o.picture && jpeg ? { picture: jpeg } : {}),
    accessories: f.accessories,
    accessory: f.accessory, accessory_mount: f.accessory ? f.accessoryMount : '',
    fits: p.fits ?? [],
    ...(p.kit?.length && !extra.components ? { components: p.kit.map(k => ({ number: k.partNr, quantity: k.qty ?? 1 })) } : {}),
    connection_points: p.connectionPoints ?? [],
    licence: clean(p.license) || o.licence || '',
  };
  return orderItem(values);
}

/**
 * Campi di «item» nell'ordine della struct Part, senza quelli facoltativi vuoti e senza quelli del server; i campi
 * che la struct non ha ancora nella versione letta qui vanno in fondo, come sono
 */
export function orderItem(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of KEYS) {
    if (SERVER_ONLY.has(k) || !(k in values)) continue;
    const v = values[k];
    if (OPTIONAL.has(k) && !nonEmpty(v)) continue;
    out[k] = v;
  }
  for (const [k, v] of Object.entries(values)) if (!(k in out) && !SERVER_ONLY.has(k) && !KEYS.includes(k) && v !== undefined) out[k] = v;
  return out;
}
