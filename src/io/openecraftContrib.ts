// Invio di articoli ai cataloghi di OpenECraft (github.com/nilres/OpenECraft, crates/openecraft-parts/catalogs)
// con le regole che il loro controllo e il responsabile chiedono (revisioni delle PR #1802, #1817-#1819, dicembre 2026):
// - codice = <prefisso del catalogo>.<numero d'ordine>, senza spazi dopo il prefisso; tipo non vuoto;
// - costruttore = quello del catalogo; gruppo e sottogruppo dal loro elenco (PRODUCT_GROUPS in src/part.rs);
// - lettera di sigla, salvo il gruppo Mounting; funzioni dei tipi di FnKind con i punti (il morsetto senza);
//   niente funzioni per accessori, ponticelli (Jumper) e staffe terminali (End bracket);
// - unità in tensione, corrente e potenza; sezioni scritte «2.5 mm²»; scheda tecnica http(s); licenza in ogni articolo;
// - accessori che esistono nel catalogo (o generici, GEN.); l'articolo che fa da accessorio è marcato «accessory» con
//   il lato di montaggio; il morsetto nomina il suo ponticello con la riga «Jumper: <codice>» nei dati tecnici;
// - versione del catalogo alzata e frammento di changelog in changelog.d/<ramo>.md.
// L'elenco dei gruppi e dei tipi di funzione si legge ogni volta dal loro part.rs: se lo cambiano, l'app li segue.
// Qui c'è solo la logica (senza rete): proposte, controllo e file; la rete è in openecraftGithub.ts.
import type { FunctionTemplate, Part } from '../model/types';
import { isWebDoc, docKind } from '../model/partDocs';
import { oecItemId, oecFunctionKind } from './openecraftExport';
import { functionsOf } from './openecraftParts';
import { oecFieldsOf, oecItemFromPart, oecFunctionsOf, orderItem, LEGACY_ATTRS } from './oecItem';
import { oecMakerCode, makerPrefix } from '../model/partPrefix';
import { functionKind } from '../model/articlePins';
import { tn, tx, uiLang } from '../i18n/ui';

export const OEC_REPO = 'nilres/OpenECraft';
export const OEC_BRANCH = 'master';
export const OEC_CATALOGS = 'crates/openecraft-parts/catalogs';
export const OEC_PART_RS = 'crates/openecraft-parts/src/part.rs';

/** Regole lette dal loro codice */
export interface OecRules { groups: Record<string, string[]>; kinds: Set<string> }

