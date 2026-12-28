// Verifica dei dati di base degli articoli (come «Verifica dei dati di base degli articoli» di EPLAN):
// modelli funzione senza punti di connessione o con punti doppi, simboli e componenti dei set che non
// esistono, dati mancanti o fuori misura, doppioni. Lavora sulla libreria (anche sugli articoli leggeri del
// database: i campi controllati sono tutti nella parte leggera) e sugli articoli del progetto.
import type { Part, SymbolDef } from './types';
import { hasPrefix, prefixOf, oecMakerCode } from './partPrefix';
import { connectorType } from './connectorTypes';
import { tn, tx } from '../i18n/ui';

export type PartIssueLevel = 'error' | 'warn' | 'info';
export interface PartIssue { partNr: string; level: PartIssueLevel; code: string; msg: string }

/** Tipi di controllo, per il filtro della finestra */
export const PART_CHECKS: Record<string, string> = {
  functions: tn('Modello funzione'),
  symbol: tn('Simbolo'),
  kit: tn('Set di articoli'),
  cable: tn('Cavo'),
  data: tn('Dati mancanti'),
  values: tn('Valori fuori misura'),
  duplicates: tn('Doppioni'),
  docs: tn('Documenti'),
};

const MAX_MM = 5000, MAX_KG = 2000;
const onlyNumber = (v?: string) => !!v && /^\s*[\d.,]+\s*$/.test(v);
const norm = (s: string) => s.replace(/[\s._-]+/g, '').toLowerCase();

