// Differenze tra due versioni di un simbolo, cartiglio o articolo (la propria e quella della libreria della
// comunità, o due versioni dello stesso file): campo per campo, con la grafica riassunta (elementi aggiunti,
// tolti e cambiati). Uguale nell'idea a scripts/diff.mjs del repository, che scrive le differenze nelle pull request.
import { tn } from '../i18n/ui';

export interface FieldChange {
  /** Campo (es. "descr1", "docs[0].path") */
  path: string;
  label: string;
  before?: string;
  after?: string;
}

/** Nomi dei campi da mostrare */
const LABELS: Record<string, string> = {
  partNr: tn('Codice articolo'), typeNr: tn('Tipo'), orderNr: tn('Numero d\'ordine'), manufacturer: tn('Costruttore'),
  descr1: tn('Descrizione'), descr2: tn('Descrizione 2'), productGroup: tn('Gruppo prodotto'), subGroup: tn('Sottogruppo'), voltage: tn('Tensione'), current: tn('Corrente'), power: tn('Potenza'), width: tn('Larghezza'),
  height: tn('Altezza'), depth: tn('Profondità'), weight: tn('Peso'), powerLoss: tn('Potenza dissipata'), symbolId: tn('Simbolo'),
  functionTemplates: tn('Modello funzione'), cable: tn('Cavo'), kit: tn('Set di articoli'), connectorType: tn('Tipo di connettore'),
  terminal: tn('Morsetto'), docs: tn('Documenti'), name: tn('Nome'), description: tn('Descrizione'), letter: tn('Lettera di sigla'),
  role: tn('Ruolo'), func: tn('Funzione'), keywords: tn('Parole chiave'), maker: tn('Produttore'), series: tn('Serie'),
  datasheet: tn('Scheda tecnica (link)'), prims: tn('Grafica'), pins: tn('Punti di connessione'), fields: tn('Testi del componente'),
  iec60617: 'IEC 60617', tagPos: tn('Posizione della sigla'), category: tn('Categoria'), community: tn('Libreria della comunità'),
};
/** Campi che non contano: dati locali o della comunità */
const SKIP = new Set(['id', 'format', 'version', 'community', 'category', 'source', 'modified', 'textDef', 'aliases', 'replaces', 'builtin', 'lite', 'attrs', 'picture']);
/** Elenchi lunghi: si conta quanti elementi sono cambiati invece di elencarli */
const SUMMARY = new Set(['prims', 'pins', 'fields', 'layers']);

function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${stable(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

const show = (v: unknown): string | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v) && v.every(x => typeof x !== 'object')) return v.join(', ');
  const s = stable(v);
  return s.length > 160 ? `${s.slice(0, 157)}…` : s;
};

const labelOf = (path: string) => {
  const root = path.replace(/[[.].*$/, '');
  const base = LABELS[root] ?? root;
  return path === root ? base : `${base} ${path.slice(root.length)}`;
};

function walk(a: unknown, b: unknown, path: string, out: FieldChange[]) {
  if (stable(a) === stable(b)) return;
  const root = path.replace(/[[.].*$/, '');
  if (SUMMARY.has(root) && path === root) {
    const x = Array.isArray(a) ? a : [], y = Array.isArray(b) ? b : [];
    const xs = new Set(x.map(stable)), ys = new Set(y.map(stable));
    const added = y.filter(e => !xs.has(stable(e))).length, removed = x.filter(e => !ys.has(stable(e))).length;
    out.push({ path, label: labelOf(path), before: `${x.length}`, after: `${y.length} (+${added} −${removed})` });
    return;
  }
  const obj = (v: unknown) => !!v && typeof v === 'object';
  if (Array.isArray(a) && Array.isArray(b) && (a.some(obj) || b.some(obj))) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) walk(a[i], b[i], `${path}[${i}]`, out);
    return;
  }
  if (obj(a) && obj(b) && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = a as Record<string, unknown>, kb = b as Record<string, unknown>;
    for (const k of [...new Set([...Object.keys(ka), ...Object.keys(kb)])].sort()) walk(ka[k], kb[k], `${path}.${k}`, out);
    return;
  }
  out.push({ path, label: labelOf(path), before: show(a), after: show(b) });
}

/** Differenze da a (prima) a b (dopo), senza i dati locali o della comunità */
export function diffItems(a: Record<string, unknown>, b: Record<string, unknown>): FieldChange[] {
  const out: FieldChange[] = [];
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !SKIP.has(k));
  const order = Object.keys(LABELS);
  keys.sort((x, y) => (order.indexOf(x) + 1 || 999) - (order.indexOf(y) + 1 || 999) || x.localeCompare(y));
  for (const k of keys) walk(a[k], b[k], k, out);
  return out;
}
