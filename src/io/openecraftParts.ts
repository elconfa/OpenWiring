// Cataloghi di articoli di OpenECraft (github.com/nilres/OpenECraft, cartella
// crates/openecraft-parts/catalogs, licenza Apache-2.0): un file JSON per costruttore con
// { catalog, part_links, parts }. Ogni articolo diventa un articolo della libreria con codici,
// descrizione, misure, funzioni (morsetti), dati tecnici e collegamenti al sito del costruttore.
import type { Part, FunctionTemplate, PartDoc } from '../model/types';
import { tn } from '../i18n/ui';
import { unzipSync, strFromU8 } from 'fflate';

export interface OecFunction { kind: string; pins?: string }
export interface OecPart {
  number: string; type_number?: string; order_number?: string; manufacturer?: string; description?: string;
  group?: string; subgroup?: string; top_group?: string; identifier?: string;
  width?: number; height?: number; depth?: number; weight?: number; price?: number; currency?: string; price_unit?: number;
  pack_quantity?: number; quantity_unit?: string; licence?: string;
  mounting?: string; voltage?: string; current?: string; power?: string; tech_data?: string; note?: string;
  datasheet?: string; accessories?: string[]; functions?: OecFunction[];
  /** Articolo che si monta su un altro (contatto ausiliario, blocco contatti) e lato su cui va */
  accessory?: boolean; accessory_mount?: string;
  mounting_data?: { power_loss?: number };
  /** Dal server: collegamenti dell'articolo, foto (JPEG in base64), catalogo e revisione */
  links?: OecLink[]; picture?: string; catalog?: string; revision?: number;
}
interface OecLink { kind?: string; url?: string; title?: string }
interface OecCatalog { catalog?: { id?: string; name?: string; manufacturer?: string; version?: string }; part_links?: OecLink[]; parts?: OecPart[] }

/** Nome italiano delle funzioni di OpenECraft (diventa la descrizione della funzione dell'articolo) */
const NAMES: Record<string, string> = {
  Coil: 'Bobina', No: 'Contatto NA', Nc: 'Contatto NC', Changeover: 'Contatto in scambio', PushbuttonNo: 'Pulsante NA',
  MainContact: 'Contatto di potenza', MainContacts3: 'Contatto di potenza', MainContacts4: 'Contatto di potenza',
  Breaker1: 'Polo interruttore', Breaker2: 'Polo interruttore', Breaker3: 'Polo interruttore', Breaker4: 'Polo interruttore', MotorProtection: 'Polo salvamotore',
  Overload: 'Polo relè termico', Fuse: 'Fusibile', Fuse3: 'Fusibile', Disconnector3: 'Polo sezionatore', ResidualCurrent: 'Polo differenziale',
  SurgeProtection: 'Scaricatore di sovratensione', PowerSupply: 'Alimentatore', Signal: 'Segnalazione', SocketOutlet: 'Presa',
  PlcInput: 'Ingresso PLC', PlcOutput: 'Uscita PLC', PlcAnalogInput: 'Ingresso analogico', PlcAnalogOutput: 'Uscita analogica',
  Meter: 'Contatore di energia', CurrentTransformer: 'Trasformatore di corrente', PvGenerator: 'Generatore fotovoltaico',
  Battery: 'Batteria', FluidComponent: 'Componente fluidico', Generic: 'Funzione generica', Terminal: 'Morsetto',
};
/** Funzioni a più poli scritte come "1 3 5 2 4 6" (prima gli ingressi, poi le uscite): una funzione per polo */
const POLES = /^(MainContacts\d|Breaker\d|MotorProtection|Overload|Fuse\d|Disconnector\d|ResidualCurrent)$/;

/** Il JSON è un catalogo di OpenECraft? */
export function isOpenEcraftCatalog(data: unknown): data is OecCatalog {
  const d = data as OecCatalog;
  return !!d && typeof d === 'object' && Array.isArray(d.parts) && !!d.catalog && d.parts.every(p => typeof p?.number === 'string');
}

export function functionsOf(fns: OecFunction[]): FunctionTemplate[] {
  const out: FunctionTemplate[] = [];
  for (const f of fns) {
    const pins = (f.pins ?? '').split(/\s+/).filter(Boolean);
    if (!pins.length) continue;
    const description = NAMES[f.kind] ?? f.kind;
    if (POLES.test(f.kind) && pins.length >= 4 && pins.length % 2 === 0) {
      const n = pins.length / 2;
      for (let i = 0; i < n; i++) out.push({ pos: out.length + 1, description, connections: [pins[i], pins[i + n]] });
      continue;
    }
    // Contatti NA e NC con la categoria EPLAN (201, 202) usata dal controllo dei contatti
    const category = f.kind === 'No' || f.kind === 'PushbuttonNo' ? '201' : f.kind === 'Nc' ? '202' : undefined;
    out.push({ pos: out.length + 1, description, connections: pins, ...(category ? { category } : {}) });
  }
  return out;
}

const LINK_NAMES: Record<string, string> = { ProductPage: 'Pagina del prodotto', Downloads: 'Download', Datasheet: 'Scheda tecnica' };

