// Pagina indice del PDF (pdf.ts): un riassunto con l'inizio di ogni sezione (copertina, pagine di
// ogni quadro, legenda, morsettiere, liste…), su una o più pagine senza tagliare l'elenco.
// L'elenco completo delle pagine resta nelle pagine «Indice delle pagine» del progetto.
import { FRAME, PAGE_H, type Page, type Project } from '../model/types';
import { pageGroup, groupName } from '../model/pageOrder';
import { panelLabel } from '../model/network';
import { pagePanel } from './pdfOptions';

/** Righe dell'indice: titolo «Indice», una riga per sezione, poi titolo «Liste» e una riga per lista */
export type IndexItem = { kind: 'head' | 'page' | 'listHead' | 'list'; i: number; sheet: number; y: number };

/** Posizione di ogni riga dell'indice, su una o più pagine (la prima ha a destra le revisioni) */
export function indexLayout(nRows: number, nTables: number): { items: IndexItem[]; pages: number } {
  const top = FRAME.top + 22, bottom = PAGE_H - 20;
  const items: IndexItem[] = [];
  let sheet = 0, y = top;
  const put = (kind: IndexItem['kind'], i: number, h: number, before = 0) => {
    if (y + before > bottom && y > top) { sheet++; y = top; before = 0; }
    y += before;
    items.push({ kind, i, sheet, y });
    y += h;
  };
  put('head', 0, 8);
  for (let i = 0; i < nRows; i++) put('page', i, 6);
  if (nTables) { put('listHead', 0, 8, 4); for (let i = 0; i < nTables; i++) put('list', i, 6); }
  return { items, pages: sheet + 1 };
}

/** Sezione del PDF: pagine consecutive dello stesso quadro o dello stesso gruppo generato */
export interface IndexSection {
  /** Prima pagina della sezione */
  first: Page;
  /** Ultima pagina della sezione */
  last: Page;
  /** Quante pagine */
  count: number;
  /** Titolo da mostrare */
  title: string;
  /** Titolo scritto nel progetto (pagina, quadro, lista: si traduce col dizionario) o testo fisso di OpenWiring */
  own: boolean;
}

/**
 * Sezioni delle pagine esportate, nell'ordine: la copertina, le pagine di progetto divise per
 * quadro (Q1.1, Q1.2, BM, P1…), poi ogni gruppo di pagine generate (legenda, panoramiche PLC,
 * morsettiere, cavi, ogni lista). Una nuova sezione comincia quando cambia quadro o gruppo.
 */
export function indexSections(project: Project, pages: Page[]): IndexSection[] {
  const panels = project.panels ?? [];
  const keyOf = (pg: Page) => {
    if (pg.type === 'cover') return 'cover';
    const g = pageGroup(pg);
    return g ? `g:${g}` : `p:${pagePanel(project, pg)}`;
  };
  const out: IndexSection[] = [];
  let key = '';
  for (const pg of pages) {
    const k = keyOf(pg);
    const cur = out[out.length - 1];
    if (cur && k === key) { cur.last = pg; cur.count++; continue; }
    key = k;
    let title: string, own = true;
    if (k === 'cover') title = pg.title || 'Copertina';
    else if (k.startsWith('g:')) { title = groupName(k.slice(2)); own = k.startsWith('g:report:'); }
    else {
      const panel = panels.find(x => x.id === k.slice(2));
      if (panel) title = panelLabel(panel, panels);
      else { title = 'Pagine di progetto'; own = false; }
    }
    out.push({ first: pg, last: pg, count: 1, title, own });
  }
  return out;
}
