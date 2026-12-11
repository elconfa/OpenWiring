// Libreria dei simboli con tanti simboli: ricerca anche negli articoli collegati, produttori, ordine,
// controllo della libreria; i dati per la ricerca non cambiano l'impronta del disegno
import { describe, it, expect } from 'vitest';
import type { Part, SymbolDef } from '../src/model/types';
import { linkedParts, orderSymbols, partsBySymbol, symbolMakers, symbolSearchText, usedCount } from '../src/model/symbolSearch';
import { checkLibrary } from '../src/model/libraryCheck';
import { symbolPrint } from '../src/model/symbolSync';
import { canonicalHash } from '../src/model/community';

const sym = (id: string, over: Partial<SymbolDef> = {}): SymbolDef => ({
  id, name: `Simbolo ${id}`, category: 'Prove', letter: 'K', role: 'single', func: 'contattore',
  prims: [{ t: 'rect', x: 0, y: 0, w: 10, h: 10 }], pins: [{ id: '1', x: 0, y: 0, dir: 'up', label: 'A1' }], description: 'descr', ...over,
});
const part = (partNr: string, symbolId: string, manufacturer?: string): Part => ({ partNr, symbolId, manufacturer, descr1: `Contattore ${partNr}`, functionTemplates: [], attrs: {}, source: 'test' });

describe('ricerca nella libreria dei simboli', () => {
  const parts = [part('3RT2015-1BB41', 'a', 'Siemens'), part('LC1D09', 'a', 'Schneider Electric'), part('X', 'b')];
  const linked = partsBySymbol(parts);
  it('trova il simbolo dal codice e dal produttore degli articoli, da parole chiave, IEC, produttore e serie', () => {
    const a = sym('a'), c = sym('c', { keywords: ['M12', '24 V'], maker: 'Phoenix Contact', series: 'PLCnext', iec60617: 'S00227' });
    expect(symbolSearchText(a, linked)).toContain('3rt2015');
    expect(symbolSearchText(a, linked)).toContain('schneider');
    for (const w of ['m12', 'phoenix', 'plcnext', 's00227', 'descr']) expect(symbolSearchText(c, linked)).toContain(w);
    // Copia personale di un simbolo di base: valgono gli articoli del simbolo di base
    expect(symbolSearchText(sym('user:1', { replaces: 'a' }), linked)).toContain('lc1d09');
  });
  it('produttori: quello del simbolo, altrimenti quelli degli articoli', () => {
    expect(symbolMakers(sym('a'), linked)).toEqual(['Siemens', 'Schneider Electric']);
    expect(symbolMakers(sym('a', { maker: 'ABB' }), linked)).toEqual(['ABB']);
    expect(symbolMakers(sym('b'), linked)).toEqual([]);
    expect(linkedParts(sym('a'), parts).map(p => p.partNr)).toEqual(['3RT2015-1BB41', 'LC1D09']);
  });
  it('ordine: recenti, più usati, modificati, mai usati', () => {
    const list = [sym('a'), sym('b', { modified: '2026-12-10' }), sym('c', { modified: '2026-12-11' })];
    const used = new Map([['a', 3], ['c', 1]]);
    expect(orderSymbols(list, 'recent', { recent: ['c', 'a'], used }).map(s => s.id)).toEqual(['c', 'a']);
    expect(orderSymbols(list, 'used', { recent: [], used }).map(s => s.id)).toEqual(['a', 'c']);
    expect(orderSymbols(list, 'modified', { recent: [], used }).map(s => s.id)).toEqual(['c', 'b']);
    expect(orderSymbols(list, 'unused', { recent: [], used }).map(s => s.id)).toEqual(['b']);
    expect(usedCount(sym('x', { replaces: 'a' }), used)).toBe(3);
  });
});

describe('controllo della libreria', () => {
  it('senza funzione (con la proposta), senza punti, senza descrizione, doppi', () => {
    const rows = checkLibrary([
      sym('ok'),
      sym('f', { func: undefined, name: 'Contattore K1' }),
      sym('p', { pins: [], prims: [{ t: 'circle', cx: 0, cy: 0, r: 3 }] }),
      sym('d1', { description: undefined, prims: [{ t: 'line', x1: 0, y1: 0, x2: 9, y2: 9 }] }),
      sym('d2', { prims: [{ t: 'line', x1: 0, y1: 0, x2: 9, y2: 9 }] }),
      sym('del', { category: 'Eliminare', func: undefined }),
    ]);
    const by = Object.fromEntries(rows.map(r => [r.sym.id, r]));
    expect(by.ok).toBeUndefined();
    expect(by.del).toBeUndefined();
    expect(by.f.issues).toEqual(['nofunc']);
    expect(by.f.proposedFunc).toBeTruthy();
    expect(by.p.issues).toEqual(['nopins']);
    expect(by.d1.issues).toEqual(['nodesc', 'duplicate']);
    expect(by.d2.issues).toEqual(['duplicate']);
  });
  it('parole chiave, produttore, serie e data di modifica non cambiano il disegno né l\'impronta della comunità', async () => {
    const a = sym('a'), b = sym('a', { keywords: ['x'], maker: 'ABB', series: 'S', modified: '2026' });
    expect(symbolPrint(b)).toBe(symbolPrint(a));
    expect(await canonicalHash({ ...a, modified: '2026' })).toBe(await canonicalHash(a));
  });
});
