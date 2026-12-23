// Simboli di OpenECraft (github.com/nilres/OpenECraft, crates/openecraft-model/library/<norma>/symbol/*.json,
// licenza MIT o Apache-2.0): file { kind: "symbol", standard, key, item: { name, letter, func, function_kind,
// class, category, prims, pins } }. Diventano simboli della libreria con grafica, punti di connessione (la
// direzione si ricava dalla posizione sul bordo), sigla, ruolo nei rimandi e funzione.
// Senza dipendenze: lo stesso codice, compilato, è scripts/oec-symbols.mjs del repository OpenWiring-library
// (compilato con esbuild). La funzione mancante si propone con guess (nell'app: guessFunction).
import type { PinDef, PinDir, Prim, SymbolDef, SymbolRole } from '../model/types';

type Pt = { x: number; y: number };
interface OecPrim {
  Line?: { a: Pt; b: Pt; dashed?: boolean };
  Circle?: { c: Pt; r: number; fill?: boolean };
  Poly?: { pts: Pt[]; closed?: boolean; fill?: boolean };
  Text?: { pos: Pt; text: string; size?: number; anchor?: string };
  Field?: { kind: string; pos: Pt; size?: number; anchor?: string };
  When?: { when: string; draw: OecPrim };
}
export interface OecSymbolFile {
  kind: 'symbol'; standard?: string; key?: string; name?: string;
  item: {
    name: string; key?: string; letter?: string; func?: unknown; function_kind?: string; class?: string; category?: string;
    domain?: string; prims: OecPrim[]; pins: { pos: Pt; label?: string }[]; inputs?: { name: string; kind?: string; default?: string }[];
  };
}

/** Il JSON è un file di simbolo di OpenECraft? */
export function isOpenEcraftSymbol(d: unknown): d is OecSymbolFile {
  const x = d as OecSymbolFile;
  return !!x && x.kind === 'symbol' && !!x.item && Array.isArray(x.item.prims) && Array.isArray(x.item.pins) && typeof x.item.name === 'string';
}

/** Funzione del simbolo dal tipo di funzione di OpenECraft (poi dalla classe) */
const BY_KIND: Record<string, string> = {
  Coil: 'bobina', No: 'contatto-na', SwitchNo: 'contatto-na', Nc: 'contatto-nc', SwitchNc: 'contatto-nc', PushbuttonNo: 'pulsante-na', PushbuttonNc: 'pulsante-nc',
  Changeover: 'contatto-scambio', NoOnDelay: 'contatto-temporizzato', NcOnDelay: 'contatto-temporizzato', NoOffDelay: 'contatto-temporizzato', NcOffDelay: 'contatto-temporizzato',
  MainContact: 'contatti-potenza', MainContacts3: 'contatti-potenza', MainContacts4: 'contatti-potenza', Disconnector3: 'sezionatore', Disconnector4: 'sezionatore',
  Fuse: 'fusibile', Fuse3: 'fusibile', Breaker1: 'magnetotermico', Breaker2: 'magnetotermico', Breaker3: 'magnetotermico', Breaker4: 'magnetotermico',
  ResidualCurrent: 'differenziale', MotorProtection: 'salvamotore', Overload: 'rele-termico', SurgeProtection: 'scaricatore',
  Motor3: 'motore-3f', Motor1: 'motore-1f', MotorDc: 'motore-dc', Brake: 'freno', FrequencyConverter: 'inverter', SoftStarter: 'soft-starter',
  Heater: 'resistenza', SocketOutlet: 'presa', Signal: 'lampada-spia', Meter: 'strumento', PowerSupply: 'alimentatore', Transformer: 'trasformatore-1f',
  CurrentTransformer: 'trasformatore-corrente', Battery: 'batteria', PvGenerator: 'fotovoltaico', Terminal: 'morsetto',
  PlcInput: 'plc-di', PlcOutput: 'plc-do', PlcAnalogInput: 'plc-ai', PlcAnalogOutput: 'plc-ao', Valve: 'valvola', DirectionalValve: 'valvola',
  Cylinder: 'cilindro', Pump: 'pompa', FluidComponent: 'pneumatica', PlugPin: 'connettore', Sensor: 'sensore', SensorNc: 'sensore', Transmitter: 'sensore',
  Thermistor: 'sonda-temperatura',
};
const BY_CLASS: Record<string, string> = {
  luminaire: 'illuminazione', signal_lamp: 'lampada-spia', acoustic_signal: 'cicalino', resistor: 'resistore', capacitor: 'condensatore', diode: 'diodo',
  rectifier: 'raddrizzatore', fan: 'ventilatore', inductor: 'induttore', solenoid: 'elettromagnete', temperature_sensor: 'sonda-temperatura',
  pressure_sensor: 'pressostato', level_sensor: 'livello', flow_sensor: 'flussostato', position_switch: 'finecorsa', plug: 'connettore', terminal: 'morsetto',
  meter: 'strumento', converter: 'convertitore', smoke_detector: 'rilevatore', semiconductor_switch: 'rele-statico', signal_outlet: 'presa',
  motor: 'motore', transformer: 'trasformatore-1f', fuse: 'fusibile', relay: 'rele', contactor: 'contattore', manual_switch: 'interruttore-comando',
  circuit_breaker: 'magnetotermico', miniature_circuit_breaker: 'magnetotermico', overload_relay: 'rele-termico', motor_protection: 'salvamotore',
  disconnector: 'sezionatore', residual_current_device: 'differenziale', surge_protection: 'scaricatore', power_supply: 'alimentatore', battery: 'batteria',
  pv_generator: 'fotovoltaico', heater: 'resistenza', frequency_converter: 'inverter', soft_starter: 'soft-starter', brake: 'freno', valve: 'valvola',
  current_transformer: 'trasformatore-corrente', optocoupler: 'semiconduttore', plc: 'plc-modulo',
};
/**
 * Classi più precise del tipo di funzione: un finecorsa o un sensore di temperatura è un «contatto NA» per i
 * rimandi, ma nella libreria va con i finecorsa e i sensori; i comandi manuali si riconoscono dal nome
 */