/** Gruppi, sottogruppi e tipi di funzione da part.rs */
export function parseOecRules(partRs: string): OecRules {
  const groups: Record<string, string[]> = {};
  const a = partRs.indexOf('PRODUCT_GROUPS'), b = partRs.indexOf('pub enum FnKind');
  if (a >= 0 && b > a) {
    for (const m of partRs.slice(a, b).matchAll(/\(\s*"([^"]+)",\s*&\[([^\]]*)\]/g)) groups[m[1]] = [...m[2].matchAll(/"([^"]+)"/g)].map(x => x[1]);
  }
  const c = partRs.indexOf('impl FnKind', b);
  const kinds = new Set(b >= 0 ? [...partRs.slice(b, c > b ? c : undefined).matchAll(/^\s{4}([A-Z][A-Za-z0-9]+),/gm)].map(m => m[1]) : []);
  return { groups, kinds };
}

/** Catalogo di destinazione (una cartella di OpenECraft) */
export interface OecTarget {
  id: string;
  manufacturer: string;
  /** Prefisso dei codici del catalogo (SE, WEI, ABB…): quello più usato dai suoi articoli */
  prefix: string;
  /** Testo di catalog.json com'è nel loro repository */
  catalogJson: string;
  /** Codici già presenti nel catalogo, minuscoli */
  numbers: Set<string>;
}

/** Prefisso più usato fra i file parts/<PREFISSO>/… */
export function catalogPrefix(paths: string[]): string {
  const n = new Map<string, number>();
  for (const p of paths) { const m = /(?:^|\/)parts\/([^/]+)\/[^/]+\.json$/.exec(p); if (m) n.set(m[1], (n.get(m[1]) ?? 0) + 1); }
  return [...n].sort((x, y) => y[1] - x[1])[0]?.[0] ?? '';
}

/** Codici degli articoli dai percorsi dei file (parts/SE/A9F75206.json → se.a9f75206) */
export function catalogNumbers(paths: string[]): Set<string> {
  const out = new Set<string>();
  for (const p of paths) { const m = /(?:^|\/)parts\/([^/]+)\/([^/]+)\.json$/.exec(p); if (m) out.add(`${m[1]}.${m[2]}`.toLowerCase()); }
  return out;
}

/** Funzione di OpenECraft; i campi in più (channel, signal_type…) passano come sono */
export interface OecFn { kind: string; pins: string; description: string; [extra: string]: string }
export type OecMount = '' | 'Left' | 'Right' | 'Front';

/** Articolo come lo si invierà: i campi si propongono e si correggono nella revisione */
export interface OecDraft {
  /** Codice nella libreria locale */
  partNr: string;
  include: boolean;
  number: string; type_number: string; order_number: string; manufacturer: string;
  description: string; group: string; subgroup: string; identifier: string;
  voltage: string; current: string; power: string; tech_data: string; datasheet: string;
  width: number; height: number; depth: number; weight: number; pack_quantity: number; power_loss: number;
  mounting: string; functions: OecFn[]; accessories: string[]; accessory: boolean; accessory_mount: OecMount;
  licence: string;
  /** L'articolo intero nel formato di OpenECraft (descrizioni in altre lingue, fits, dati di montaggio…): i campi della revisione lo sovrascrivono */
  base?: Record<string, unknown>;
}

// --- Proposte ---

/** Gruppo e sottogruppo dalle parole del gruppo, della descrizione e del tipo (italiano o inglese) */
const SUBGROUP_WORDS: [RegExp, string, string][] = [
  [/contatto ausiliario.*(interruttor|magnetot|iC\d|Acti9)|auxiliary switch|\biOF\b|\biSD\b/i, 'Safety devices', 'Auxiliary switch'],
  [/salvamotor|motor protection|\b(3RV|GV2|GV3|MS1\d\d|PKZ)/i, 'Safety devices', 'Motor protection switch'],
  [/magnetotermico.?differenziale|rcbo|\biCV40|\bDS20\d/i, 'Safety devices', 'Residual current device'],
  [/differenzial|residual current|\brcc?b|\bRCD\b|\bResi9\b|\biID\b|\bF20\d/i, 'Safety devices', 'Residual current device'],
  [/magnetotermic|interruttore automatico|circuit breaker|\bmcb\b|\biC60|\bS20\d/i, 'Safety devices', 'Circuit breaker'],
  [/relè termic|rele termic|overload/i, 'Safety devices', 'Overload relay'],
  [/sezionator|interruttore di manovra|main switch|switch.?disconnector|\bOT\d+F/i, 'Safety devices', 'Main switch'],
  [/scaricator|surge|spd\b/i, 'Safety devices', 'Surge protection'],
  [/portafusibil|morsetto.*fusibil|fuse terminal/i, 'Terminals', 'Fuse terminal'],
  [/fusibil|\bfuse\b/i, 'Safety devices', 'Fuse'],
  [/blocco.*contatt|contatt[oi] ausiliar|auxiliary contact|\bLA1K|\bLADN/i, 'Relays, contactors', 'Auxiliary contact block'],
  [/teleruttor|contattor|contactor/i, 'Relays, contactors', 'Power contactor'],
  [/relè.*sicurezza|safety relay/i, 'Relays, contactors', 'Safety relay'],
  [/temporizzat|timer/i, 'Relays, contactors', 'Timer relay'],
  [/\brel[eè]\b|relay/i, 'Relays, contactors', 'Relay'],
  [/ponticell|cross.?connector|jumper|\bZQV\b|\bFBS\b/i, 'Terminals', 'Jumper'],
  [/piastra terminale|piastrina|end plate|\bAEP\b|\bD-ST\b/i, 'Terminals', 'Accessories'],
  [/staffa|end bracket|\bWEW\b|\bE\/UK\b/i, 'Terminals', 'End bracket'],
  [/morsetto.*(terra|pe\b)|pe terminal|\b[A-Z0-9 .]+ PE$/i, 'Terminals', 'PE terminal'],
  [/morsetto.*neutro|n terminal/i, 'Terminals', 'N terminal'],
  [/sezionabil|disconnect terminal/i, 'Terminals', 'Disconnect terminal'],
  [/morsett|terminal block|feed.?through/i, 'Terminals', 'Feed-through terminal'],
  [/ingressi.*uscite|\bDIQ\b|\bDI\s*\d+.*DQ|input\/output|\bSM 1223/i, 'PLC', 'Digital input/output module'],
  [/ingress[oi] analog|analog input|\bAI\s*\d/i, 'PLC', 'Analog input module'],
  [/uscit[ae] analog|analog output|\bAQ\s*\d|\bAO\s*\d/i, 'PLC', 'Analog output module'],
  [/ingress[oi] digital|digital input|\bF?-?DI\s*\d/i, 'PLC', 'Digital input module'],
  [/uscit[ae] digital|digital output|\bF?-?DQ\s*\d|\bDO\s*\d/i, 'PLC', 'Digital output module'],
  [/\bcpu\b/i, 'PLC', 'CPU'],
  [/accoppiator|bus coupler|interface module|\bIM 15\d/i, 'PLC', 'Bus coupler'],
  [/alimentator|power supply/i, 'Power supplies, transformers', 'Power supply'],
  [/trasformator.*comando|control transformer/i, 'Power supplies, transformers', 'Control transformer'],
  [/trasformatore di corrente|current transformer/i, 'Measuring instruments', 'Current transformer'],
  [/presa|socket/i, 'Installation devices', 'Socket outlet'],
  [/pulsante.*emergenza|emergency stop|fungo/i, 'Sensors, switches, pushbuttons', 'Emergency stop'],
  [/pulsant|pushbutton/i, 'Sensors, switches, pushbuttons', 'Pushbutton'],
  [/selettor|selector/i, 'Sensors, switches, pushbuttons', 'Selector switch'],
  [/finecors|position switch|limit switch/i, 'Sensors, switches, pushbuttons', 'Position switch'],
  [/sensore|proximity|induttiv|capacitiv/i, 'Sensors, switches, pushbuttons', 'Proximity sensor'],
  [/spia|indicator|lampad/i, 'Signal devices', 'Indicator lamp'],
  [/inverter|frequency converter|convertitore di frequenza/i, 'Drives', 'Frequency converter'],
  [/avviatore statico|soft.?starter/i, 'Drives', 'Soft starter'],
  [/motore|motor\b/i, 'Motors', 'Three-phase motor'],
  [/elettrovalvol|solenoid valve/i, 'Valves', 'Solenoid valve'],
  [/cavo.*(alimentazione|potenza)|power cable/i, 'Cables', 'Power cable'],
  [/\bcavo\b|\bcable\b/i, 'Cables', 'Control cable'],
  [/connettore|connector|\bM12\b/i, 'Connectors', 'Plug connector'],
  [/guida din|mounting rail/i, 'Mounting', 'Mounting rail'],
  [/canal|cable duct/i, 'Mounting', 'Cable duct'],
  [/manopola|maniglia|handle|prolunga|albero|shaft|accessor/i, 'Safety devices', 'Accessories'],
];

/** Lettere di sigla proposte (IEC 81346-2), per sottogruppo; prese XD e contattori K come negli articoli accettati in OpenECraft */
const LETTER: Record<string, string> = {
  'Power contactor': 'K', 'Auxiliary contact block': 'K', Relay: 'K', 'Timer relay': 'K', 'Safety relay': 'K',
  'Motor protection switch': 'Q', 'Circuit breaker': 'Q', 'Residual current device': 'F', Fuse: 'F', 'Overload relay': 'F',
  'Auxiliary switch': 'Q', 'Main switch': 'Q', 'Surge protection': 'F', 'Power supply': 'G', 'Control transformer': 'T',
  'Current transformer': 'T', 'Socket outlet': 'XD', Pushbutton: 'S', 'Emergency stop': 'S', 'Selector switch': 'S',
  'Position switch': 'B', 'Proximity sensor': 'B', 'Indicator lamp': 'P', 'Frequency converter': 'T', 'Soft starter': 'T',
  'Three-phase motor': 'M', 'Solenoid valve': 'M', 'Plug connector': 'X', 'Digital input module': 'K', 'Digital output module': 'K',
  'Digital input/output module': 'K', 'Analog input module': 'K', 'Analog output module': 'K', CPU: 'K', 'Bus coupler': 'K',
};

/** Sottogruppi senza funzioni (lo vuole il loro test) */
export const NO_FUNCTIONS = new Set(['Accessories', 'End bracket', 'Jumper']);
/** Sottogruppi che fanno da accessorio di un altro articolo, con il lato di montaggio */
const ACCESSORY_MOUNT: Record<string, OecMount> = { 'Auxiliary switch': 'Left', 'Auxiliary contact block': 'Front' };

const TERMINAL_SUBGROUPS = /terminal$/i;

/** Poli di potenza (una funzione per polo nell'app, una sola in OpenECraft con prima gli ingressi poi le uscite) */
const POLE_KIND: [RegExp, (n: number) => string][] = [
  [/differenzial|residual/i, () => 'ResidualCurrent'],
  [/salvamotore|motor protection/i, () => 'MotorProtection'],
  [/termic|overload/i, () => 'Overload'],
  // Il sezionatore a 4 poli si scrive Disconnector3 con 8 punti (FnKind::for_points)
  [/sezionator|disconnect/i, () => 'Disconnector3'],
  [/fusibil|fuse/i, n => (n >= 3 ? 'Fuse3' : 'Fuse')],
  [/interruttore|breaker|magnetotermic/i, n => (n >= 4 ? 'Breaker4' : n === 3 ? 'Breaker3' : n === 2 ? 'Breaker2' : 'Breaker1')],
];

/** Poli dal testo: «2P», «4 poli», «3P+N», «1P+N» → [poli, neutro] */
export function polesOf(text: string): [number, boolean] | undefined {
  const m = /\b(\d)\s*(?:P|poli|pole[s]?)\b(\s*\+\s*N)?/i.exec(text);
  return m ? [Number(m[1]), !!m[2]] : undefined;
}

/**
 * Funzioni proposte quando l'articolo non ha il modello funzione: marcature di serie dei morsetti per il
 * sottogruppo e i poli (EN 60947 / EN 50005), come negli articoli accettati in OpenECraft. Sono proposte:
 * vanno confrontate con la scheda tecnica.
 */
export function defaultFunctions(subgroup: string, text: string): OecFn[] {
  const f = (kind: string, pins: string): OecFn => ({ kind, pins, description: '' });
  const pp = polesOf(text);
  const n = pp?.[0] ?? 0, neutral = pp?.[1] ?? false;
  const main = (k: number) => [...Array(k)].map((_, i) => String(2 * i + 1)).concat([...Array(k)].map((_, i) => String(2 * i + 2))).join(' ');
  switch (subgroup) {
    case 'Circuit breaker': return n ? [f(n >= 4 ? 'Breaker4' : n === 3 ? 'Breaker3' : n === 2 ? 'Breaker2' : 'Breaker1', main(Math.min(n, 4)))] : [];
    case 'Residual current device': {
      if (!n) return [];
      const k = neutral ? n : Math.max(1, n - 1);
      const ins = [...Array(k)].map((_, i) => String(2 * i + 1)), outs = [...Array(k)].map((_, i) => String(2 * i + 2));
      return [f('ResidualCurrent', [...ins, 'N', ...outs, "N'"].join(' '))];
    }
    case 'Main switch': return n ? [f('Disconnector3', main(Math.min(n, 4)))] : [];
    case 'Motor protection switch': return [f('MotorProtection', main(3))];
    case 'Power contactor': return [f('Coil', 'A1 A2'), f(n >= 4 ? 'MainContacts4' : 'MainContacts3', main(n >= 4 ? 4 : 3))];
    case 'Auxiliary switch': return [f('Changeover', '11 12 14')];
    case 'Auxiliary contact block': {
      const no = Number(/(\d)\s*(?:NO|NA)\b/i.exec(text)?.[1] ?? 0), nc = Number(/(\d)\s*(?:NC)\b/i.exec(text)?.[1] ?? 0);
      return [...[...Array(no)].map((_, i) => f('No', `${5 + i}3 ${5 + i}4`)), ...[...Array(nc)].map((_, i) => f('Nc', `${6 + i}1 ${6 + i}2`))];
    }
    case 'Socket outlet': return [f('SocketOutlet', /3P\s*\+\s*N|L1.*L3|380|400\s*V/i.test(text) ? 'L1 L2 L3 N PE' : 'L N PE')];
    case 'Indicator lamp': return [f('Signal', 'X1 X2')];
    case 'Relay': case 'Timer relay': return [f('Coil', 'A1 A2')];
    default: return [];
  }
}

/**
 * Funzioni dell'articolo nel formato di OpenECraft: quelle con il tipo di OpenECraft come sono, le altre dedotte
 * (i poli uguali uno dopo l'altro diventano una funzione sola)
 */
export function oecFunctions(templates: FunctionTemplate[], subgroup: string): OecFn[] {
  if (templates.some(t => t.kind)) return oecFunctionsOf(templates, run => guessFunctions(run, subgroup)) as OecFn[];
  return guessFunctions(templates, subgroup);
}

function guessFunctions(templates: FunctionTemplate[], subgroup: string): OecFn[] {
  if (NO_FUNCTIONS.has(subgroup)) return [];
  if (TERMINAL_SUBGROUPS.test(subgroup)) return [{ kind: 'Terminal', pins: '', description: '' }];
  const out: OecFn[] = [];
  const ts = templates.filter(t => t.connections.some(Boolean));
  for (let i = 0; i < ts.length;) {
    const t = ts[i];
    const power = functionKind(t) === 'power' && t.connections.length === 2;
    if (power) {
      const run: FunctionTemplate[] = [];
      while (i < ts.length && functionKind(ts[i]) === 'power' && ts[i].connections.length === 2 && ts[i].description === t.description) run.push(ts[i++]);
      const d = `${subgroup} ${t.description}`;
      const pins = [...run.map(r => r.connections[0]), ...run.map(r => r.connections[1])].join(' ');
      const pk = POLE_KIND.find(([re]) => re.test(d));
      const contactor = /contattor|contactor|potenza|main contact/i.test(d) && !pk;
      const kind = pk ? pk[1](run.length) : contactor || subgroup === 'Power contactor'
        ? (run.length >= 4 ? 'MainContacts4' : run.length === 3 ? 'MainContacts3' : 'MainContact')
        : oecFunctionKind({ ...t, connections: run.flatMap(r => r.connections) });
      out.push({ kind, pins, description: '' });
      continue;
    }
    // Differenziale con neutro: «1 2» + «N N'» nell'app diventano «1 N 2 N'»
    out.push({ kind: oecFunctionKind(t), pins: t.connections.filter(Boolean).join(' '), description: '' });
    i++;
  }
  // Polo e neutro del differenziale in una funzione sola
  if (subgroup === 'Residual current device' && out.length > 1 && out.every(f => /^(ResidualCurrent|Breaker\d|Generic)$/.test(f.kind))) {
    const pins = out.map(f => f.pins.split(' '));
    const half = (p: string[]) => [p.slice(0, p.length / 2), p.slice(p.length / 2)];
    const ins = pins.flatMap(p => half(p)[0]), outs = pins.flatMap(p => half(p)[1]);
    return [{ kind: 'ResidualCurrent', pins: [...ins, ...outs].join(' '), description: '' }];
  }
  return out;
}

const clean = (s: string | undefined) => (s ?? '').trim();
const num = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
/** Parole italiane frequenti: la descrizione va scritta in inglese */
const ITALIAN = /\b(interruttore|magnetotermico|differenziale|contatto|contattore|teleruttore|morsetto|morsetti|bobina|poli|polo|ingress[oi]|uscit[ae]|con|per|della?|delle|degli|alimentatore|presa|pulsante|sezionatore|ponticello|guida|piastra|staffa|grigio|nero|rosso|blu|giallo|verde)\b/i;
export const looksItalian = (s: string) => ITALIAN.test(s);

/** Sezioni nel formato voluto («2.5 mm²»): «2,5mm2», «2.5 mmq», «4.0 mm²» */
export function fixCrossSections(s: string): string {
  return s.replace(/(\d+)(?:[.,](\d+))?\s*(?:mm2|mmq|mm²|sqmm)(?![A-Za-z0-9])/gi, (_m, a: string, b?: string) => `${a}${b && !/^0+$/.test(b) ? `.${b}` : ''} mm²`);
}

/** Descrizione inglese proposta: la propria se è già in inglese, altrimenti sottogruppo + tipo + dati elettrici */
export function proposeDescription(p: Part, subgroup: string): string {
  const own = oecFieldsOf(p).english || clean(p.descr1);
  if (own && !looksItalian(own)) return fixCrossSections(own);
  const poles = /(\d)\s*P(?:\+N)?\b/i.exec(`${p.descr1 ?? ''} ${p.typeNr ?? ''}`)?.[0];
  const bits = [poles, clean(p.current), clean(p.voltage)].filter((x): x is string => !!x && !clean(p.typeNr).includes(x));
  const head = [subgroup || 'Part', clean(p.typeNr)].filter(Boolean).join(' ');
  return [head, ...bits].join(', ');
}

/** Stringa del contesto di invio (per la licenza) */
export function licenceText(login: string, manufacturer: string, datasheet: string): string {
  let host = '';
  try { host = datasheet ? new URL(datasheet).hostname.replace(/^www\./, '') : ''; } catch { /* indirizzo non valido */ }
  return `Apache-2.0; compiled by ${login || 'an OpenWiring user'} (OpenWiring) from the public technical data of ${manufacturer}${host ? ` (${host})` : ''}`;
}

/** Numero d'ordine dell'articolo: il proprio, altrimenti il codice senza il prefisso */
const orderOf = (p: Part) => clean(p.orderNr) || clean(p.partNr).replace(/^[A-Za-z][A-Za-z0-9&]{0,7}\./, '') || clean(p.typeNr);

/**
 * Bozze proposte per gli articoli scelti. Gli accessori nominati (attributo «Accessori», codici locali) prendono
 * il codice del catalogo; un articolo nominato come accessorio di un altro diventa «accessory».
 */
export function proposeDrafts(parts: Part[], rules: OecRules, target: OecTarget, login: string): OecDraft[] {
  const numberOf = new Map<string, string>();
  for (const p of parts) numberOf.set(p.partNr, `${target.prefix}.${orderOf(p).replace(/\s+/g, '')}`);
  const mapNr = (nr: string) => numberOf.get(nr) ?? nr.replace(/^[A-Za-z][A-Za-z0-9&]{0,7}\./, m => (target.numbers.has(`${target.prefix}.${nr.slice(m.length)}`.toLowerCase()) ? `${target.prefix}.` : m));
  const accessoryOf = new Set(parts.flatMap(p => oecFieldsOf(p).accessories.map(mapNr)));
  return parts.map(p => {
    const own = oecFieldsOf(p);
    const text = [p.productGroup, p.subGroup, p.descr1, p.descr2, p.typeNr].filter(Boolean).join(' | ');
    let group = own.group, subgroup = clean(p.subGroup);
    if (!(rules.groups[group] ?? []).includes(subgroup)) {
      const own = Object.entries(rules.groups).find(([, subs]) => subs.includes(subgroup));
      const hit = own ? [own[0], subgroup] : SUBGROUP_WORDS.map(([re, g, s]) => (re.test(text) ? [g, s] : null)).find(Boolean);
      if (p.terminal && !hit) [group, subgroup] = ['Terminals', 'Feed-through terminal'];
      else if (hit) [group, subgroup] = hit as [string, string];
      else [group, subgroup] = [rules.groups[group] ? group : '', ''];
    }
    const web = (p.docs ?? []).filter(d => isWebDoc(d.path));
    const datasheet = (web.find(d => docKind(d) === 'datasheet') ?? web[0])?.path ?? '';
    const number = numberOf.get(p.partNr)!;
    const accessories = own.accessories.map(mapNr);
    const isAcc = accessoryOf.has(number) || own.accessory || !!ACCESSORY_MOUNT[subgroup];
    const mount = (own.accessoryMount as OecMount) || ACCESSORY_MOUNT[subgroup] || (isAcc ? 'Front' : '');
    const tech = fixCrossSections(own.techData || (p.techData === undefined && !looksItalian(own.note) ? own.note : ''));
    const jumper = own.jumper;
    const base = oecItemFromPart(p, { lang: uiLang() });
    base.fits = ((base.fits as string[] | undefined) ?? []).map(mapNr);
    return {
      partNr: p.partNr, include: !target.numbers.has(number.toLowerCase()),
      number, type_number: clean(p.typeNr) || orderOf(p), order_number: orderOf(p).replace(/\s+/g, ''), manufacturer: target.manufacturer,
      description: proposeDescription(p, subgroup), group, subgroup,
      identifier: own.identifier || (group === 'Mounting' ? '' : LETTER[subgroup] ?? (group === 'Terminals' ? 'X' : '')),
      voltage: clean(p.voltage), current: clean(p.current), power: clean(p.power),
      tech_data: jumper && !/^Jumper:/m.test(tech) ? [tech, `Jumper: ${mapNr(jumper)}`].filter(Boolean).join('\n') : tech,
      datasheet,
      width: num(p.width), height: num(p.height), depth: num(p.depth), weight: num(p.weight),
      pack_quantity: p.packQty && p.packQty > 0 ? Math.round(p.packQty) : 1, power_loss: num(p.powerLoss),
      mounting: own.mounting || (group === 'Mounting' ? '' : 'Mounting rail 35 mm'),
      functions: (() => { const f = oecFunctions(p.functionTemplates, subgroup); return f.length || NO_FUNCTIONS.has(subgroup) ? f : defaultFunctions(subgroup, text); })(),
      accessories, accessory: isAcc, accessory_mount: isAcc ? mount : '',
      licence: clean(p.license) && /apache|compiled by/i.test(p.license!) ? clean(p.license) : licenceText(login, target.manufacturer, datasheet),
      base,
    };
  });
}

// --- Controllo ---

// Le unità ammesse da OpenECraft (VOLTAGE, CURRENT, POWER in crates/openecraft-parts/src/quality.rs): anche la corrente
// per carichi induttivi (10 AX), la potenza di picco del fotovoltaico (405 Wp) e l'energia di un accumulo (4.8 kWh)
const VOLT = ['V', 'mV', 'kV', 'VAC', 'VDC', 'Vac', 'Vdc'];
const CUR = ['A', 'mA', 'µA', 'kA', 'AAC', 'ADC', 'AX'];
const POW = ['W', 'mW', 'kW', 'MW', 'VA', 'kVA', 'MVA', 'var', 'kvar', 'Mvar', 'hp', 'HP', 'PS', 'Wp', 'kWp', 'Wh', 'kWh', 'MWh'];
/** Come il loro names_unit: una delle parole (lettere, anche µ) è un'unità ammessa; senza cifre non si controlla */
const hasUnit = (v: string, units: string[]) => !/\d/.test(v) || v.split(/[^\p{L}]+/u).some(w => units.includes(w));

export interface OecProblem { partNr: string; field: string; text: string; error: boolean }

/** Problemi delle bozze incluse: gli errori bloccano l'invio, gli avvisi no */
export function checkDrafts(drafts: OecDraft[], rules: OecRules, target: OecTarget, local?: { known: Set<string> }): OecProblem[] {
  const out: OecProblem[] = [];
  const sent = drafts.filter(d => d.include);
  const known = new Set([...target.numbers, ...sent.map(d => d.number.toLowerCase()), ...(local?.known ?? [])]);
  const where = local ? tn('non c\'è nella libreria') : tn('non c\'è nel catalogo né fra gli articoli inviati');
  const seen = new Set<string>();
  for (const d of sent) {
    const e = (field: string, text: string, error = true) => out.push({ partNr: d.partNr, field, text, error });
    const [pre, ...restParts] = d.number.split('.');
    const rest = restParts.join('.');
    if (pre !== target.prefix) e('number', tx('il codice deve cominciare con «{0}.», il prefisso del catalogo', target.prefix));
    if (!rest || /\s/.test(rest)) e('number', tn('dopo il prefisso il codice non può avere spazi'));
    if (rest !== d.order_number) e('order_number', tn('il numero d\'ordine deve essere il codice senza il prefisso'));
    if (!d.type_number.trim()) e('type_number', tn('manca il tipo'));
    if (target.numbers.has(d.number.toLowerCase())) e('number', tn('c\'è già in OpenECraft'));
    if (seen.has(d.number.toLowerCase())) e('number', tn('codice doppio fra gli articoli da inviare'));
    seen.add(d.number.toLowerCase());
    if (d.manufacturer !== target.manufacturer) e('manufacturer', tx('il costruttore deve essere «{0}»', target.manufacturer));
    // L'elenco dei gruppi di OpenECraft è un suggerimento («free text is allowed as well», part.rs): fuori elenco è un avviso
    if (!rules.groups[d.group]) e('group', tn('il gruppo non è nell\'elenco suggerito da OpenECraft (va bene anche un testo libero)'), false);
    else if (!rules.groups[d.group].includes(d.subgroup)) e('subgroup', tn('il sottogruppo non è nell\'elenco suggerito da OpenECraft (va bene anche un testo libero)'), false);
    const mounting = d.group === 'Mounting';
    if (!d.description.trim()) e('description', tn('manca la descrizione'));
    else if (looksItalian(d.description)) e('description', tn('la descrizione sembra in italiano: OpenECraft la vuole in inglese'), false);
    if (!mounting && !d.identifier.trim()) e('identifier', tn('manca la lettera di sigla'));
    const noFns = mounting || NO_FUNCTIONS.has(d.subgroup);
    if (!noFns && !d.functions.length) e('functions', tn('mancano le funzioni (punti di connessione)'));
    if (NO_FUNCTIONS.has(d.subgroup) && d.functions.length) e('functions', tn('accessori, ponticelli e staffe terminali vanno senza funzioni'));
    for (const f of d.functions) {
      if (rules.kinds.size && !rules.kinds.has(f.kind)) e('functions', tx('tipo di funzione «{0}» sconosciuto a OpenECraft', f.kind));
      if (f.kind !== 'Terminal' && !f.pins.trim()) e('functions', tx('la funzione «{0}» non ha i punti di connessione', f.kind));
    }
    for (const [v, u, f] of [[d.voltage, VOLT, 'voltage'], [d.current, CUR, 'current'], [d.power, POW, 'power']] as const)
      if (!hasUnit(v, u)) e(f, tx('«{0}» senza unità ({1})', v, u.join(', ')));
    const texts = `${d.description} ${d.tech_data}`;
    if (/ mm2\b|\d\.0 mm²/.test(texts)) e('tech_data', tn('sezioni da scrivere come «2.5 mm²»'));
    // Come OpenECraft: la scheda tecnica non è obbligatoria, ma se c'è dev'essere un indirizzo web
    if (!d.datasheet.trim()) e('datasheet', tn('manca il link della scheda tecnica pubblica del costruttore (la fonte dei dati)'), false);
    else if (!/^https?:\/\//i.test(d.datasheet.trim())) e('datasheet', tn('la scheda tecnica dev\'essere un indirizzo web (http, https)'));
    if (!(d.weight >= 0 && d.weight <= 20000)) e('weight', tn('peso fuori misura (in kg)'));
    if (!d.width || !d.height || !d.depth) e('width', tn('senza le tre misure OpenECraft non disegna il modello 3D'), false);
    if (!d.licence.trim() && !local) e('licence', tn('manca la licenza'));
    for (const a of d.accessories) if (!known.has(a.toLowerCase()) && !a.startsWith('GEN.')) e('accessories', tx('l\'accessorio «{0}» {1}', a, tx(where)), !local);
    for (const m of d.tech_data.matchAll(/^Jumper:\s*(\S+)/gm)) if (!known.has(m[1].toLowerCase()) && !m[1].startsWith('GEN.')) e('tech_data', tx('il ponticello «{0}» {1}', m[1], tx(where)), !local);
  }
  return out;
}

// --- File ---

/** «item» di OpenECraft, con i campi nell'ordine dei loro file */
export function draftItem(d: OecDraft): Record<string, unknown> {
  const md = { ...((d.base?.mounting_data as Record<string, unknown> | undefined) ?? {}) };
  if (d.power_loss) md.power_loss = d.power_loss; else delete md.power_loss;
  return orderItem({
    ...(d.base ?? {}),
    number: d.number, type_number: d.type_number.trim(), order_number: d.order_number, manufacturer: d.manufacturer, supplier: '',
    description: d.description.trim(), note: '', top_group: 'Electrical', group: d.group, subgroup: d.subgroup, identifier: d.identifier.trim(),
    price: 0, currency: 'EUR', price_unit: 1, pack_quantity: d.pack_quantity, quantity_unit: 'pcs',
    voltage: d.voltage.trim(), current: d.current.trim(), power: d.power.trim(), tech_data: d.tech_data.trim(), certificates: '', datasheet: d.datasheet.trim(),
    width: d.width, height: d.height, depth: d.depth, weight: d.weight, mounting: d.mounting.trim(),
    mounting_data: md,
    functions: d.functions.map(f => ({ ...f, pins: f.pins.trim() })),
    accessories: d.accessories,
    accessory: d.accessory, accessory_mount: d.accessory ? d.accessory_mount : '',
    licence: d.licence.trim(),
  });
}

/** Percorso del file di un articolo nel loro repository */
export function draftPath(target: OecTarget, number: string): string {
  const [pre, ...rest] = number.split('.');
  return `${OEC_CATALOGS}/${target.id}/parts/${pre}/${rest.join('.').replace(/\//g, '_')}.json`;
}

/** Versione del catalogo alzata: 2026.3 → 2026.4; di un altro anno o in un altro formato → <anno>.1 */
export function nextVersion(v: string, year = new Date().getFullYear()): string {
  const m = /^(\d{4})\.(\d+)$/.exec(v.trim());
  return m && Number(m[1]) === year ? `${year}.${Number(m[2]) + 1}` : `${year}.1`;
}

/** catalog.json con la versione alzata, cambiando solo quel valore (le differenze restano una riga) */
export function bumpedCatalog(json: string): { text: string; from: string; to: string } {
  const m = /("version"\s*:\s*")([^"]*)(")/.exec(json);
  if (!m) throw new Error(tn('catalog.json senza versione'));
  const to = nextVersion(m[2]);
  return { text: json.slice(0, m.index) + m[1] + to + m[3] + json.slice(m.index + m[0].length), from: m[2], to };
}

/** Nome del ramo, che è anche il nome del frammento di changelog */
export const branchName = (target: OecTarget, date = new Date()) =>
  `${target.id.replace(/_/g, '-')}-openwiring-parts-${date.toISOString().slice(0, 10).replace(/-/g, '')}`;

const listText = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** Titolo, messaggio del commit e testo della pull request (in inglese, come il loro repository) */
export function prText(drafts: OecDraft[], target: OecTarget, login: string, branch: string): { title: string; message: string; body: string } {
  const sent = drafts.filter(d => d.include);
  const types = [...new Set(sent.map(d => d.type_number))];
  const title = `${target.manufacturer}: ${sent.length} ${sent.length === 1 ? 'part' : 'parts'} from OpenWiring (${listText(types.slice(0, 4))}${types.length > 4 ? ', …' : ''})`;
  const message = `${title}\n\nCompiled from the public technical data of ${target.manufacturer} and sent with OpenWiring.`;
  const rows = sent.map(d => `| ${d.number} | ${d.type_number} | ${d.group} / ${d.subgroup} | ${d.datasheet ? `[page](${d.datasheet})` : ''} |`);
  const body = [
    `${sent.length} new ${sent.length === 1 ? 'part' : 'parts'} for \`catalogs/${target.id}\`, sent with OpenWiring by @${login}.`,
    '', '| Part | Type | Group / subgroup | Source |', '| --- | --- | --- | --- |', ...rows, '',
    `**Source and licence:** the data come from the public technical data pages of ${target.manufacturer}; each part links its page in \`datasheet\` and carries \`licence\` (Apache-2.0). No data from EPLAN Data Portal or EDZ files.`,
    '',
    'The files were checked in OpenWiring against the rules of the quality gate and of the bundled-catalog tests (subgroups and function kinds read from `part.rs`); nothing was compiled and `cargo test` was not run, so please let CI have the last word.',
    '',
    `Catalog version raised and changelog fragment \`changelog.d/${branch}.md\` included.`,
  ].join('\n');
  return { title, message, body };
}

/** File della contribuzione (asincrono per l'id SHA-256) */
export async function contributionFiles(drafts: OecDraft[], target: OecTarget, branch: string): Promise<{ path: string; text: string }[]> {
  const sent = drafts.filter(d => d.include);
  const out: { path: string; text: string }[] = [];
  for (const d of sent) {
    const file = { id: await oecItemId(d.number), name: d.number, format: 1, kind: 'part', standard: 'general', key: d.number, item: draftItem(d) };
    out.push({ path: draftPath(target, d.number), text: `${JSON.stringify(file, null, 2)}\n` });
  }
  const cat = bumpedCatalog(target.catalogJson);
  out.push({ path: `${OEC_CATALOGS}/${target.id}/catalog.json`, text: cat.text });
  const types = [...new Set(sent.map(d => d.type_number))];
  out.push({ path: `changelog.d/${branch}.md`, text: `- **${target.manufacturer} catalog:** ${sent.length} more ${sent.length === 1 ? 'part' : 'parts'}: ${listText(types.slice(0, 12))}${types.length > 12 ? ' and more' : ''}.\n` });
  return out;
}

/**
 * Articolo della libreria con le scelte fatte nella revisione (sottogruppo, gruppo, descrizione inglese, sigla,
 * dati tecnici, accessorio, scheda tecnica) nei campi propri: al prossimo invio si ripropongono uguali. Il gruppo
 * diventa quello di OpenECraft, la descrizione nella lingua dell'app resta.
 */
export function rememberDraft(p: Part, d: OecDraft): Part {
  const attrs = { ...p.attrs };
  // Gli attributi con cui le versioni fino alla 2.2.12 tenevano questi dati si tolgono (vuoto = togli)
  for (const k of LEGACY_ATTRS) if (k in attrs || p.lite) attrs[k] = '';
  const docs = [...(p.docs ?? [])];
  // Funzioni proposte dall'app: nell'articolo senza modello funzione restano come modello funzione
  const functionTemplates = p.functionTemplates.length || !d.functions.some(f => f.pins) ? p.functionTemplates : functionsOf(d.functions);
  if (d.datasheet && !docs.some(x => x.path === d.datasheet)) docs.unshift({ name: tn('Scheda tecnica'), path: d.datasheet, kind: 'datasheet' });
  const own = oecFieldsOf(p);
  return {
    ...p, attrs, docs: docs.length ? docs : p.docs, functionTemplates,
    subGroup: d.subgroup || p.subGroup, productGroup: d.group || p.productGroup,
    descriptions: { ...(p.descriptions ?? {}), en: d.description.trim() },
    identifier: d.identifier.trim() || undefined, techData: d.tech_data.trim() || undefined, mounting: d.mounting.trim() || undefined,
    note: own.note || undefined,
    accessory: d.accessory || undefined, accessoryMount: d.accessory ? d.accessory_mount || undefined : undefined,
    accessories: own.accessories.length ? own.accessories : undefined,
  };
}

/**
 * L'articolo proprio com'è, nel formato di OpenECraft, senza le proposte dell'app (sottogruppo, sigla, funzioni,
 * accessorio solo se scritti nell'articolo): base del confronto per gli articoli inviati prima che l'app tenesse
 * traccia degli invii, così le scelte del responsabile arrivano tutte nella libreria.
 */
export function ownItem(p: Part, d: OecDraft): Record<string, unknown> {
  const own = oecFieldsOf(p);
  return draftItem({
    ...d,
    description: own.english || clean(p.descr1),
    group: own.group, subgroup: clean(p.subGroup), identifier: own.identifier,
    functions: oecFunctions(p.functionTemplates, clean(p.subGroup)).filter(f => f.pins || TERMINAL_SUBGROUPS.test(clean(p.subGroup)) || f.kind === 'Terminal'),
    tech_data: own.techData, voltage: clean(p.voltage), current: clean(p.current), power: clean(p.power),
    accessory: own.accessory, accessory_mount: own.accessory ? (own.accessoryMount as OecMount) : '',
    accessories: d.accessories, mounting: own.mounting,
  });
}

/** L'articolo com'è, come bozza di OpenECraft (senza le proposte dell'app): per i controlli nella scheda articolo */
export function partDraft(p: Part): OecDraft {
  const it = oecItemFromPart(p, { lang: uiLang(), functions: run => guessFunctions(run, clean(p.subGroup)) });
  const s = (k: string) => String(it[k] ?? '');
  const n = (k: string) => Number(it[k] ?? 0) || 0;
  return {
    partNr: p.partNr, include: true, number: s('number'), type_number: s('type_number'), order_number: s('order_number'), manufacturer: s('manufacturer'),
    description: s('description'), group: s('group'), subgroup: s('subgroup'), identifier: s('identifier'), voltage: s('voltage'), current: s('current'),
    power: s('power'), tech_data: s('tech_data'), datasheet: s('datasheet'), width: n('width'), height: n('height'), depth: n('depth'), weight: n('weight'),
    pack_quantity: n('pack_quantity') || 1, power_loss: num(p.powerLoss), mounting: s('mounting'), functions: (it.functions as OecFn[]) ?? [],
    accessories: (it.accessories as string[]) ?? [], accessory: !!it.accessory, accessory_mount: (s('accessory_mount') as OecMount), licence: s('licence'), base: it,
  };
}

/**
 * Cosa manca all'articolo per entrare in OpenECraft così com'è, con le loro regole: prefisso e numero d'ordine,
 * gruppo e sottogruppo dell'elenco, sigla, funzioni dei tipi noti, descrizione inglese, unità, scheda tecnica.
 * known: codici della libreria (accessori e ponticelli).
 */
export function partProblems(p: Part, rules: OecRules, known: Set<string>): OecProblem[] {
  const d = partDraft(p);
  const prefix = oecMakerCode(d.manufacturer) || makerPrefix(d.manufacturer);
  const target: OecTarget = { id: '', manufacturer: d.manufacturer, prefix, catalogJson: '', numbers: new Set() };
  const out = checkDrafts([d], rules, target, { known });
  if (!d.manufacturer) out.unshift({ partNr: p.partNr, field: 'manufacturer', text: tn('manca il costruttore'), error: true });
  return out;
}
