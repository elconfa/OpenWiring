// Morsettiera disegnata con la tabella di cablaggio (punto 185): piani nello stesso corpo, ponticelli,
// separatori, tabella e blocco nella pagina (anche dal formato testo)
import { describe, it, expect } from 'vitest';
import { emptyProject } from '../src/model/project';
import type { BlockItem, Part } from '../src/model/types';
import { stripBlockDrawing } from '../src/model/stripBlock';
import { blockBox } from '../src/model/voltages';

const part: Part = { partNr: 'WEI.ZDK', typeNr: 'ZDK 2.5', manufacturer: 'Weidmüller', descr1: 'Morsetto a 2 piani', functionTemplates: [], attrs: {} };

describe('morsettiera disegnata', () => {
  it('corpi, piani, ponticelli, separatori e tabella', async () => {
    const { useStore } = await import('../src/model/store');
    const st = useStore.getState;
    st().loadProject(emptyProject());
    useStore.setState({ library: [part] });
    const ids = ['X1:1A', 'X1:1B', 'X1:2', 'X1:3'].map((tag, i) => { const e = st().placeSymbol('terminal', { x: 40 + i * 8, y: 40 }, 0)!; st().updateElement(e.id, { tag }); return e.id; });
    st().assignPart([ids[0]], 'WEI.ZDK');
    st().addJumper('X1', ['2', '3'], 'comb');
    st().toggleSeparator('X1', '2');
    const p = st().project;
    const d = stripBlockDrawing(p, 'X1', [part]);
    const texts = d.texts.map(t => t.s);
    // Tre morsetti fisici (1 a due piani), ognuno con il numero nel cerchio
    expect(['1A', '1B', '2', '3'].every(n => texts.includes(n))).toBe(true);
    // Tabella: intestazione, piani 1/2 e 2/2, tipo dell'articolo una volta per morsetto
    expect(texts).toEqual(expect.arrayContaining(['NumI', 'NumM', 'NumO', 'Tipo', 'Piano', 'Sez.', '1/2', '2/2', 'ZDK 2.5']));
    expect(texts.filter(t => t === 'ZDK 2.5')).toHaveLength(1);
    expect(d.texts.find(t => t.s === 'NumI')?.tr).toBe(true);
    // Ponticello: barra e un quadratino pieno per morsetto; separatore: linea spessa
    expect(d.rects.filter(r => r.fill && r.w === 1.6)).toHaveLength(2);
    expect(d.lines.some(l => l.w === 0.9)).toBe(true);
    expect(d.w).toBeGreaterThan(100);
    // Senza tabella il blocco è più stretto
    expect(stripBlockDrawing(p, 'X1', [part], undefined, { table: false }).w).toBeLessThan(d.w);
    const b: BlockItem = { kind: 'block', id: 'b1', x: 10, y: 20, block: 'strip', strip: 'X1' };
    const box = blockBox(p, b);
    expect([box.x0, box.y0]).toEqual([10, 20]);
    expect(box.x1 - box.x0).toBeCloseTo(stripBlockDrawing(p, 'X1').w);
  });
});

import { importPagesText, pagesToText } from '../src/model/textFormat';
describe('blocco della morsettiera nel formato testo', () => {
  it('si scrive e si rilegge', () => {
    const p = emptyProject();
    const r = importPagesText(p, `pagina 1 "Schema"\n  simbolo terminal -X2:1 @40,40\n  blocco morsettiera @40,120 -X2 senzatabella\n`);
    expect(r.errors).toEqual([]);
    expect(pagesToText(p)).toContain('blocco morsettiera @40,120 -X2 senzatabella');
  });
});
