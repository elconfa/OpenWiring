import { describe, it, expect } from 'vitest';
import { columnCells, columnTextAt } from '../src/model/columnTexts';
import { importPagesText, pagesToText } from '../src/model/textFormat';
import { emptyProject } from '../src/model/project';
import { deviceReport } from '../src/model/reports';

describe('testi di funzione delle colonne', () => {
  it('colonne vicine con lo stesso testo diventano una cella', () => {
    expect(columnCells(['Emergenza', 'Emergenza', '', 'Tempo', 'Emergenza'], 5)).toEqual([
      { from: 0, to: 1, text: 'Emergenza' }, { from: 2, to: 2, text: '' }, { from: 3, to: 3, text: 'Tempo' }, { from: 4, to: 4, text: 'Emergenza' },
    ]);
  });
  it('formato testo: si scrivono e si rileggono, e fanno da descrizione nella lista dispositivi', () => {
    const p = emptyProject();
    const r = importPagesText(p, `pagina 1 "Prova"\n  colonne 2="Arresto di emergenza" 3="Arresto di emergenza" posizione=sotto\n  simbolo estop -1S1 @60,40\n`);
    expect(r.errors).toEqual([]);
    const pg = p.pages.find(x => x.name === '1')!;
    expect(pg.columnTexts).toEqual(['', 'Arresto di emergenza', 'Arresto di emergenza']);
    expect(pg.columnTextsBottom).toBe(true);
    expect(columnTextAt(pg, 60)).toBe('Arresto di emergenza');
    expect(pagesToText(p)).toContain('colonne 2="Arresto di emergenza" 3="Arresto di emergenza" posizione=sotto');
    const row = deviceReport(p).rows.find(x => x[0] === '-1S1')!;
    expect(row[1]).toBe('Arresto di emergenza');
    // Riscritta senza la riga colonne, la pagina li perde
    importPagesText(p, `pagina 1 "Prova"\n  simbolo estop -1S1 @60,40\n`);
    expect(p.pages.find(x => x.name === '1')!.columnTexts).toBeUndefined();
  });
});