const SPECIFIC = new Set(['position_switch', 'temperature_sensor', 'pressure_sensor', 'level_sensor', 'flow_sensor', 'smoke_detector']);
function specificFunction(cls: string | undefined, name: string): string | undefined {
  if (cls && SPECIFIC.has(cls)) return BY_CLASS[cls];
  if (cls !== 'manual_switch') return undefined;
  const n = name.toLowerCase();
  if (/key/.test(n)) return 'selettore-chiave';
  if (/selector/.test(n)) return 'selettore';
  if (/cam/.test(n)) return 'commutatore-camme';
  if (/foot|pedal/.test(n)) return 'pedale';
  if (/emergency/.test(n)) return 'emergenza';
  if (/push|button/.test(n)) return /\bnc\b|break/.test(n) ? 'pulsante-nc' : /\bno\b|make/.test(n) ? 'pulsante-na' : 'pulsante';
  return 'interruttore-comando';
}

/** Categorie di OpenECraft in italiano */
export const OEC_CATEGORIES: Record<string, string> = {
  switches: 'Interruttori e selettori', loads: 'Carichi', protection: 'Protezioni', installation: 'Impianti civili', contacts: 'Contatti',
  measuring: 'Misure', coils: 'Bobine', fluid: 'Fluidica', power: 'Potenza', sensors: 'Sensori', single_line: 'Unifilare', process: 'Processo',
  potentials: 'Potenziali', semiconductors: 'Semiconduttori', passive: 'Componenti passivi', black_box: 'Scatole nere', terminals: 'Morsetti',
  plc: 'PLC', plugs: 'Spine e prese',
};
export const OEC_STANDARDS: Record<string, string> = { iec: 'IEC', nfpa: 'NFPA', general: 'Generali', ch: 'Svizzera' };
/** Dispositivi che hanno contatti ausiliari (ruolo «main»: mostrano l'immagine dei contatti) */
const WITH_AUX = /^(Coil|Breaker\d|MotorProtection|Overload|ResidualCurrent|Disconnector\d|MainContacts\d|MainContact)$/;
const AUX: Record<string, { contact: NonNullable<SymbolDef['contact']>; timed?: boolean }> = {
  No: { contact: 'NO' }, Nc: { contact: 'NC' }, Changeover: { contact: 'CO' }, MainNo: { contact: 'power' },
  NoOnDelay: { contact: 'NO', timed: true }, NcOnDelay: { contact: 'NC', timed: true }, NoOffDelay: { contact: 'NO', timed: true }, NcOffDelay: { contact: 'NC', timed: true },
};

const r = (n: number) => Math.round(n * 1000) / 1000;
const anchorOf = (a?: string) => (a === 'Left' ? 'start' : a === 'Right' ? 'end' : 'middle') as 'start' | 'middle' | 'end';
/** Testi centrati in verticale in OpenECraft, sulla linea di base da noi */
const baseline = (y: number, size: number) => r(y + size * 0.35);

/** Condizione di una grafica variabile («outlets = 1 or outlets = 3», «ip44 and not usb») con i valori di serie */
export function evalWhen(expr: string, values: Record<string, string>): boolean {
  return expr.split(/\s+or\s+/).some(alt => alt.split(/\s+and\s+/).every(term => {
    const neg = /^not\s+/.test(term.trim());
    const t = term.trim().replace(/^not\s+/, '');
    const m = /^(\w+)\s*(=|!=)\s*(\S+)$/.exec(t);
    const v = m ? (m[2] === '=' ? values[m[1]] === m[3] : values[m[1]] !== m[3]) : ['true', '1', 'yes'].includes((values[t] ?? '').toLowerCase());
    return neg ? !v : v;
  }));
}

