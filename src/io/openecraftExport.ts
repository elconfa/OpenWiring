// Articoli nel formato dei cataloghi di OpenECraft (github.com/nilres/OpenECraft, docs/parts-server.md):
// uno ZIP con la cartella del catalogo, il suo catalog.json e un file per articolo in parts/<prefisso>/<resto>.json
// ({ format, id, kind: "part", standard: "general", key, name, item }), come lo legge e lo scrive il loro
// server (POST /catalogs/{id}/parts.zip) e come sono i cataloghi inclusi nel loro programma.
// Ogni articolo porta la licenza e la scheda tecnica (fonte dei dati), come chiedono le loro regole.
import type { FunctionTemplate, Part } from '../model/types';
import { isWebDoc, docKind } from '../model/partDocs';
import { zipSync, strToU8 } from 'fflate';

export interface OecExportOptions {
  /** Id del catalogo (cartella): minuscole, cifre e _ */
  id: string;
  name: string;
  /** Licenza o fonte dei dati, data a ogni articolo (es. "Apache-2.0, Massimo Rossi, from public data sheets") */
  licence: string;
  description?: string;
}

/** Id che OpenECraft dà a un elemento della libreria senza id proprio: SHA-256 di «general/part/<chiave>», 32 cifre */
export async function oecItemId(key: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`general/part/${key}`));
  return [...new Uint8Array(buf)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Tipo di funzione di OpenECraft (FnKind) dal modello funzione dell'articolo */
export function oecFunctionKind(f: FunctionTemplate): string {
  const d = `${f.category ?? ''} ${f.description}`.toLowerCase();
  const n = f.connections.length;
  if (f.category === '201' || /\bna\b|\bno\b|normalmente aperto|normally open/.test(d)) return /pulsant|push/.test(d) ? 'PushbuttonNo' : 'No';
  if (f.category === '202' || /\bnc\b|normalmente chiuso|normally closed/.test(d)) return /pulsant|push/.test(d) ? 'PushbuttonNc' : 'Nc';
  if (/scambio|changeover|\bco\b/.test(d)) return 'Changeover';
  if (/bobina|coil/.test(d)) return 'Coil';
  if (/morsett|terminal/.test(d)) return 'Terminal';
  if (/salvamotore|motor protection/.test(d)) return 'MotorProtection';
  if (/termic|overload/.test(d)) return 'Overload';
  if (/differenzial|residual/.test(d)) return 'ResidualCurrent';
  if (/fusibil|fuse/.test(d)) return n >= 6 ? 'Fuse3' : 'Fuse';
  if (/sezionator|disconnect/.test(d)) return n >= 8 ? 'Disconnector4' : 'Disconnector3';
  if (/interruttore|breaker|polo/.test(d)) return n >= 8 ? 'Breaker4' : n >= 6 ? 'Breaker3' : n >= 4 ? 'Breaker2' : 'Breaker1';
  if (/potenza|main contact/.test(d)) return n >= 8 ? 'MainContacts4' : n >= 6 ? 'MainContacts3' : 'MainContact';
  if (/alimentator|power supply/.test(d)) return 'PowerSupply';
  if (/ingresso analog|analog input/.test(d)) return 'PlcAnalogInput';
  if (/uscita analog|analog output/.test(d)) return 'PlcAnalogOutput';
  if (/ingresso|input/.test(d)) return 'PlcInput';
  if (/uscita|output/.test(d)) return 'PlcOutput';
  if (/motore|motor/.test(d)) return 'Motor3';
  if (/presa|socket/.test(d)) return 'SocketOutlet';
  if (/spia|lampad|signal|segnala/.test(d)) return 'Signal';
  if (/sensore|sensor/.test(d)) return 'Sensor';
  if (/pin|spina|plug/.test(d)) return 'PlugPin';
  return 'Generic';
}

const clean = (s: string | undefined) => (s ?? '').trim();
const num = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** Articolo come «item» di OpenECraft */
export function oecItem(p: Part, licence: string): Record<string, unknown> {
  const web = (p.docs ?? []).filter(d => isWebDoc(d.path));
  const sheet = web.find(d => docKind(d) === 'datasheet') ?? web[0];
  const fns = p.functionTemplates.filter(f => f.connections.length).map(f => ({ kind: oecFunctionKind(f), pins: f.connections.join(' '), description: clean(f.description) }));
  if (p.terminal && !fns.length) for (let i = 0; i < p.terminal.levels; i++) fns.push({ kind: 'Terminal', pins: p.terminal.levels > 1 ? `${2 * i + 1} ${2 * i + 2}` : '1 2', description: '' });
  return {
    number: p.partNr.trim(),
    type_number: clean(p.typeNr),
    order_number: clean(p.orderNr),
    manufacturer: clean(p.manufacturer),
    supplier: '',
    description: clean(p.descr1) || clean(p.descr2) || clean(p.typeNr),
    note: clean(p.descr1) && clean(p.descr2) ? clean(p.descr2) : '',
    top_group: 'Electrical',
    group: clean(p.productGroup),
    subgroup: clean(p.subGroup),
    identifier: '',
    price: 0, currency: clean(p.currency) || 'EUR', price_unit: 1, pack_quantity: p.packQty && p.packQty > 0 ? Math.round(p.packQty) : 1, quantity_unit: clean(p.qtyUnit) || 'pcs',
    voltage: clean(p.voltage), current: clean(p.current), power: clean(p.power), tech_data: '', certificates: '',
    datasheet: sheet?.path ?? '',
    ...(web.length > (sheet ? 1 : 0) ? { links: web.filter(d => d !== sheet).map(d => ({ kind: docKind(d) === 'manual' ? 'Manual' : 'ProductPage', url: d.path, title: d.name })) } : {}),
    width: num(p.width), height: num(p.height), depth: num(p.depth), weight: num(p.weight),
    mounting: '',
    ...(p.powerLoss ? { mounting_data: { power_loss: p.powerLoss } } : {}),
    functions: fns,
    accessories: [],
    ...(p.kit?.length ? { components: p.kit.map(k => ({ number: k.partNr, quantity: k.qty ?? 1 })) } : {}),
    licence: clean(p.license) || licence,
  };
}

/** Cartella e nome del file di un articolo: parts/<prefisso>/<resto>.json (senza prefisso: parts/_/<codice>.json) */
export function oecPartPath(number: string): string {
  const safe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || '_';
  const m = /^([A-Za-z][A-Za-z0-9&]{0,7})\.(?=\S)/.exec(number);
  return m ? `parts/${safe(m[1])}/${safe(number.slice(m[0].length))}.json` : `parts/_/${safe(number)}.json`;
}

/** ZIP del catalogo: <id>/catalog.json e <id>/parts/…; restituisce anche i codici scartati (doppioni) */
export async function openEcraftZip(parts: Part[], o: OecExportOptions): Promise<{ zip: Uint8Array; count: number; skipped: string[] }> {
  const files: Record<string, Uint8Array> = {};
  const makers = [...new Set(parts.map(p => clean(p.manufacturer)).filter(Boolean))];
  const catalog = {
    catalog: {
      id: o.id, name: o.name, manufacturer: makers.length === 1 ? makers[0] : '', version: new Date().toISOString().slice(0, 10),
      licence: o.licence,
      description: o.description ?? 'Parts written by hand in OpenWiring from the manufacturers\' public data sheets (see the datasheet of each part); check against the manufacturer data before ordering.',
    },
    part_links: [],
  };
  files[`${o.id}/catalog.json`] = strToU8(`${JSON.stringify(catalog, null, 2)}\n`);
  const seen = new Set<string>(), skipped: string[] = [];
  for (const p of parts) {
    const key = p.partNr.trim();
    const path = `${o.id}/${oecPartPath(key)}`;
    if (!key || seen.has(path.toLowerCase())) { skipped.push(p.partNr); continue; }
    seen.add(path.toLowerCase());
    const file = { id: await oecItemId(key), name: key, format: 1, kind: 'part', standard: 'general', key, item: oecItem(p, o.licence) };
    files[path] = strToU8(`${JSON.stringify(file, null, 2)}\n`);
  }
  return { zip: zipSync(files, { level: 9 }), count: seen.size, skipped };
}
