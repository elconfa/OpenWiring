// Simbolo della libreria → file di simbolo di OpenECraft (crates/openecraft-model/library/<norma>/symbol/<chiave>~<h>.json,
// la forma che scrive il loro «Export as shipped symbol»). Un simbolo preso da loro e non cambiato torna identico; gli
// altri si scrivono dal disegno, con le grafiche variabili (When) e le scelte (inputs). Senza dipendenze dell'app.
import type { Prim, SymbolDef } from '../model/types';
import { BY_KIND, BY_CLASS, oecSymbolHash } from './openecraftSymbolsCore';
import { whenNames } from '../model/symbolVariants';
import { tn, tx } from '../i18n/ui';

export const OEC_SYMBOL_LIBRARY = 'crates/openecraft-model/library';
export const OEC_SYMBOL_STANDARDS = ['iec', 'nfpa', 'ch', 'general'];

/** Categoria del loro Insert center per tipo di funzione e per classe (la più usata nei loro simboli, 28/12/2026) */
const CATEGORY_BY_KIND: Record<string, string> = {
  Actuator: 'loads', Battery: 'loads', Brake: 'loads', Breaker1: 'protection', Breaker2: 'protection', Breaker3: 'protection', Breaker4: 'protection',
  Changeover: 'contacts', Coil: 'coils', CurrentTransformer: 'measuring', Cylinder: 'fluid', DirectionalValve: 'fluid', Disconnector3: 'switches',
  Disconnector4: 'switches', FluidComponent: 'fluid', FrequencyConverter: 'loads', Fuse: 'protection', Fuse3: 'protection', Generic: 'installation',
  Heater: 'loads', MainContact: 'contacts', MainContacts3: 'contacts', MainContacts4: 'contacts', Meter: 'measuring', Motor1: 'loads', Motor3: 'loads',
  MotorDc: 'loads', MotorProtection: 'protection', Nc: 'contacts', NcOffDelay: 'contacts', NcOnDelay: 'contacts', No: 'contacts', NoOffDelay: 'contacts',
  NoOnDelay: 'contacts', Overload: 'protection', PlcAnalogInput: 'plc', PlcAnalogOutput: 'plc', PlcInput: 'plc', PlcOutput: 'plc', PlugPin: 'plugs',
  PowerSupply: 'power', Pump: 'fluid', PushbuttonNc: 'switches', PushbuttonNo: 'switches', PvGenerator: 'loads', ResidualCurrent: 'protection',
  Sensor: 'sensors', SensorNc: 'switches', Signal: 'loads', SocketOutlet: 'loads', SoftStarter: 'loads', SurgeProtection: 'protection',
  SwitchNc: 'switches', SwitchNo: 'switches', Terminal: 'terminals', Thermistor: 'switches', Transformer: 'power', Transmitter: 'switches', Valve: 'coils',
};
const CATEGORY_BY_CLASS: Record<string, string> = {
  acoustic_signal: 'loads', capacitor: 'passive', circuit_breaker: 'protection', diode: 'semiconductors', disconnector: 'switches', fan: 'loads',
  inductor: 'passive', level_sensor: 'switches', luminaire: 'installation', manual_switch: 'switches', meter: 'measuring', optocoupler: 'semiconductors',
  plc: 'plc', plug: 'installation', position_switch: 'switches', pressure_sensor: 'switches', rectifier: 'power', relay: 'coils', resistor: 'passive',
  semiconductor_switch: 'semiconductors', sensor: 'switches', signal_lamp: 'loads', signal_outlet: 'installation', smoke_detector: 'installation',
  solenoid: 'loads', temperature_sensor: 'switches', terminal: 'terminals', transformer: 'power', valve: 'coils',
};
/**
 * Categorie del loro Insert center (enum `Category` di crates/openecraft-model/src/symbols.rs, tranne `user`, che non
 * accettano per un simbolo di serie): le ultime cinque sono gli insiemi NFPA e nazionali (GB, GOST, JIS, CH)
 */