function primOf(p: OecPrim, values: Record<string, string>, out: Prim[], tag: { pos?: { x: number; y: number }; anchor?: 'start' | 'middle' | 'end' }) {
  if (p.Line) out.push({ t: 'line', x1: r(p.Line.a.x), y1: r(p.Line.a.y), x2: r(p.Line.b.x), y2: r(p.Line.b.y), ...(p.Line.dashed ? { dash: true } : {}) });
  else if (p.Circle) out.push({ t: 'circle', cx: r(p.Circle.c.x), cy: r(p.Circle.c.y), r: r(p.Circle.r), ...(p.Circle.fill ? { fill: true } : {}) });
  else if (p.Poly && p.Poly.pts.length >= 2) out.push({ t: 'poly', pts: p.Poly.pts.map(q => ({ x: r(q.x), y: r(q.y) })), ...(p.Poly.closed ? { closed: true } : {}), ...(p.Poly.fill ? { fill: true } : {}) });
  else if (p.Text && p.Text.text) { const size = p.Text.size ?? 2.5; out.push({ t: 'text', x: r(p.Text.pos.x), y: baseline(p.Text.pos.y, size), s: p.Text.text, size, anchor: anchorOf(p.Text.anchor) }); }
  else if (p.Field?.kind === 'Tag' && !tag.pos) { tag.pos = { x: r(p.Field.pos.x), y: baseline(p.Field.pos.y, p.Field.size ?? 2.5) }; tag.anchor = anchorOf(p.Field.anchor); }
  else if (p.When && evalWhen(p.When.when, values)) primOf(p.When.draw, values, out, tag);
}

/** Direzione del punto di connessione: il lato del disegno su cui sta (o il più vicino) */
function pinDir(p: Pt, b: { x0: number; y0: number; x1: number; y1: number }): PinDir {
  const d = [[p.y - b.y0, 'up'], [b.y1 - p.y, 'down'], [p.x - b.x0, 'left'], [b.x1 - p.x, 'right']] as [number, PinDir][];
  return d.sort((a, c) => a[0] - c[0])[0][1];
}

function bounds(prims: Prim[], pins: Pt[]) {
  const xs: number[] = [], ys: number[] = [];
  const add = (x: number, y: number) => { xs.push(x); ys.push(y); };
  for (const p of prims) {
    if (p.t === 'line') { add(p.x1, p.y1); add(p.x2, p.y2); }
    else if (p.t === 'circle') { add(p.cx - p.r, p.cy - p.r); add(p.cx + p.r, p.cy + p.r); }
    else if (p.t === 'poly') for (const q of p.pts) add(q.x, q.y);
  }
  for (const q of pins) add(q.x, q.y);
  if (!xs.length) add(0, 0);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Simbolo della libreria da un file di OpenECraft (id: «oec:<norma>:<chiave>») */
export function symbolFromOpenEcraft(f: OecSymbolFile, source = 'OpenECraft (MIT o Apache-2.0)', guess: (s: SymbolDef) => string = () => 'altro'): SymbolDef {
  const it = f.item;
  const std = f.standard ?? 'general';
  const values = Object.fromEntries((it.inputs ?? []).map(i => [i.name, String(i.default ?? '')]));
  const prims: Prim[] = [];
  const tag: { pos?: { x: number; y: number }; anchor?: 'start' | 'middle' | 'end' } = {};
  for (const p of it.prims) primOf(p, values, prims, tag);
  const pts = it.pins.map(p => ({ x: r(p.pos.x), y: r(p.pos.y) }));
  const b = bounds(prims, pts);
  const pins: PinDef[] = it.pins.map((p, i) => ({ id: String(i + 1), x: pts[i].x, y: pts[i].y, dir: pinDir(pts[i], b), label: p.label ?? '' }));
  const fn = it.func as { Main?: unknown; Aux?: string; Plug?: string } | string | undefined;
  const aux = typeof fn === 'object' && fn?.Aux ? AUX[fn.Aux] : undefined;
  const role: SymbolRole = aux ? 'aux' : fn === 'Terminal' ? 'terminal' : fn === 'Potential' ? 'potential' : fn === 'Interruption' ? 'link'
    : typeof fn === 'object' && fn?.Main !== undefined && WITH_AUX.test(it.function_kind ?? '') ? 'main' : 'single';
  const cat = OEC_CATEGORIES[it.category ?? ''] ?? 'Varie';
  const sym: SymbolDef = {
    id: `oec:${std}:${it.key ?? f.key ?? it.name}`,
    name: it.name, category: `OpenECraft / ${OEC_STANDARDS[std] ?? std} / ${cat}`,
    letter: it.letter ?? '', role, prims, pins,
    ...(aux ? { contact: aux.contact, ...(aux.timed ? { timed: true } : {}) } : {}),
    ...(tag.pos ? { tagPos: tag.pos, ...(tag.anchor ? { tagAnchor: tag.anchor } : {}) } : {}),
    source,
  };
  const func = specificFunction(it.class, it.name) ?? BY_KIND[it.function_kind ?? ''] ?? BY_CLASS[it.class ?? ''];
  sym.func = func ?? guess(sym);
  return sym;
}
