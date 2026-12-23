import { describe, it, expect } from 'vitest';
import { EXAMPLES, buildExample } from '../src/model/examples';
import { checkProject } from '../src/model/checks';

describe('progetti d\'esempio', () => {
  it('ci sono i dieci esempi, numerati', () => {
    expect(EXAMPLES.length).toBe(10);
    EXAMPLES.forEach((e, i) => expect(e.id.startsWith(String(i + 1).padStart(2, '0'))).toBe(true));
  });
  for (const e of EXAMPLES) {
    it(`${e.id}: si costruisce e passa la verifica senza errori né avvisi`, () => {
      const p = buildExample(e);
      expect(p.pages.some(pg => pg.type === 'cover')).toBe(true);
      const issues = checkProject(p).filter(i => i.level !== 'info').map(i => `${i.level} ${i.kind}: ${i.msg} ${i.loc ?? ''}`);
      expect(issues).toEqual([]);
    });
  }
});
