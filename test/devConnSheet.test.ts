import { describe, it, expect } from 'vitest';
import { EXAMPLES, buildExample } from '../src/model/examples';
import { devConnItems, devConnSheet } from '../src/model/devConnSheet';
import { updateList } from '../src/model/lists';

describe('schema di collegamento dei dispositivi', () => {
  const p = buildExample(EXAMPLES.find(e => e.id.startsWith('10'))!);
  it('una pagina per luogo', () => {
    expect(devConnItems(p)).toEqual(['BM', 'Q1']);
    updateList(p, 'devconn');
    expect(p.pages.filter(pg => pg.type === 'devconn').map(pg => pg.title)).toEqual(['Schema di collegamento +BM Bordo macchina', 'Schema di collegamento +Q1 Quadro elettrico']);
  });
  it('destinazioni: i punti degli altri dispositivi, con il luogo se è un altro', () => {
    const s = devConnSheet(p, 'BM')!;
    const s1 = s.rows.flat().find(d => d.tag === '303S1')!;
    expect(s1.pins.map(x => x.label)).toEqual(['13', '14']);
    expect(s1.pins[0].dest).toBe('+Q1-X3:1');
    expect(s1.pins[1].dest).toBe('+Q1-X3:2');
    expect(s.rows.flat().every(d => d.pins.every(x => !x.dest.includes(`-${d.tag}:`)))).toBe(true);
  });
});