function linksOf(p: OecPart, links: OecLink[]): PartDoc[] {
  const fill = (url: string) => url.replace(/\{(order_number|type_number|number)\}/g, (_m, k: keyof OecPart) => encodeURIComponent(String(p[k] ?? p.type_number ?? p.number)));
  const docs: PartDoc[] = [];
  if (p.datasheet && /^https?:\/\//i.test(p.datasheet)) docs.push({ name: 'Scheda tecnica', path: p.datasheet, kind: 'datasheet' });
  for (const l of [...links, ...(p.links ?? [])]) {
    if (!l.url || !/^https?:\/\//i.test(l.url)) continue;
    if (/\{order_number\}/.test(l.url) && !p.order_number) continue;
    docs.push({ name: l.title || LINK_NAMES[l.kind ?? ''] || l.kind || 'Collegamento', path: fill(l.url) });
  }
  return docs;
}

/**
 * Formato a cartelle (da dicembre 2026): catalog.json con { catalog, part_links } e un file per articolo
 * { kind: "part", item: { … } }; dal server si scarica come ZIP (GET /catalogs/{id}/parts.zip).
 * I file di articolo (e il catalog.json, se c'è) diventano un catalogo nel formato a file unico.
 */
export function openEcraftFromFiles(files: { name: string; text: string }[]): OecCatalog | undefined {
  const head = files.find(f => /(^|\/)catalog\.json$/i.test(f.name));
  const base: OecCatalog = head ? (() => { try { return JSON.parse(head.text) as OecCatalog; } catch { return {}; } })() : {};
  const parts: OecPart[] = [];
  for (const f of files) {
    if (f === head || !/\.json$/i.test(f.name)) continue;
    try {
      const d = JSON.parse(f.text) as { kind?: string; item?: OecPart };
      if (d?.kind === 'part' && d.item && typeof d.item.number === 'string') parts.push(d.item);
    } catch { /* non è un file di articolo */ }
  }
  if (!parts.length) return undefined;
  return { catalog: base.catalog ?? { name: parts[0].manufacturer, manufacturer: parts[0].manufacturer }, part_links: base.part_links ?? [], parts };
}

/** Archivio ZIP di un catalogo (parts.zip del server di OpenECraft) */
export function openEcraftFromZip(data: Uint8Array): OecCatalog | undefined {
  let files: Record<string, Uint8Array>;
  try { files = unzipSync(data, { filter: f => /\.json$/i.test(f.name) }); } catch { return undefined; }
  return openEcraftFromFiles(Object.entries(files).map(([name, d]) => ({ name, text: strFromU8(d) })));
}

/** Legge un catalogo di OpenECraft; source è il nome del file */
export function parseOpenEcraftCatalog(text: string, source: string): { parts: Part[]; name?: string; error?: string } {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { parts: [], error: tn('non è un file JSON valido') }; }
  return partsOfCatalog(data, source);
}

/** Articoli di un catalogo già letto (file unico, oppure ricostruito da cartella o ZIP) */
export function partsOfCatalog(data: unknown, source: string): { parts: Part[]; name?: string; error?: string } {
  if (!isOpenEcraftCatalog(data)) return { parts: [], error: tn('non è un catalogo di articoli di OpenECraft') };
  const cat = data.catalog ?? {};
  const name = [cat.name ?? cat.manufacturer ?? cat.id, cat.version].filter(Boolean).join(' ');
  const src = `OpenECraft · ${name || source} (Apache-2.0)`;
  const links = data.part_links ?? [];
  return { parts: data.parts!.map(p => oecToPart(p, src, links, cat.manufacturer)), name };
}

/** Revisione dell'articolo sul server di OpenECraft (attributo), per sapere se è cambiato */
export const OEC_REVISION = 'OpenECraft revisione';

/** Un articolo di OpenECraft (file di catalogo o server) come articolo della libreria */
export function oecToPart(p: OecPart, src: string, links: OecLink[] = [], maker?: string): Part {
  const attrs: Record<string, string> = { Fonte: src };
  const put = (k: string, v: unknown) => { if (v !== undefined && v !== null && String(v).trim()) attrs[k] = String(v).trim(); };
  put('Montaggio', p.mounting);
  put('Lettera di sigla', p.identifier); put('Gruppo', p.top_group ? `${p.top_group} / ${p.group ?? ''}` : p.group);
  put('Accessori', p.accessories?.join(', ')); put(OEC_REVISION, p.revision);
  if (p.accessory) { put('Accessorio', 'sì'); put('Montaggio accessorio', p.accessory_mount); }
  // Il morsetto nomina il suo ponticello con la riga «Jumper: <codice>» dei dati tecnici
  put('Ponticello', /^Jumper:\s*(\S+)/m.exec(p.tech_data ?? '')?.[1]);
  put('Dati tecnici', p.tech_data);
  const t = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined);
  const fns = p.functions ?? [];
  return {
    partNr: p.number,
    typeNr: t(p.type_number), orderNr: t(p.order_number), manufacturer: t(p.manufacturer) ?? maker,
    descr1: t(p.description), productGroup: t(p.group), subGroup: t(p.subgroup),
    voltage: t(p.voltage), current: t(p.current), power: t(p.power),
    currency: t(p.currency), priceUnit: n(p.price_unit), packQty: n(p.pack_quantity), qtyUnit: t(p.quantity_unit),
    license: t(p.licence) ?? src,
    width: n(p.width), height: n(p.height), depth: n(p.depth), weight: n(p.weight), price: n(p.price),
    ...(n(p.mounting_data?.power_loss) ? { powerLoss: p.mounting_data!.power_loss } : {}),
    note: [p.tech_data, p.note].filter(Boolean).join('\n') || undefined,
    docs: linksOf(p, links),
    functionTemplates: functionsOf(fns),
    ...(fns.some(f => f.kind === 'Terminal') ? { terminal: { levels: Math.min(3, Number(/^Levels:\s*(\d)/m.exec(p.tech_data ?? '')?.[1]) || 1) } } : {}),
    ...(typeof p.picture === 'string' && /^[A-Za-z0-9+/=\s]{40,}$/.test(p.picture) ? { picture: `data:image/jpeg;base64,${p.picture.replace(/\s+/g, '')}` } : {}),
    attrs, source: src,
  };
}