export const OEC_SYMBOL_CATEGORIES = ['switches', 'loads', 'protection', 'installation', 'contacts', 'measuring', 'coils', 'fluid', 'power', 'sensors',
  'single_line', 'process', 'potentials', 'semiconductors', 'passive', 'black_box', 'terminals', 'plc', 'plugs', 'nfpa', 'gb', 'gost', 'jis', 'ch'];

const firstKey = (m: Record<string, string>, v: string | undefined) => (v ? Object.keys(m).find(k => m[k] === v) : undefined);
const r = (n: number) => Math.round(n * 1000) / 1000;
const pt = (x: number, y: number) => ({ x: r(x), y: r(y) });
const ANCHOR = { start: 'Left', middle: 'Center', end: 'Right' } as const;

/** Primitive dell'app come primitive di OpenECraft (rettangoli, ellissi e archi diventano poligoni) */
function oecPrims(prims: Prim[]): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const p of prims) {
    if ('noPlot' in p && (p as { noPlot?: boolean }).noPlot) continue;
    const dashed = p.t !== 'text' && ((p.lt && p.lt !== 'solid') || ('dash' in p && !!p.dash));
    let q: Record<string, unknown> | undefined;
    const ring = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, closed = true) => {
      const n = Math.max(8, Math.round(Math.abs(a1 - a0) / 15));
      const pts = Array.from({ length: n + (closed ? 0 : 1) }, (_, i) => { const a = ((a0 + (a1 - a0) * i / n) * Math.PI) / 180; return pt(cx + rx * Math.cos(a), cy + ry * Math.sin(a)); });
      return { Poly: { pts, closed, fill: closed && 'fill' in p && !!p.fill, ...(dashed ? { dashed: true } : {}) } };
    };
    switch (p.t) {
      case 'line': q = { Line: { a: pt(p.x1, p.y1), b: pt(p.x2, p.y2), dashed } }; break;
      case 'circle': q = { Circle: { c: pt(p.cx, p.cy), r: r(p.r), fill: !!p.fill, ...(dashed ? { dashed: true } : {}) } }; break;
      case 'poly': q = { Poly: { pts: p.pts.map(v => pt(v.x, v.y)), closed: !!p.closed, fill: !!p.fill, ...(dashed ? { dashed: true } : {}) } }; break;
      case 'rect': if (!p.logo) q = { Poly: { pts: [pt(p.x, p.y), pt(p.x + p.w, p.y), pt(p.x + p.w, p.y + p.h), pt(p.x, p.y + p.h)], closed: true, fill: !!p.fill, ...(dashed ? { dashed: true } : {}) } }; break;
      case 'ellipse': q = ring(p.cx, p.cy, p.rx, p.ry); break;
      case 'arc': q = ring(p.cx, p.cy, p.r, p.r, p.a0, p.a1, false); break;
      case 'text': {
        const size = p.size ?? 2.5;
        // Da noi il punto è sulla linea di base, da loro al centro del testo
        q = { Text: { pos: pt(p.x, p.y - size * 0.35), text: p.s, size, anchor: ANCHOR[p.anchor ?? 'start'], ...(p.rot ? { angle: -p.rot } : {}) } };
        break;
      }
    }
    if (q) out.push(p.when ? { When: { when: p.when, draw: q } } : q);
  }
  return out;
}

/** Funzione del simbolo (Func di OpenECraft) dal ruolo */
function oecFunc(s: SymbolDef): unknown {
  switch (s.role) {
    case 'aux': {
      const k = s.contact === 'NC' ? 'Nc' : s.contact === 'CO' ? 'Changeover' : s.contact === 'power' ? 'MainNo' : 'No';
      return { Aux: s.timed && (k === 'No' || k === 'Nc') ? `${k}OnDelay` : k };
    }
    case 'main': return { Main: { mirror: true } };
    case 'terminal': return 'Terminal';
    case 'potential': return 'Potential';
    case 'link': return 'Interruption';
    case 'plc': return 'Plc';
    case 'pin': return { Plug: 'Pair' };
    default: return { Main: { mirror: false } };
  }
}

