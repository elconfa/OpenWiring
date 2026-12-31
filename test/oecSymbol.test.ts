// @vitest-environment node
// Simboli ↔ OpenECraft: grafiche variabili, file identici, simboli nuovi. Con OEC_LIBRARY=<copia di
// crates/openecraft-model/library> la prova gira su tutti i loro file.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { symbolFromOpenEcraft, type OecSymbolFile } from '../src/io/openecraftSymbolsCore';
import { oecSymbolFile, oecSymbolProblems, oecSymbolText } from '../src/io/oecSymbol';
import { resolveSymbol, symbolIdWith, symbolValues, baseSymbolId, isResolvedSymbol } from '../src/model/symbolVariants';
import type { SymbolDef } from '../src/model/types';

const OUTLET: OecSymbolFile = {
  kind: 'symbol', standard: 'iec', key: 'outlet',
  item: {
    name: 'Socket outlet', key: 'outlet', letter: 'XD', func: { Main: { mirror: false } }, category: 'installation',
    inputs: [{ name: 'outlets', kind: 'number', default: '1' }, { name: 'usb', kind: 'bool', default: 'false' }],
    prims: [
      { Line: { a: { x: 0, y: 0 }, b: { x: 0, y: 4 } } },
      { When: { when: 'outlets = 2', draw: { Line: { a: { x: 4, y: 0 }, b: { x: 4, y: 4 } } } } },
      { When: { when: 'usb', draw: { Text: { pos: { x: 0, y: 8 }, text: 'USB', size: 2, anchor: 'Left' } } } },
    ],
    pins: [{ pos: { x: 0, y: 0 }, label: '1' }],
  },
};

describe('grafiche variabili', () => {
  const sym = symbolFromOpenEcraft(OUTLET);
  it('le condizioni restano sulle primitive, le scelte sul simbolo', () => {
    expect(sym.inputs?.map(i => `${i.name}=${i.default}`)).toEqual(['outlets=1', 'usb=false']);
    expect(sym.prims.map(p => p.when ?? '')).toEqual(['', 'outlets = 2', 'usb']);
  });
  it('il dispositivo porta i valori nel suo id e riceve il simbolo risolto', () => {
    const id = symbolIdWith(sym.id, sym.inputs, { outlets: '2', usb: 'false' });
    expect(id).toBe(`${sym.id}?outlets=2`);
    expect([baseSymbolId(id), symbolValues(id)]).toEqual([sym.id, { outlets: '2' }]);
    expect(resolveSymbol(sym, sym.id).prims).toHaveLength(1);
    const two = resolveSymbol(sym, id);
    expect(two.prims).toHaveLength(2);
    expect(two.prims.some(p => p.when)).toBe(false);
    expect(resolveSymbol(sym, `${sym.id}?outlets=2&usb=true`).prims).toHaveLength(3);
    expect(resolveSymbol(sym, id)).toBe(two);
    expect([isResolvedSymbol(two), isResolvedSymbol(sym)]).toEqual([true, false]);
  });
});

