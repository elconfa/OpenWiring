// Grafiche variabili dei simboli (come gli «inputs» e le grafiche «When» di OpenECraft): il simbolo ha delle scelte
// (es. prese: 1–4, USB sì/no) e ogni primitiva o punto di connessione può avere una condizione su di esse
// («outlets = 2 or outlets = 4», «ip44 and not usb»). Il dispositivo sullo schema porta i valori nel suo symbolId,
// dopo un «?» («oec:iec:inst_socket_outlet?outlets=2&usb=true»), così ogni parte dell'app che chiede il simbolo del
// dispositivo riceve già quello risolto: solo le primitive e i punti la cui condizione vale, senza condizioni.
// Senza dipendenze (lo usa anche io/openecraftSymbolsCore.ts, che si compila da solo per la libreria).
import type { SymbolDef, SymbolInput } from './types';

/** Condizione di una grafica variabile («outlets = 1 or outlets = 3», «ip44 and not usb», «usb») con i valori dati */
export function evalWhen(expr: string, values: Record<string, string>): boolean {
  return expr.split(/\s+or\s+/).some(alt => alt.split(/\s+and\s+/).every(term => {
    const neg = /^not\s+/.test(term.trim());
    const t = term.trim().replace(/^not\s+/, '');
    const m = /^(\w+)\s*(=|!=)\s*(\S+)$/.exec(t);
    const v = m ? (m[2] === '=' ? values[m[1]] === m[3] : values[m[1]] !== m[3]) : ['true', '1', 'yes'].includes((values[t] ?? '').toLowerCase());
    return neg ? !v : v;
  }));
}

/** Nomi delle scelte usati in una condizione (per controllarla nell'editor) */
export const whenNames = (expr: string) => [...new Set(expr.split(/\s+(?:or|and)\s+/).map(t => t.trim().replace(/^not\s+/, '').replace(/\s*!?=.*$/, '')).filter(Boolean))];

/** Id del simbolo senza i valori delle scelte */
export const baseSymbolId = (id: string) => { const q = id.indexOf('?'); return q < 0 ? id : id.slice(0, q); };

/** Valori delle scelte scritti nell'id («…?outlets=2&usb=true») */
export function symbolValues(id: string): Record<string, string> {
  const q = id.indexOf('?');
  if (q < 0) return {};
  const out: Record<string, string> = {};
  for (const kv of id.slice(q + 1).split('&')) {
    const i = kv.indexOf('=');
    if (i > 0) out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
  }
  return out;
}

/** Id del simbolo con i valori delle scelte; quelli uguali al valore di serie non si scrivono */
export function symbolIdWith(id: string, inputs: SymbolInput[] | undefined, values: Record<string, string>): string {
  const base = baseSymbolId(id);
  const kv = (inputs ?? []).filter(i => values[i.name] !== undefined && values[i.name] !== i.default)
    .map(i => `${encodeURIComponent(i.name)}=${encodeURIComponent(values[i.name])}`);
  return kv.length ? `${base}?${kv.join('&')}` : base;
}

/** Il simbolo ha grafiche variabili */
export const isVariableSymbol = (s: SymbolDef) => !!s.inputs?.length || s.prims.some(p => p.when) || s.pins.some(p => p.when);

/** Valori di serie delle scelte, poi quelli dati */
export const inputValues = (s: SymbolDef, values: Record<string, string> = {}) =>
  ({ ...Object.fromEntries((s.inputs ?? []).map(i => [i.name, i.default])), ...values });

const resolvedSet = new WeakSet<SymbolDef>();
const cache = new WeakMap<SymbolDef, Map<string, SymbolDef>>();

/** Il simbolo è uno risolto (con le scelte di un dispositivo): per modificarlo o salvarlo serve quello di origine */
export const isResolvedSymbol = (s: SymbolDef) => resolvedSet.has(s);

/** Simbolo con le scelte risolte: le primitive e i punti la cui condizione vale, senza condizioni (in cache) */
export function resolveSymbol(base: SymbolDef, id: string): SymbolDef {
  if (!isVariableSymbol(base)) return base;
  let m = cache.get(base);
  if (!m) { m = new Map(); cache.set(base, m); }
  const key = id.indexOf('?') < 0 ? '' : id.slice(id.indexOf('?') + 1);
  const hit = m.get(key);
  if (hit) return hit;
  const values = inputValues(base, symbolValues(id));
  const strip = <T extends { when?: string }>(x: T): T => { const { when: _w, ...rest } = x; return rest as T; };
  const out: SymbolDef = {
    ...base,
    prims: base.prims.filter(p => !p.when || evalWhen(p.when, values)).map(strip),
    pins: base.pins.filter(p => !p.when || evalWhen(p.when, values)).map(strip),
  };
  resolvedSet.add(out);
  m.set(key, out);
  return out;
}