/** Chiave proposta dal nome: minuscole, cifre e «_» */
export const oecSymbolKey = (s: SymbolDef) => s.oec?.key ?? (s.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'symbol');

export interface OecSymbolOptions { standard?: string; key?: string; category?: string; functionKind?: string; name?: string }

/** «item» del simbolo: quello di OpenECraft se il simbolo non è cambiato, altrimenti dal disegno */
export function oecSymbolItem(s: SymbolDef, o: OecSymbolOptions = {}): Record<string, unknown> {
  const unchanged = !!s.oec && oecSymbolHash(s) === s.oec.h && !o.key && !o.category && !o.functionKind && !o.name;
  if (unchanged) return s.oec!.item;
  const base = s.oec?.item ?? {};
  const functionKind = o.functionKind ?? (base.function_kind as string | undefined) ?? firstKey(BY_KIND, s.func);
  const cls = (base.class as string | undefined) ?? firstKey(BY_CLASS, s.func) ?? '';
  const category = o.category ?? (base.category as string | undefined) ?? CATEGORY_BY_KIND[functionKind ?? ''] ?? CATEGORY_BY_CLASS[cls] ?? 'black_box';
  const prims = oecPrims(s.prims);
  if (s.tagPos && !prims.some(p => (p.Field as { kind?: string } | undefined)?.kind === 'Tag'))
    prims.push({ Field: { kind: 'Tag', pos: pt(s.tagPos.x, s.tagPos.y - 2.5 * 0.35), size: 2.5, anchor: ANCHOR[s.tagAnchor ?? 'start'] } });
  const item: Record<string, unknown> = {
    name: o.name ?? s.name,
    key: o.key ?? oecSymbolKey(s),
    library: '',
    letter: s.letter,
    ...(cls ? { class: cls } : {}),
    func: base.func ?? oecFunc(s),
    domain: (base.domain as string | undefined) ?? (category === 'fluid' ? 'Fluid' : 'Electrical'),
    default_label: (base.default_label as string | undefined) ?? '',
    auto_number: (base.auto_number as boolean | undefined) ?? s.role === 'aux',
    show_tag: (base.show_tag as boolean | undefined) ?? (s.role !== 'potential' && s.role !== 'link'),
    show_pin_labels: (base.show_pin_labels as boolean | undefined) ?? true,
    ...(s.inputs?.length ? { inputs: s.inputs.map(i => ({ name: i.name, kind: i.kind, default: i.default, ...(i.values?.length ? { values: i.values } : {}) })) } : {}),
    prims,
    pins: s.pins.map(p => ({ pos: pt(p.x, p.y), label: p.label, ...(p.when ? { when: p.when } : {}) })),
    bridges: (base.bridges as unknown[] | undefined) ?? (s.role === 'terminal' && s.pins.length === 2 ? [[0, 1]] : []),
    category,
    ...(functionKind ? { function_kind: functionKind } : {}),
    ...(base.latching ? { latching: true } : {}),
  };
  return item;
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Testo nella forma dei loro file: due spazi, punti {"x", "y"} ed elenchi di numeri su una riga */
export function oecSymbolText(v: unknown, ind = ''): string {
  const num = (n: unknown) => JSON.stringify(n);
  if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).join() === 'x,y') { const q = v as { x: number; y: number }; return `{"x": ${num(q.x)}, "y": ${num(q.y)}}`; }
  if (Array.isArray(v) && v.length && v.every(x => typeof x === 'number')) return `[${v.map(num).join(', ')}]`;
  const i2 = `${ind}  `;
  if (Array.isArray(v)) return v.length ? `[\n${v.map(x => i2 + oecSymbolText(x, i2)).join(',\n')}\n${ind}]` : '[]';
  if (v && typeof v === 'object') {
    const ks = Object.keys(v);
    return ks.length ? `{\n${ks.map(k => `${i2}${JSON.stringify(k)}: ${oecSymbolText((v as Record<string, unknown>)[k], i2)}`).join(',\n')}\n${ind}}` : '{}';
  }
  return JSON.stringify(v);
}

