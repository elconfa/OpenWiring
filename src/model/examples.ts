// Progetti d'esempio: file in formato testo delle pagine nella cartella examples/ del repository
// (uno per esempio, dal circuito più semplice al quadro completo). Aprendone uno il programma lo
// costruisce come farebbe «Applica al progetto» e aggiunge copertina, indice e pagine generate.
// Righe di commento lette qui:  # Livello: base|intermedio|avanzato   # Liste: Lista I/O PLC, Distinta materiali
import type { Project } from './types';
import { emptyProject } from './project';
import { importPagesText } from './textFormat';
import { addCoverPage } from './templates';
import { updateList, reportKey } from './lists';
import { INDEX_TITLE } from './reports';

const files = import.meta.glob('../../examples/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export type ExampleLevel = 'base' | 'intermedio' | 'avanzato';

export interface ExampleInfo {
  /** Nome del file senza estensione (es. 01-lampada-autoritenuta) */
  id: string;
  title: string;
  description: string;
  level: ExampleLevel;
  text: string;
}

const attr = (line: string, name: string) => line.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? '';

function info(path: string, text: string): ExampleInfo {
  const head = text.split(/\r?\n/).find(l => /^progetto\b/.test(l)) ?? '';
  const level = (text.match(/^#\s*Livello:\s*(\w+)/im)?.[1].toLowerCase() ?? 'base') as ExampleLevel;
  const id = path.replace(/^.*\//, '').replace(/\.txt$/, '');
  return { id, title: attr(head, 'nome') || id, description: attr(head, 'descr'), level, text };
}

/** Gli esempi in ordine di numero */
export const EXAMPLES: ExampleInfo[] = Object.entries(files)
  .map(([path, text]) => info(path, text))
  .sort((a, b) => a.id.localeCompare(b.id));

/** Costruisce il progetto dell'esempio; un errore nel testo è un errore del programma (lo controllano i test) */
export function buildExample(e: ExampleInfo): Project {
  const p = emptyProject();
  const r = importPagesText(p, e.text);
  if (r.errors.length) throw new Error(`${e.id}: ${r.errors.map(x => `riga ${x.line}: ${x.msg}`).join('; ')}`);
  // La pagina vuota di partenza non serve se il testo porta le sue pagine
  if (!r.added.includes('1')) p.pages = p.pages.filter(x => x.name !== '1' || x.elements.length);
  p.info.date = '';
  addCoverPage(p);
  const reports = (e.text.match(/^#\s*Liste:\s*(.+)$/im)?.[1] ?? '').split(',').map(s => s.trim()).filter(Boolean);
  for (const key of ['plc', 'strip', 'cable', 'connector', ...reports.map(reportKey), reportKey(INDEX_TITLE)]) updateList(p, key);
  return p;
}
