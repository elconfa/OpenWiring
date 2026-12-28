// Verifica dei dati di base degli articoli (punto 9.3 delle funzioni EPLAN)
import { describe, it, expect } from 'vitest';
import { checkParts } from '../src/model/partCheck';
import type { Part, SymbolDef } from '../src/model/types';

const P = (o: Partial<Part>): Part => ({ partNr: 'SIE.X', manufacturer: 'Siemens', descr1: 'd', typeNr: 'X', width: 10, height: 10, functionTemplates: [{ pos: 1, description: 'Bobina', connections: ['A1', 'A2'] }], attrs: {}, ...o });
const codes = (parts: Part[], sym?: SymbolDef[]) => checkParts(parts, sym).map(i => `${i.level}:${i.code}:${i.partNr}`);

describe('verifica articoli', () => {
  it('articolo completo: nessuna segnalazione', () => expect(codes([P({})])).toEqual([]));
  it('modello funzione', () => {
    expect(codes([P({ functionTemplates: [] })])).toEqual(['info:functions:SIE.X']);
    expect(codes([P({ functionTemplates: [{ pos: 1, description: 'NA', connections: [] }] })])).toEqual(['warn:functions:SIE.X']);
    expect(codes([P({ functionTemplates: [{ pos: 1, description: 'NA', connections: ['13', '14'] }, { pos: 2, description: 'NA', connections: ['13', '24'] }] })])).toEqual(['warn:functions:SIE.X']);
  });
  it('simbolo, set, cavo', () => {
    const sym = [{ id: 's1', name: 'Bobina', pins: [{ id: 'a', x: 0, y: 0, dir: 'up', label: '1' }] }] as unknown as SymbolDef[];
    expect(codes([P({ symbolId: 'manca' })], sym)).toEqual(['error:symbol:SIE.X']);
    expect(codes([P({ symbolId: 's1' })], sym)).toEqual(['info:symbol:SIE.X']);
    expect(codes([P({ kit: [{ partNr: 'SIE.X' }, { partNr: 'SIE.Y', qty: 0 }] })])).toEqual(['error:kit:SIE.X', 'error:kit:SIE.X', 'warn:kit:SIE.X']);
    expect(codes([P({ functionTemplates: [], cable: { marking: 'numbers', conductors: [] } })])).toEqual(['error:cable:SIE.X', 'info:cable:SIE.X']);
  });
  it('dati, valori, doppioni', () => {
    expect(codes([P({ manufacturer: '', descr1: '' })])).toEqual(['warn:data:SIE.X', 'warn:data:SIE.X']);
    expect(codes([P({ width: -1, weight: 5000, voltage: '24' })])).toEqual(['error:values:SIE.X', 'warn:values:SIE.X', 'info:values:SIE.X']);
    expect(codes([P({ partNr: 'X1', manufacturer: '' })]).filter(c => c.includes('data'))).toEqual(['warn:data:X1']);
    expect(codes([P({ partNr: 'SIE.3RT-2015' }), P({ partNr: 'SIE.3RT2015' })])).toEqual(['warn:duplicates:SIE.3RT-2015', 'warn:duplicates:SIE.3RT2015']);
    expect(codes([P({ partNr: 'SIE.A', orderNr: '3RT2015' }), P({ partNr: 'SIE.B', orderNr: '3RT 2015' })])).toEqual(['warn:duplicates:SIE.A', 'warn:duplicates:SIE.B', 'info:data:SIE.A', 'info:data:SIE.B']);
    // Regola di OpenECraft: prefisso del produttore e numero d'ordine
    const msg = (p: Partial<Part>) => checkParts([P(p)]).map(i => i.msg);
    expect(msg({ partNr: 'SCH.A9F79325', manufacturer: 'Schneider Electric', orderNr: 'A9F79325' })).toContain('in OpenECraft il prefisso di Schneider Electric è «SE.»');
    expect(msg({ partNr: 'SIE.3RT2015', orderNr: '3RT2015' }).some(t => t.includes('OpenECraft'))).toBe(false);
  });
});