describe('simboli verso OpenECraft', () => {
  it('un simbolo preso da loro e non cambiato torna com\'era; cambiato si riscrive dal disegno', async () => {
    const sym = symbolFromOpenEcraft(OUTLET);
    expect((await oecSymbolFile(sym)).item).toBe(OUTLET.item);
    const moved = { ...sym, prims: sym.prims.map(p => (p.t === 'line' ? { ...p, x2: 8 } : p)) };
    const item = (await oecSymbolFile(moved)).item;
    expect(item).not.toBe(OUTLET.item);
    expect((item.prims as Record<string, unknown>[])[1]).toEqual({ When: { when: 'outlets = 2', draw: { Line: { a: { x: 4, y: 0 }, b: { x: 8, y: 4 }, dashed: false } } } });
    expect(item.inputs).toEqual([{ name: 'outlets', kind: 'number', default: '1' }, { name: 'usb', kind: 'bool', default: 'false' }]);
  });
  it('simbolo nuovo: chiave, funzione, categoria, id e nome del file come i loro', async () => {
    const s: SymbolDef = {
      id: 'user:lampada', name: 'Signal lamp with test', category: 'Simboli personali', letter: 'P', role: 'single', func: 'lampada-spia',
      prims: [{ t: 'circle', cx: 0, cy: 0, r: 3 }, { t: 'rect', x: -4, y: -4, w: 8, h: 8, when: 'test' }, { t: 'text', x: 5, y: 1, s: 'T', size: 2, anchor: 'start', when: 'test' }],
      pins: [{ id: '1', x: 0, y: -8, dir: 'up', label: 'X1' }, { id: '2', x: 0, y: 8, dir: 'down', label: 'X2' }],
      inputs: [{ name: 'test', kind: 'bool', default: 'false' }],
    };
    const f = await oecSymbolFile(s);
    expect(f.path).toMatch(/^crates\/openecraft-model\/library\/iec\/symbol\/signal_lamp_with_test~[0-9a-f]{8}\.json$/);
    expect([f.item.key, f.item.function_kind, f.item.category, f.item.func]).toEqual(['signal_lamp_with_test', 'Signal', 'loads', { Main: { mirror: false } }]);
    expect((f.item.prims as Record<string, unknown>[])[1]).toMatchObject({ When: { when: 'test', draw: { Poly: { closed: true } } } });
    expect(JSON.parse(f.text).id).toMatch(/^[0-9a-f]{32}$/);
    expect(oecSymbolProblems(s)).toEqual([]);
    const bad = { ...s, pins: [{ ...s.pins[0], x: 1 }], prims: [{ t: 'line' as const, x1: 0, y1: 0, x2: 1, y2: 1, when: 'usb' }], func: undefined, name: 'Lampada di prova' };
    expect(oecSymbolProblems(bad).map(p => p.text)).toEqual([
      'i punti di connessione devono stare sulla griglia di 4 mm', 'manca il tipo di funzione (function_kind): scegline uno di OpenECraft',
      'il nome sembra in italiano: OpenECraft lo vuole in inglese', 'la condizione «usb» usa «usb», che non è una scelta del simbolo',
    ]);
  });
  it('loro simbolo di serie modificato: categorie NFPA e nazionali valide, funzione mancante solo un avviso (OW-B07)', () => {
    const s: SymbolDef = {
      id: 'oec:nfpa:cb1', name: 'Circuit breaker', category: 'NFPA', letter: 'Q', role: 'single',
      prims: [{ t: 'line', x1: 0, y1: -4, x2: 0, y2: 4 }],
      pins: [{ id: '1', x: 0, y: -8, dir: 'up', label: '1' }, { id: '2', x: 0, y: 8, dir: 'down', label: '2' }],
      oec: { standard: 'nfpa', key: 'cb1', item: { key: 'cb1', category: 'nfpa', class: 'circuit_breaker', letter: 'Q' }, h: 'x' },
    };
    const p = oecSymbolProblems(s, { standard: 'nfpa' });
    expect(p.filter(x => x.error)).toEqual([]);
    expect(p.map(x => x.text)).toEqual(['manca il tipo di funzione (function_kind): scegline uno di OpenECraft']);
    for (const category of ['nfpa', 'gb', 'gost', 'jis', 'ch']) expect(oecSymbolProblems(s, { standard: 'nfpa', category }).filter(x => x.error)).toEqual([]);
    expect(oecSymbolProblems(s, { standard: 'nfpa', category: 'user' }).filter(x => x.error).map(x => x.text)).toEqual(['scegli una categoria di OpenECraft']);
    // Con una chiave nuova è un simbolo nuovo: la funzione torna obbligatoria
    expect(oecSymbolProblems(s, { standard: 'nfpa', key: 'altro' }).find(x => x.text.startsWith('manca il tipo'))?.error).toBe(true);
  });
  it('formattazione dei loro file', () => {
    expect(oecSymbolText({ a: [{ x: 1, y: -2 }], b: [[0, 1]], c: [] })).toBe('{\n  "a": [\n    {"x": 1, "y": -2}\n  ],\n  "b": [\n    [0, 1]\n  ],\n  "c": []\n}');
  });

  const dir = process.env.OEC_LIBRARY;
  it.runIf(!!dir && existsSync(dir))('tutti i loro simboli tornano identici, byte per byte', async () => {
    const bad: string[] = [];
    let n = 0;
    for (const std of readdirSync(dir!)) {
      const sd = join(dir!, std, 'symbol');
      if (!existsSync(sd)) continue;
      for (const f of readdirSync(sd)) {
        const text = readFileSync(join(sd, f), 'utf8');
        const out = await oecSymbolFile(symbolFromOpenEcraft(JSON.parse(text)));
        n++;
        if (out.text !== text || !out.path.endsWith(`/${std}/symbol/${f}`)) bad.push(`${std}/${f}`);
      }
    }
    expect(n).toBeGreaterThan(500);
    expect(bad).toEqual([]);
  });
});
