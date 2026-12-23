// Prefisso del produttore nei codici degli articoli («ABB.OT40F4», «SIE.3RV2011-1KA10»): il codice resta unico
// anche con produttori diversi che usano lo stesso numero, e combacia con i cataloghi di OpenECraft (stessi
// prefissi dove il produttore c'è anche lì) e con gli articoli presi da EDZ (SIE., ABB., PXC., WAGO.…).
import type { Part } from './types';

/** Prefissi dei produttori più comuni (nome senza accenti, minuscolo → prefisso) */
export const MAKER_PREFIX: Record<string, string> = {
  // Come nei cataloghi di OpenECraft
  'abb': 'ABB', 'beckhoff': 'BECK', 'cosmo': 'COSMO', 'dehn': 'DEH', 'gira': 'GIRA', 'hager': 'HAG', 'janitza': 'JAN',
  'jinkosolar': 'JINKO', 'ledvance': 'LDV', 'longi': 'LONGI', 'loxone': 'LOX', 'mdt': 'MDT', 'mennekes': 'MEN', 'merten': 'MER',
  'phoenix contact': 'PXC', 'pylontech': 'PYL', 'schneider electric': 'SCH', 'schneider': 'SCH', 'siemens': 'SIE', 'signify': 'SIG',
  'spelsberg': 'SPE', 'striebel & john': 'SJ', 'victron energy': 'VIC', 'wago': 'WAGO', 'weidmuller': 'WEI', 'weidmueller': 'WEI',
  // Altri produttori
  'allen-bradley': 'AB', 'rockwell automation': 'AB', 'alfamatic': 'ALF', 'balluff': 'BAL', 'banner': 'BAN', 'berica cavi': 'BER',
  'bticino': 'BTI', 'cembre': 'CEM', 'danfoss': 'DAN', 'eaton': 'ETN', 'eriflex': 'ERI', 'nvent eriflex': 'ERI', 'eta': 'ETA',
  'fandis': 'FAN', 'festo': 'FES', 'finder': 'FIN', 'gefran': 'GEF', 'gewiss': 'GEW', 'ifm': 'IFM', 'ifm electronic': 'IFM',
  'kunbus': 'RPI', 'revolution pi': 'RPI', 'lapp': 'LAPP', 'legrand': 'LEG', 'lovato': 'LOV', 'lovato electric': 'LOV',
  'min-tec': 'MINT', 'mini motor': 'MM', 'mitsubishi electric': 'MEL', 'murrelektronik': 'MURR', 'omron': 'OMR', 'panasonic': 'PAN',
  'pilz': 'PILZ', 'pizzato': 'PIZ', 'qubix': 'QUB', 'rittal': 'RIT', 'sick': 'SICK', 'smc': 'SMC', 'teltonika': 'TEL',
  'turck': 'TURCK', 'weintek': 'WEIN', 'yamaha': 'YAM', 'harting': 'HAR', 'ilme': 'ILME', 'helukabel': 'HELU', 'igus': 'IGUS',
};

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Il codice comincia già con un prefisso di lettere seguito dal punto (ABB., SE., SIE.…) */
export const hasPrefix = (partNr: string) => /^[A-Za-z][A-Za-z0-9&]{0,7}\.(?=\S)/.test(partNr.trim());

/**
 * Prefisso del produttore: quello della tabella, altrimenti il nome stesso se è corto (FF2, ETA) o le
 * prime tre lettere (Mario Rossi → MAR); vuoto se il produttore manca
 */
export function makerPrefix(manufacturer: string | undefined): string {
  const m = norm(manufacturer ?? '');
  if (!m) return '';
  if (MAKER_PREFIX[m]) return MAKER_PREFIX[m];
  const first = m.split(' ')[0];
  if (MAKER_PREFIX[first]) return MAKER_PREFIX[first];
  const letters = m.replace(/[^a-z0-9]/g, '').toUpperCase();
  return /^[A-Z][A-Z0-9]{1,4}$/.test(letters) ? letters : letters.replace(/[^A-Z]/g, '').slice(0, 3);
}

export interface PrefixChange { from: string; to: string; manufacturer: string }

/**
 * Codici da cambiare: gli articoli con il produttore e senza prefisso prendono quello del produttore.
 * Un codice nuovo che esiste già (o che due articoli prenderebbero insieme) non si propone.
 */
export function prefixChanges(parts: Pick<Part, 'partNr' | 'manufacturer'>[]): PrefixChange[] {
  const taken = new Set(parts.map(p => p.partNr.trim().toLowerCase()));
  const out: PrefixChange[] = [];
  for (const p of parts) {
    const nr = p.partNr.trim();
    const pre = makerPrefix(p.manufacturer);
    if (!pre || !nr || hasPrefix(nr)) continue;
    const to = `${pre}.${nr}`;
    if (taken.has(to.toLowerCase())) continue;
    taken.add(to.toLowerCase());
    out.push({ from: p.partNr, to, manufacturer: p.manufacturer ?? '' });
  }
  return out;
}

/**
 * Cambia i codici degli articoli in tutti i riferimenti di un oggetto (progetto, articoli con i loro
 * componenti del set): i campi partNr / …PartNr e i ricambi (spareParts). Restituisce quanti ne ha cambiati.
 */
export function renamePartRefs(o: unknown, map: Map<string, string>): number {
  let n = 0;
  if (Array.isArray(o)) { for (const x of o) n += renamePartRefs(x, map); return n; }
  if (!o || typeof o !== 'object') return 0;
  const r = o as Record<string, unknown>;
  for (const [k, v] of Object.entries(r)) {
    if (typeof v === 'string' && (k === 'partNr' || k.endsWith('PartNr')) && map.has(v)) { r[k] = map.get(v)!; n++; }
    else if (k === 'spareParts' && v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [no, nr] of Object.entries(v)) if (typeof nr === 'string' && map.has(nr)) { (v as Record<string, string>)[no] = map.get(nr)!; n++; }
    } else if (v && typeof v === 'object') n += renamePartRefs(v, map);
  }
  return n;
}
