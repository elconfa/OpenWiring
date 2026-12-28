// Prefisso del produttore nei codici degli articoli («ABB.OT40F4», «SIE.3RV2011-1KA10»), come in OpenECraft: il codice
// resta unico anche con produttori diversi che usano lo stesso numero. Le regole sono le loro
// (crates/openecraft-parts/src/tidy.rs e quality.rs, lette il 28/12/2026): un produttore noto ha il suo codice
// EPLAN, e il codice dell'articolo è quel prefisso, un punto e il numero d'ordine.
import type { Part } from './types';

/** Codici EPLAN dei produttori secondo OpenECraft (tidy.rs, MANUFACTURERS): [codice, nome] */
export const OEC_MAKER_CODES: [string, string][] = [
  ['A-B', 'Allen-Bradley'], ['ABB', 'ABB'], ['AVE', 'AVENTICS'], ['BAL', 'Balluff'], ['BEL', 'Belden'], ['BEN', 'Bender'], ['CDF', 'Cardiff Cable'],
  ['CG', 'Carlo Gavazzi'], ['CHT', 'Chint'], ['DAN', 'Danfoss'], ['DOLD', 'E. Dold & Söhne'], ['EKF', 'EKF Elektrotechnica'], ['FBK', 'Faber Kabel'],
  ['FES', 'Festo'], ['FIN', 'Finder'], ['GCC', 'General Cable'], ['GE', 'General Electric'], ['HELU', 'Helukabel'], ['ISK', 'Iskra'],
  ['JAN', 'Janitza electronics'], ['JFC', 'Jinfeng Cable'], ['KLM', 'Klemsan'], ['LAPP', 'Lapp Kabel'], ['LOV', 'Lovato Electric'],
  ['LSIS', 'LS Industrial Systems'], ['MIT', 'Mitsubishi Electric'], ['MOE', 'Eaton (Moeller)'], ['MOL', 'Molex'], ['NEX', 'Nexans'], ['OEZ', 'OEZ'],
  ['OMR', 'Omron'], ['P+F', 'Pepperl+Fuchs'], ['PILZ', 'Pilz'], ['PXC', 'Phoenix Contact'], ['RIT', 'Rittal'], ['RXT', 'Roxtec'], ['SAN', 'Sassin'],
  ['SBA', 'SBA-TrafoTech'], ['SCHM', 'Schmersal'], ['SCHR', 'Schrack Technik'], ['SE', 'Schneider Electric'], ['SEW', 'SEW-Eurodrive'], ['SICK', 'SICK'],
  ['SIE', 'Siemens'], ['SIG', 'Sigmatek'], ['SIN', 'Sinomags'], ['SKF', 'SKF'], ['SMC', 'SMC Corporation'], ['SNK', 'Schunk'], ['STA', 'R. Stahl'],
  ['TE', 'TE Connectivity'], ['VAC', 'Vacon'], ['VEGA', 'VEGA'], ['VSY', 'Vishay ESTA'], ['WAGO', 'WAGO'], ['WEI', 'Weidmüller'], ['WIE', 'Wieland Electric'],
  ['ZIE', 'Ziehl industrie-elektronik'],
];
/** Altri nomi degli stessi produttori (tidy.rs, ALIASES) */
export const OEC_MAKER_ALIASES: [string, string][] = [
  ['Schneider', 'SE'], ['Weidmueller', 'WEI'], ['Moeller', 'MOE'], ['Eaton', 'MOE'], ['Pepperl Fuchs', 'P+F'], ['Dold', 'DOLD'], ['Stahl', 'STA'],
  ['Lapp', 'LAPP'], ['Iskra MIS', 'ISK'],
];

/** Normalizzazione dei nomi come la loro: solo lettere, cifre e «+», minuscole (Weidmüller = weidmüller) */
const key = (s: string) => [...s.normalize('NFC')].filter(c => /[\p{L}\p{N}+]/u.test(c)).join('').toLowerCase();

/** Codice EPLAN del produttore per OpenECraft (dal codice, dal nome o da un alias); vuoto se non lo conoscono */
export function oecMakerCode(manufacturer: string | undefined): string {
  const k = key(manufacturer ?? '');
  if (!k) return '';
  return OEC_MAKER_CODES.find(([c, n]) => key(c) === k || key(n) === k)?.[0] ?? OEC_MAKER_ALIASES.find(([a]) => key(a) === k)?.[1] ?? '';
}

/** Prefissi degli altri produttori (nome senza accenti, minuscolo → prefisso) */
export const MAKER_PREFIX: Record<string, string> = {
  // Come nei cataloghi di OpenECraft (produttori senza codice nella loro tabella)
  'beckhoff': 'BECK', 'cosmo': 'COSMO', 'dehn': 'DEH', 'gira': 'GIRA', 'hager': 'HAG', 'jinkosolar': 'JINKO', 'jung': 'JUNG',
  'ledvance': 'LDV', 'longi': 'LONGI', 'loxone': 'LOX', 'mdt': 'MDT', 'mennekes': 'MEN', 'merten': 'MER', 'pylontech': 'PYL', 'signify': 'SIG',
  'spelsberg': 'SPE', 'striebel & john': 'SJ', 'theben': 'THEB', 'victron energy': 'VIC',
  // Nomi lunghi o diversi di produttori della loro tabella
  'janitza': 'JAN', 'rockwell automation': 'A-B', 'lovato': 'LOV', 'mitsubishi': 'MIT', 'pepperl fuchs': 'P+F', 'smc': 'SMC',
  'phoenix': 'PXC', 'lapp group': 'LAPP', 'u.i. lapp': 'LAPP',
  // Altri produttori
  'alfamatic': 'ALF', 'banner': 'BAN', 'berica cavi': 'BER', 'bticino': 'BTI', 'cembre': 'CEM', 'eriflex': 'ERI', 'nvent eriflex': 'ERI', 'eta': 'ETA',
  'fandis': 'FAN', 'gefran': 'GEF', 'gewiss': 'GEW', 'ifm': 'IFM', 'ifm electronic': 'IFM', 'kunbus': 'RPI', 'revolution pi': 'RPI', 'legrand': 'LEG',
  'min-tec': 'MINT', 'mini motor': 'MM', 'murrelektronik': 'MURR', 'panasonic': 'PAN', 'pizzato': 'PIZ', 'qubix': 'QUB', 'teltonika': 'TEL',
  'turck': 'TURCK', 'weintek': 'WEIN', 'yamaha': 'YAM', 'harting': 'HAR', 'ilme': 'ILME', 'igus': 'IGUS',
};

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

