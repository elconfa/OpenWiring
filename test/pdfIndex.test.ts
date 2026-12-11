// Pagina indice del PDF: continua su più pagine (prima si fermava a metà elenco alla fine della prima)
import { describe, expect, it } from 'vitest';
import { indexLayout, indexSections } from '../src/io/pdfIndex';
import { exampleProject } from '../src/model/example';
import type { Page } from '../src/model/types';

describe('indice del PDF', () => {
  it('poche pagine: una pagina; tante: più pagine, ogni riga una volta e dentro il foglio', () => {
    expect(indexLayout(10, 2).pages).toBe(1);
    const l = indexLayout(120, 5);
    expect(l.pages).toBeGreaterThan(2);
    expect(l.items.filter(x => x.kind === 'page').map(x => x.i)).toEqual(Array.from({ length: 120 }, (_, i) => i));
    expect(l.items.filter(x => x.kind === 'list').length).toBe(5);
    expect(Math.max(...l.items.map(x => x.y))).toBeLessThan(297 - 15);
    expect(Math.max(...l.items.map(x => x.sheet))).toBe(l.pages - 1);
  });

  it('riassunto: una riga per l\'inizio di ogni sezione (copertina, quadri, legenda, morsettiere, liste)', () => {
    const p = exampleProject();
    p.panels = [{ id: 'q1', code: 'Q1.1', name: 'Quadro Q1.1' }, { id: 'bm', code: 'BM', name: 'Bordo macchina' }] as typeof p.panels;
    const base = p.pages.find(pg => pg.type === 'multiline')!;
    const pg = (name: string, extra: Partial<Page>): Page => ({ ...base, id: name, name, title: name, elements: [], ...extra } as Page);
    const pages = [
      pg('0', { type: 'cover', title: 'Copertina', panelId: undefined }),
      pg('LEG.1', { type: 'report', report: 'Legenda simboli', panelId: undefined }), pg('LEG.2', { type: 'report', report: 'Legenda simboli', panelId: undefined }),
      pg('1', { panelId: 'q1' }), pg('2', { panelId: 'q1' }), pg('3', { panelId: 'q1' }),
      pg('4801', { panelId: 'bm' }),
      pg('MOR.1', { type: 'strip', panelId: undefined }), pg('MOR.2', { type: 'strip', panelId: undefined }),
      pg('LST.1', { type: 'report', report: 'Distinta materiali', panelId: undefined }),
      pg('LST.4', { type: 'report', report: 'Lista morsetti', panelId: undefined }),
    ];
    const s = indexSections(p, pages);
    expect(s.map(x => x.first.name)).toEqual(['0', 'LEG.1', '1', '4801', 'MOR.1', 'LST.1', 'LST.4']);
    expect(s.map(x => x.count)).toEqual([1, 2, 3, 1, 2, 1, 1]);
    expect(s[2].title).toContain('+Q1.1');
    expect(s[2].last.name).toBe('3');
    expect(s[3].title).toContain('Bordo macchina');
    expect(s[5].title).toBe('Distinta materiali');
  });
});
