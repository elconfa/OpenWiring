import { describe, it, expect } from 'vitest';
import { exampleProject } from '../src/model/example';
import { selectPages } from '../src/io/pdfOptions';

describe('PDF', () => {
  const p = exampleProject();
  it('selezione delle pagine', () => {
    expect(selectPages(p, 'all').length).toBe(6);
    expect(selectPages(p, 'current', p.pages[1].id).map(x => x.name)).toEqual(['2']);
    expect(selectPages(p, '1-2, 4').map(x => x.name)).toEqual(['1', '2', '4']);
    expect(selectPages(p, '3').map(x => x.name)).toEqual(['3']);
  });
});

describe('tela condivisa durante l\'export', () => {
  it('le richieste di una tela ricevono la stessa, poi tutto torna come prima', async () => {
    const { shareCanvas } = await import('../src/io/pdfCanvas');
    const restore = shareCanvas();
    const a = document.createElement('canvas'), b = document.createElement('CANVAS');
    expect(a).toBe(b);
    expect(document.createElement('div').tagName).toBe('DIV');
    restore();
    expect(document.createElement('canvas')).not.toBe(a);
  });
});
