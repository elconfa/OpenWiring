// Cataloghi di articoli di OpenECraft (github.com/nilres/OpenECraft, cartella
// crates/openecraft-parts/catalogs, licenza Apache-2.0): un file JSON per costruttore con
// { catalog, part_links, parts }. Ogni articolo diventa un articolo della libreria con codici,
// descrizione, misure, funzioni (morsetti), dati tecnici e collegamenti al sito del costruttore.
import type { Part, FunctionTemplate } from '../model/types';
import { tn, uiLang } from '../i18n/ui';
import { partFromOecItem, templatesOf, type OecLink } from './oecItem';
import { unzipSync, strFromU8 } from 'fflate';

export interface OecFunction { kind: string; pins?: string; description?: string }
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
interface OecCatalog { catalog?: { id?: string; name?: string; manufacturer?: string; version?: string }; part_links?: OecLink[]; parts?: OecPart[] }

/** Il JSON è un catalogo di OpenECraft? */
export function isOpenEcraftCatalog(data: unknown): data is OecCatalog {
  const d = data as OecCatalog;
  return !!d && typeof d === 'object' && Array.isArray(d.parts) && !!d.catalog && d.parts.every(p => typeof p?.number === 'string');
}

/** Funzioni di OpenECraft come modello funzione dell'articolo (vedi oecItem.ts) */
export const functionsOf = (fns: OecFunction[]): FunctionTemplate[] => templatesOf(fns as unknown as Record<string, unknown>[]);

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

/** Un articolo di OpenECraft (file di catalogo o server) come articolo della libreria, senza perdere campi */
export function oecToPart(p: OecPart, src: string, links: OecLink[] = [], maker?: string): Part {
  const part = partFromOecItem(p as unknown as Record<string, unknown>, { source: src, catalogLinks: links, maker, lang: uiLang() });
  if (p.revision) part.attrs[OEC_REVISION] = String(p.revision);
  return part;
}