/** File del simbolo nel loro repository: percorso e testo */
export async function oecSymbolFile(s: SymbolDef, o: OecSymbolOptions = {}): Promise<{ path: string; text: string; item: Record<string, unknown> }> {
  const standard = o.standard ?? s.oec?.standard ?? 'iec';
  const item = oecSymbolItem(s, o);
  const key = String(item.key);
  // Il loro id resta; per un simbolo nuovo quello che danno a un elemento senza id proprio
  const id = s.oec?.id && s.oec.key === key ? s.oec.id : (await sha256(`general/symbol/${key}`)).slice(0, 32);
  const file = { id, name: item.name, format: 1, kind: 'symbol', standard, key, item };
  return { path: `${OEC_SYMBOL_LIBRARY}/${standard}/symbol/${key}~${(await sha256(key)).slice(0, 8)}.json`, text: `${oecSymbolText(file)}\n`, item };
}

export interface OecSymbolProblem { text: string; error: boolean }

/**
 * Cosa manca al simbolo per entrare tra i loro (docs/features/symbols.md, «Contributing a symbol»): punti sulla
 * griglia di 4 mm, lettera di sigla, tipo di funzione per un dispositivo, categoria, nome inglese, condizioni sulle scelte
 */
export function oecSymbolProblems(s: SymbolDef, o: OecSymbolOptions = {}, kinds?: Set<string>): OecSymbolProblem[] {
  const out: OecSymbolProblem[] = [];
  const item = oecSymbolItem(s, o);
  const e = (text: string, error = true) => out.push({ text, error });
  // Il tipo di funzione lo vogliono per un simbolo nuovo; molti dei loro simboli di serie non l'hanno (prese, sezionatori,
  // morsetti svizzeri, disegni NFPA di chiavi IEC): chi ne modifica uno e ne tiene la chiave riceve solo un avviso.
  // Lo stesso per i punti: la loro scatola del dispositivo (devbox) non ne ha, li riceve sulla pagina
  const shipped = !!s.oec?.key && s.oec.key === String(item.key);
  if (!s.pins.length && s.role !== 'potential') e(tn('il simbolo non ha punti di connessione'), !shipped);
  if (s.pins.some(p => Math.abs(p.x / 4 - Math.round(p.x / 4)) > 1e-6 || Math.abs(p.y / 4 - Math.round(p.y / 4)) > 1e-6)) e(tn('i punti di connessione devono stare sulla griglia di 4 mm'));
  const device = !['potential', 'link', 'terminal'].includes(s.role);
  if (device && !String(item.letter ?? '').trim()) e(tn('manca la lettera di sigla'));
  if (device && !item.function_kind) e(tn('manca il tipo di funzione (function_kind): scegline uno di OpenECraft'), !shipped);
  if (item.function_kind && kinds?.size && !kinds.has(String(item.function_kind))) e(tx('tipo di funzione «{0}» sconosciuto a OpenECraft', String(item.function_kind)));
  if (!OEC_SYMBOL_CATEGORIES.includes(String(item.category))) e(tn('scegli una categoria di OpenECraft'));
  if (!/^[a-z][a-z0-9_]*$/.test(String(item.key))) e(tn('la chiave va scritta con minuscole, cifre e «_»'));
  if (/[àèéìòù]|\b(contatto|interruttore|bobina|presa|morsetto|pulsante|lampada|motore)\b/i.test(String(item.name))) e(tn('il nome sembra in italiano: OpenECraft lo vuole in inglese'), false);
  const names = new Set((s.inputs ?? []).map(i => i.name));
  for (const w of [...s.prims.map(p => p.when), ...s.pins.map(p => p.when)].filter((x): x is string => !!x))
    for (const n of whenNames(w)) if (!names.has(n)) { e(tx('la condizione «{0}» usa «{1}», che non è una scelta del simbolo', w, n)); break; }
  return out;
}
