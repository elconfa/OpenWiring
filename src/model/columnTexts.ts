// Testi di funzione delle colonne: una fascia in alto o in basso nell'area di disegno con un testo
// per colonna della pagina («Arresto di emergenza», «Ritardo», …). Colonne vicine con lo stesso
// testo diventano una cella sola. Il testo della colonna fa da descrizione ai dispositivi che non ne
// hanno una propria (liste).
import type { Page } from './types';
import { FRAME, COLUMNS } from './types';

/** Altezza della fascia dei testi delle colonne (mm) */
export const COLUMN_BAND = 5;

export interface ColumnCell { from: number; to: number; text: string }

/** Celle della fascia: colonne vicine con lo stesso testo unite (indici da 0) */
export function columnCells(texts: string[] | undefined, n = COLUMNS): ColumnCell[] {
  const t = Array.from({ length: n }, (_, i) => (texts?.[i] ?? '').trim());
  const out: ColumnCell[] = [];
  for (let i = 0; i < n; i++) {
    const last = out[out.length - 1];
    if (last && t[i] && last.text === t[i] && last.to === i - 1) last.to = i;
    else out.push({ from: i, to: i, text: t[i] });
  }
  return out;
}

export const hasColumnTexts = (pg: Pick<Page, 'columnTexts'>) => !!pg.columnTexts?.some(t => t.trim());

/** Testo della colonna in cui cade x (vuoto se la pagina non ha testi lì) */
export function columnTextAt(pg: Pick<Page, 'columnTexts'>, x: number): string {
  if (!hasColumnTexts(pg)) return '';
  const colW = (FRAME.right - FRAME.left) / COLUMNS;
  const i = Math.min(COLUMNS - 1, Math.max(0, Math.floor((x - FRAME.left) / colW)));
  return pg.columnTexts?.[i]?.trim() ?? '';
}
