import { describe, it, expect } from 'vitest';
import { emptyProject } from '../src/model/store';
import { coverAvailable, coverBlocksFromFixed, coverFixedDrawings, coverLines, coverPartDrawing, coverRowsOf, coverUsesBlocks } from '../src/model/cover';
import { blockBox } from '../src/model/voltages';
import { stripRowsPer } from '../src/model/terminals';

describe('copertina personalizzata', () => {
  it('righe di serie: i cinque dati del progetto; i campi del cartiglio solo se scelti', () => {
    const p = emptyProject();
    p.info.customer = 'ACME';
    p.titleBlock = { fields: [{ label: 'Commessa', value: '1234' }] };
    const l = coverLines(p);
    expect(l.map(x => x.key)).toEqual(['customer', 'drawingNr', 'revision', 'date', 'author']);
    expect(l.find(x => x.key === 'customer')!.value).toBe('ACME');
    expect(coverAvailable(p).map(x => x.key)).toContain('tb:Commessa');
    expect(coverAvailable(p).map(x => x.key)).not.toContain('customer');
  });
  it('cambiando cartiglio non compaiono righe nuove; quelle scelte restano se il campo ha lo stesso nome', () => {
    const p = emptyProject();
    p.titleBlock = { fields: [{ label: 'Commessa', value: '1234' }] };
    p.settings.cover = { rows: [{ key: 'customer' }, { key: 'tb:Commessa' }] };
    p.titleBlock = { fields: [{ label: 'Controllato', value: '' }, { label: 'Norma', value: '' }, { label: 'Commessa', value: '99' }] };
    expect(coverLines(p).map(x => [x.key, x.value])).toEqual([['customer', ''], ['tb:Commessa', '99']]);
    p.titleBlock = { fields: [{ label: 'Funzione', value: '' }] };
    expect(coverLines(p).map(x => x.key)).toEqual(['customer']);
  });
  it('le righe nascoste delle versioni precedenti spariscono, le vecchie chiavi tb:<n> valgono ancora', () => {
    const p = emptyProject();
    p.titleBlock = { fields: [{ label: 'Controllato', value: 'MC' }, { label: 'Norma', value: 'EN 60204' }] };
    p.settings.cover = { rows: [{ key: 'tb:0', hidden: true }, { key: 'tb:1' }] };
    expect(coverLines(p).map(x => x.label)).toEqual(['Norma']);
    expect(coverAvailable(p).map(x => x.key)).toContain('tb:Controllato');
    expect(coverAvailable(p).map(x => x.key)).not.toContain('tb:Norma');
  });
  it('ordine, nomi e righe libere restano dopo il salvataggio; una riga tolta non torna', () => {
    const p = emptyProject();
    p.info.author = 'MC';
    let l = coverLines(p);
    l = [l[4], ...l.slice(0, 4)];
    l[0] = { ...l[0], label: 'Progettista', custom: true };
    l.splice(1, 1);
    l.push({ key: 'free:x', label: 'Tensione', value: '400 V', custom: true, free: true });
    p.settings.cover = { rows: coverRowsOf(l) };
    const shown = coverLines(p);
    expect(shown[0]).toMatchObject({ key: 'author', label: 'Progettista', value: 'MC' });
    expect(shown.map(x => x.key)).not.toContain('customer');
    expect(shown[shown.length - 1]).toMatchObject({ label: 'Tensione', value: '400 V', free: true });
  });
  it('a blocchi: ogni parte diventa un blocco dove stava, con lo stesso disegno', () => {
    const p = emptyProject();
    const fixed = coverFixedDrawings(p);
    const blocks = coverBlocksFromFixed(p, (() => { let n = 0; return () => `b${n++}`; })());
    // Senza logo nel cartiglio: nome, dati, revisioni e firme
    expect(blocks.map(b => b.part)).toEqual(['title', 'data', 'revisions', 'signatures']);
    blocks.forEach((b, i) => expect(coverPartDrawing(p, b.part!, b)).toEqual(fixed[i]));
    expect(blockBox(p, blocks[1]).y0).toBe(blocks[1].y);
    p.settings.cover = { blocks: true };
    expect(coverUsesBlocks(p)).toBe(true);
  });
  it('righe della morsettiera più alte: meno morsetti per foglio', () => {
    const p = emptyProject();
    expect(stripRowsPer(p)).toBe(40);
    p.settings.stripStyle = { rowH: 6 };
    expect(stripRowsPer(p)).toBe(32);
  });
});
