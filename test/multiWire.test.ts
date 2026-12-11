// Linea multipolare (issue #2): fili paralleli da tutti i poli di un simbolo in un passo
import { describe, it, expect } from 'vitest';
import { emptyProject } from '../src/model/project';
import { multiWireGroup, multiWirePaths } from '../src/model/autoWire';
import type { Wire } from '../src/model/types';

async function store() {
  const { useStore } = await import('../src/model/store');
  const st = useStore.getState;
  const p = emptyProject();
  p.settings.autoConnect = false;
  st().loadProject(p);
  return st;
}
type St = Awaited<ReturnType<typeof store>>;
const page = (st: St) => st().project.pages[0];
const pts = (paths: { x: number; y: number }[][]) => paths.map(q => q.map(p => [p.x, p.y]));

describe('linea multipolare', () => {
  it('gruppo: i poli affiancati rivolti dalla stessa parte, dal polo cliccato; n limita i fili', async () => {
    const st = await store();
    st().placeSymbol('mcb3', { x: 40, y: 80 }, 0);
    const g = multiWireGroup(st().project, page(st), { x: 40.5, y: 80.5 }, 2)!;
    expect(g.map(q => q.p.x)).toEqual([40, 48, 56]);
    // Dall'ultimo polo il gruppo va verso gli altri
    expect(multiWireGroup(st().project, page(st), { x: 56, y: 80 }, 2)!.map(q => q.p.x)).toEqual([56, 48, 40]);
    expect(multiWireGroup(st().project, page(st), { x: 40, y: 80 }, 2, 2)!.map(q => q.p.x)).toEqual([40, 48]);
    expect(multiWireGroup(st().project, page(st), { x: 30, y: 60 }, 2)).toBeUndefined();
  });

  it('sulle sbarre L1, L2, L3: il polo 1 va alla sbarra più lontana', async () => {
    const st = await store();
    for (const y of [40, 48, 56]) st().addWire([{ x: 20, y }, { x: 100, y }]);
    st().placeSymbol('mcb3', { x: 40, y: 80 }, 0);
    const g = multiWireGroup(st().project, page(st), { x: 40, y: 80 }, 2)!;
    expect(pts(multiWirePaths(st().project, page(st), g, { x: 44, y: 30 }))).toEqual([
      [[40, 80], [40, 40]], [[48, 80], [48, 48]], [[56, 80], [56, 56]],
    ]);
  });

  it('senza sbarre i fili finiscono sulla linea del clic; si fermano sui poli di un altro simbolo', async () => {
    const st = await store();
    st().placeSymbol('mcb3', { x: 40, y: 40 }, 0);
    st().placeSymbol('mcb3', { x: 40, y: 80 }, 0);
    const g = multiWireGroup(st().project, page(st), { x: 40, y: 56 }, 2)!;
    expect(g.map(q => q.p.y)).toEqual([56, 56, 56]);
    expect(pts(multiWirePaths(st().project, page(st), g, { x: 48, y: 120 }))).toEqual([
      [[40, 56], [40, 80]], [[48, 56], [48, 80]], [[56, 56], [56, 80]],
    ]);
    const up = multiWireGroup(st().project, page(st), { x: 40, y: 40 }, 2)!;
    expect(pts(multiWirePaths(st().project, page(st), up, { x: 40, y: 20 }))).toEqual([
      [[40, 40], [40, 20]], [[48, 40], [48, 20]], [[56, 40], [56, 20]],
    ]);
    // Dietro ai poli: niente fili
    expect(multiWirePaths(st().project, page(st), up, { x: 40, y: 60 })).toEqual([]);
  });

  it('di lato: i fili girano a scalini senza incrociarsi', async () => {
    const st = await store();
    st().placeSymbol('mcb3', { x: 40, y: 80 }, 0);
    const g = multiWireGroup(st().project, page(st), { x: 40, y: 96 }, 2)!;
    expect(pts(multiWirePaths(st().project, page(st), g, { x: 100, y: 132 }))).toEqual([
      [[40, 96], [40, 132], [100, 132]], [[48, 96], [48, 124], [100, 124]], [[56, 96], [56, 116], [100, 116]],
    ]);
  });

  it('addWires: tutti i fili in un passo, un solo annulla', async () => {
    const st = await store();
    st().placeSymbol('mcb3', { x: 40, y: 80 }, 0);
    const g = multiWireGroup(st().project, page(st), { x: 40, y: 80 }, 2)!;
    st().addWires(multiWirePaths(st().project, page(st), g, { x: 40, y: 40 }));
    expect(page(st).elements.filter((e): e is Wire => e.kind === 'wire')).toHaveLength(3);
    st().undo();
    expect(page(st).elements.filter(e => e.kind === 'wire')).toHaveLength(0);
  });
});
