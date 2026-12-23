import { describe, it, expect } from 'vitest';
import { exampleProject } from '../src/model/example';
import { derive } from '../src/model/derive';

describe('codice d\'ordine sull\'immagine dei contatti', () => {
  const coilOf = (p: ReturnType<typeof exampleProject>) => p.pages.flatMap(pg => pg.elements.map(e => ({ e, pg }))).find(x => x.e.kind === 'symbol' && x.e.symbolId === 'coil')!;
  it('spento di serie: nessun codice', () => {
    const p = exampleProject();
    const { e, pg } = coilOf(p);
    expect(derive(p).pages.get(pg.id)!.contactOrder?.get(e.id)).toBeUndefined();
  });
  it('acceso: il codice d\'ordine della bobina', () => {
    const p = exampleProject();
    p.settings.contactImageOrder = true;
    const { e, pg } = coilOf(p);
    expect(derive(p).pages.get(pg.id)!.contactOrder?.get(e.id)).toBe('CT0924DC');
  });
});
