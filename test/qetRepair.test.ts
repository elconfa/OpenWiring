import { describe, it, expect } from 'vitest';
import { parseQetXml } from '../src/io/qet';
import { repairQetFills } from '../src/io/qetRepair';
import type { SymbolDef } from '../src/model/types';

// Elemento scritto per il test nel formato QElectroTech: un riquadro bianco (copre le linee dietro) e un punto nero
const ELMT = `<definition type="element" link_type="simple" width="40" height="40" hotspot_x="20" hotspot_y="20">
  <names><name lang="it">Prova</name></names>
  <description>
    <rect x="-10" y="-10" width="20" height="20" style="line-style:normal;line-weight:normal;filling:white;color:black"/>
    <rect x="-12" y="-12" width="4" height="4" style="line-style:normal;line-weight:normal;filling:hor;color:black"/>
    <circle x="-2" y="-2" diameter="4" style="line-style:normal;line-weight:normal;filling:black;color:black"/>
    <terminal x="0" y="-20" orientation="n"/>
  </description>
</definition>`;

describe('riempimenti di QElectroTech', () => {
  it('pieno solo il nero: bianco e tratteggio restano vuoti', () => {
    const [s] = parseQetXml(ELMT, 'prova.elmt');
    expect(s.prims.map(p => !!(p as { fill?: boolean }).fill)).toEqual([false, false, true]);
  });
  it('ripara i simboli importati prima, non quelli cambiati a mano', () => {
    const [orig] = parseQetXml(ELMT, 'prova.elmt');
    const old: SymbolDef = { ...orig, id: 'user:1', prims: orig.prims.map(p => ({ ...p, fill: true })) as SymbolDef['prims'] };
    const edited: SymbolDef = { ...old, id: 'user:2', prims: [...old.prims, { t: 'line', x1: 0, y1: 0, x2: 4, y2: 0 }] };
    const r = repairQetFills([old, edited], [orig]);
    expect(r.fixed.map(s => s.id)).toEqual(['user:1']);
    expect(r.fixed[0].prims.map(p => !!(p as { fill?: boolean }).fill)).toEqual([false, false, true]);
    expect(r.unmatched.map(s => s.id)).toEqual(['user:2']);
  });
});