/** Controlla gli articoli; symbols: libreria dei simboli (per i simboli assegnati), se c'è */
export function checkParts(parts: Part[], symbols?: SymbolDef[]): PartIssue[] {
  const out: PartIssue[] = [];
  const add = (p: Part, level: PartIssueLevel, code: string, msg: string) => out.push({ partNr: p.partNr, level, code, msg });
  const byNr = new Map(parts.map(p => [p.partNr, p]));
  const symById = symbols ? new Map(symbols.map(s => [s.id, s])) : undefined;

  for (const p of parts) {
    const special = !!(p.cable || p.kit?.length || p.terminal || p.connectorType);
    // Modello funzione
    const fns = p.functionTemplates ?? [];
    if (!fns.length && !special) add(p, 'info', 'functions', tx('nessun modello funzione: sullo schema diventa una scatola nera senza punti di connessione'));
    const seen = new Map<string, number>();
    fns.forEach((f, i) => {
      const pins = f.connections.map(c => c.trim()).filter(Boolean);
      if (!pins.length) add(p, 'warn', 'functions', tx('funzione {0} «{1}» senza punti di connessione', i + 1, f.description || '—'));
      for (const c of pins) seen.set(c, (seen.get(c) ?? 0) + 1);
    });
    const twice = [...seen].filter(([, n]) => n > 1).map(([c]) => c);
    if (twice.length && !p.terminal) add(p, 'warn', 'functions', tx('punti di connessione ripetuti in più funzioni: {0}', twice.slice(0, 10).join(', ')));
    // Simbolo assegnato
    if (p.symbolId && symById) {
      const s = symById.get(p.symbolId);
      if (!s) add(p, 'error', 'symbol', tx('il simbolo assegnato «{0}» non è nella libreria dei simboli', p.symbolId));
      else if (fns.length) {
        const sym = new Set(s.pins.map(x => x.label.trim()).filter(Boolean));
        const miss = [...seen.keys()].filter(c => !sym.has(c));
        if (sym.size && miss.length === seen.size) add(p, 'info', 'symbol', tx('nessun punto di connessione dell\'articolo è nel simbolo «{0}» ({1})', s.name, [...sym].slice(0, 8).join(', ')));
      }
    }
    // Set di articoli
    for (const k of p.kit ?? []) {
      if (k.partNr === p.partNr) add(p, 'error', 'kit', tx('il set contiene l\'articolo stesso'));
      else if (!byNr.has(k.partNr) && !k.descr) add(p, 'warn', 'kit', tx('componente del set «{0}» non presente tra gli articoli', k.partNr));
      if (k.qty !== undefined && !(k.qty > 0)) add(p, 'error', 'kit', tx('quantità non valida per «{0}» nel set', k.partNr));
    }
    // Cavo e connettore
    if (p.cable) {
      if (!p.cable.conductors.length) add(p, 'error', 'cable', tx('cavo senza conduttori'));
      const dup = p.cable.conductors.filter((c, i, a) => a.indexOf(c) !== i);
      if (dup.length) add(p, 'warn', 'cable', tx('conduttori con lo stesso nome: {0}', [...new Set(dup)].join(', ')));
      if (!p.cable.cross) add(p, 'info', 'cable', tx('cavo senza sezione'));
    }
    if (p.connectorType && !connectorType(p.connectorType)) add(p, 'info', 'cable', tx('tipo di connettore «{0}» non nel catalogo incluso', p.connectorType));
    if (p.terminal && !(p.terminal.levels >= 1 && p.terminal.levels <= 3)) add(p, 'error', 'functions', tx('morsetto con {0} piani (ammessi 1–3)', p.terminal.levels));
    // Dati mancanti
    if (!p.manufacturer?.trim()) add(p, 'warn', 'data', tx('costruttore mancante'));
    if (!p.descr1?.trim() && !p.descr2?.trim()) add(p, 'warn', 'data', tx('descrizione mancante'));
    if (!p.typeNr?.trim() && !p.orderNr?.trim()) add(p, 'info', 'data', tx('né numero tipo né numero d\'ordine'));
    if (p.manufacturer?.trim() && !hasPrefix(p.partNr)) add(p, 'info', 'data', tx('codice senza il prefisso del produttore (es. SIE., ABB.)'));
    else {
      // Regole di OpenECraft per i produttori che conoscono: prefisso = loro codice, poi il numero d'ordine
      const code = oecMakerCode(p.manufacturer);
      const pre = prefixOf(p.partNr), rest = p.partNr.trim().slice(pre.length + 1), order = (p.orderNr ?? '').replace(/\s+/g, '');
      if (code && pre.toUpperCase() !== code.toUpperCase()) add(p, 'info', 'data', tx('in OpenECraft il prefisso di {0} è «{1}.»', p.manufacturer!.trim(), code));
      else if (code && order && rest !== order) add(p, 'info', 'data', tx('in OpenECraft il codice è prefisso e numero d\'ordine: «{0}.{1}»', code, order));
    }
    if (!p.cable && !p.kit?.length && !(p.width && p.height)) add(p, 'info', 'data', tx('misure mancanti: servono per il layout del quadro'));
    // Valori fuori misura
    for (const [k, v, max] of [[tn('larghezza'), p.width, MAX_MM], [tn('altezza'), p.height, MAX_MM], [tn('profondità'), p.depth, MAX_MM], [tn('peso'), p.weight, MAX_KG]] as const) {
      if (v === undefined) continue;
      if (!Number.isFinite(v) || v < 0) add(p, 'error', 'values', tx('{0} non valida: {1}', tx(k), v));
      else if (v > max) add(p, 'warn', 'values', tx('{0} molto grande: {1} (controllare l\'unità)', tx(k), v));
    }
    if (p.price !== undefined && (!Number.isFinite(p.price) || p.price < 0)) add(p, 'error', 'values', tx('prezzo non valido: {0}', p.price));
    if (p.powerLoss !== undefined && (!Number.isFinite(p.powerLoss) || p.powerLoss < 0)) add(p, 'error', 'values', tx('potenza dissipata non valida: {0}', p.powerLoss));
    for (const [k, v] of [[tn('tensione'), p.voltage], [tn('corrente'), p.current], [tn('potenza'), p.power]] as const)
      if (onlyNumber(v)) add(p, 'info', 'values', tx('{0} senza unità: «{1}»', tx(k), v!.trim()));
    // Documenti
    for (const d of p.docs ?? []) if (!d.path?.trim()) add(p, 'warn', 'docs', tx('documento «{0}» senza file né indirizzo', d.name || '—'));
  }

  // Doppioni: codici uguali a parte maiuscole, spazi e segni; stesso costruttore e numero d'ordine
  const groups = (key: (p: Part) => string | undefined) => {
    const m = new Map<string, Part[]>();
    for (const p of parts) { const k = key(p); if (k) m.set(k, [...(m.get(k) ?? []), p]); }
    return [...m.values()].filter(g => g.length > 1);
  };
  for (const g of groups(p => norm(p.partNr)))
    for (const p of g) add(p, 'warn', 'duplicates', tx('codice quasi uguale a {0}', g.filter(x => x !== p).map(x => x.partNr).join(', ')));
  for (const g of groups(p => (p.orderNr?.trim() && p.manufacturer?.trim() ? `${p.manufacturer.trim().toLowerCase()}|${norm(p.orderNr)}` : undefined)))
    if (new Set(g.map(p => norm(p.partNr))).size > 1)
      for (const p of g) add(p, 'warn', 'duplicates', tx('stesso costruttore e numero d\'ordine di {0}', g.filter(x => x !== p).map(x => x.partNr).join(', ')));

  const rank = { error: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level] || a.partNr.localeCompare(b.partNr));
}