/** Prefissi conosciuti (anche con «-» e «+», come A-B e P+F) */
const KNOWN = new Set([...OEC_MAKER_CODES.map(([c]) => c), ...Object.values(MAKER_PREFIX)].map(c => c.toUpperCase()));

/** Prefisso del codice (le lettere prima del primo punto), se è un prefisso */
export function prefixOf(partNr: string): string {
  const nr = partNr.trim();
  const known = /^([A-Za-z][A-Za-z0-9&+-]{0,7})\.(?=\S)/.exec(nr);
  if (known && KNOWN.has(known[1].toUpperCase())) return known[1];
  return /^([A-Za-z][A-Za-z0-9&]{0,7})\.(?=\S)/.exec(nr)?.[1] ?? '';
}

/** Il codice comincia già con un prefisso di lettere seguito dal punto (ABB., SE., SIE., P+F.…) */
export const hasPrefix = (partNr: string) => !!prefixOf(partNr);

/**
 * Prefisso del produttore: il codice di OpenECraft, quello della tabella, altrimenti il nome stesso se è corto
 * (FF2, ETA) o le prime tre lettere (Mario Rossi → MAR); vuoto se il produttore manca
 */
export function makerPrefix(manufacturer: string | undefined): string {
  const oec = oecMakerCode(manufacturer);
  if (oec) return oec;
  const m = norm(manufacturer ?? '');
  if (!m) return '';
  if (MAKER_PREFIX[m]) return MAKER_PREFIX[m];
  const first = m.split(' ')[0];
  const fromFirst = oecMakerCode(first) || MAKER_PREFIX[first];
  if (fromFirst) return fromFirst;
  const letters = m.replace(/[^a-z0-9]/g, '').toUpperCase();
  return /^[A-Z][A-Z0-9]{1,4}$/.test(letters) ? letters : letters.replace(/[^A-Z]/g, '').slice(0, 3);
}

export interface PrefixChange {
  from: string; to: string; manufacturer: string;
  /** Perché: manca il prefisso, il prefisso non è quello del produttore, dopo il prefisso non c'è il numero d'ordine */
  why: 'missing' | 'prefix' | 'order';
}

/**
 * Codici da cambiare perché siano come in OpenECraft: prefisso del produttore davanti, il prefisso giusto per i
 * produttori della loro tabella (SCH. → SE.), e per loro il numero d'ordine dopo il prefisso. Un codice nuovo che
 * esiste già (o che due articoli prenderebbero insieme) non si propone.
 */
export function prefixChanges(parts: Pick<Part, 'partNr' | 'manufacturer' | 'orderNr'>[]): PrefixChange[] {
  const taken = new Set(parts.map(p => p.partNr.trim().toLowerCase()));
  const out: PrefixChange[] = [];
  for (const p of parts) {
    const nr = p.partNr.trim();
    const pre = makerPrefix(p.manufacturer);
    if (!pre || !nr) continue;
    const old = prefixOf(nr);
    const rest = old ? nr.slice(old.length + 1) : nr;
    const order = (p.orderNr ?? '').replace(/\s+/g, '');
    const oec = !!oecMakerCode(p.manufacturer);
    let to = nr, why: PrefixChange['why'] = 'missing';
    if (!old) to = `${pre}.${oec && order ? order : nr}`;
    else if (oec && old.toUpperCase() !== pre.toUpperCase()) { to = `${pre}.${order || rest}`; why = 'prefix'; }
    else if (oec && order && rest !== order) { to = `${pre}.${order}`; why = 'order'; }
    if (to === nr || taken.has(to.toLowerCase())) continue;
    taken.add(to.toLowerCase());
    out.push({ from: p.partNr, to, manufacturer: p.manufacturer ?? '', why });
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
    // Accessori, articoli a cui si adatta e ponticello nei dati tecnici («Jumper: <codice>»)
    else if ((k === 'accessories' || k === 'fits' || k === 'requiredAccessories') && Array.isArray(v) && v.every(x => typeof x === 'string')) {
      r[k] = v.map(x => { if (map.has(x)) { n++; return map.get(x)!; } return x; });
    } else if (k === 'techData' && typeof v === 'string' && /^Jumper:/m.test(v)) {
      r[k] = v.replace(/^(Jumper:\s*)(\S+)/gm, (m0, a: string, nr: string) => { if (!map.has(nr)) return m0; n++; return a + map.get(nr)!; });
    }
    else if (k === 'spareParts' && v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [no, nr] of Object.entries(v)) if (typeof nr === 'string' && map.has(nr)) { (v as Record<string, string>)[no] = map.get(nr)!; n++; }
    } else if (v && typeof v === 'object') n += renamePartRefs(v, map);
  }
  return n;
}
