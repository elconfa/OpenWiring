// Simboli di OpenECraft: conversione di grafica, punti di connessione, sigla, ruolo nei rimandi e funzione;
// grafica variabile con i valori di serie; import dalla cartella insieme ai file degli altri formati
import { describe, it, expect } from 'vitest';
import { evalWhen, isOpenEcraftSymbol, symbolFromOpenEcraft } from '../src/io/openecraftSymbols';
import { symbolsFromFolder } from '../src/io/symbolImport';
import { shareBlock } from '../src/model/community';

// File veri della libreria di OpenECraft (crates/openecraft-model/library/iec/symbol)
const COIL = '{"id":"bab42e8c365a73e10d6f72bf2cb108a6","name":"Relay / contactor coil","format":1,"kind":"symbol","standard":"iec","key":"coil","item":{"name":"Relay / contactor coil","key":"coil","library":"","letter":"K","class":"relay","func":{"Main":{"mirror":true}},"domain":"Electrical","default_label":"","auto_number":false,"show_tag":true,"show_pin_labels":true,"prims":[{"Line":{"a":{"x":0,"y":-4},"b":{"x":0,"y":-2},"dashed":false}},{"Poly":{"pts":[{"x":-3,"y":-2},{"x":3,"y":-2},{"x":3,"y":2},{"x":-3,"y":2}],"closed":true,"fill":false}},{"Line":{"a":{"x":0,"y":2},"b":{"x":0,"y":4},"dashed":false}}],"pins":[{"pos":{"x":0,"y":-4},"label":"A1"},{"pos":{"x":0,"y":4},"label":"A2"}],"bridges":[],"category":"coils","function_kind":"Coil"}}';
const NO = '{"id":"2d20bc5e6ad4032ba5f6eba6103f376a","name":"NO contact","format":1,"kind":"symbol","standard":"iec","key":"no","item":{"name":"NO contact","key":"no","library":"","letter":"K","func":{"Aux":"No"},"domain":"Electrical","default_label":"","auto_number":true,"show_tag":true,"show_pin_labels":true,"prims":[{"Line":{"a":{"x":0,"y":-4},"b":{"x":0,"y":-2},"dashed":false}},{"Line":{"a":{"x":0,"y":2},"b":{"x":0,"y":4},"dashed":false}},{"Line":{"a":{"x":0,"y":2},"b":{"x":-2,"y":-2.4},"dashed":false}}],"pins":[{"pos":{"x":0,"y":-4},"label":"13"},{"pos":{"x":0,"y":4},"label":"14"}],"bridges":[],"category":"contacts","function_kind":"No"}}';

describe('simboli di OpenECraft', () => {
  it('bobina: grafica, punti con la direzione dal bordo, ruolo principale, funzione e categoria', () => {
    const s = symbolFromOpenEcraft(JSON.parse(COIL));
    expect(s).toMatchObject({ id: 'oec:iec:coil', name: 'Relay / contactor coil', category: 'OpenECraft / IEC / Bobine', letter: 'K', role: 'main', func: 'bobina' });
    expect(s.prims.map(p => p.t)).toEqual(['line', 'poly', 'line']);
    expect(s.pins).toEqual([{ id: '1', x: 0, y: -4, dir: 'up', label: 'A1' }, { id: '2', x: 0, y: 4, dir: 'down', label: 'A2' }]);
    expect(s.source).toMatch(/^OpenECraft/);
    // Presi da OpenECraft: non si condividono come propri
    expect(shareBlock(s)).toBeTruthy();
  });
  it('contatto: ausiliario NA per i rimandi', () => {
    expect(symbolFromOpenEcraft(JSON.parse(NO))).toMatchObject({ role: 'aux', contact: 'NO', func: 'contatto-na', category: 'OpenECraft / IEC / Contatti' });
  });
  it('testi centrati in verticale sulla linea di base, sigla dal campo Tag, punti a destra e a sinistra', () => {
    const f = { kind: 'symbol' as const, standard: 'nfpa', item: { name: 'Meter', key: 'm', letter: 'P', class: 'meter', category: 'measuring', func: { Main: {} },
      prims: [{ Circle: { c: { x: 0, y: 0 }, r: 4 } }, { Text: { pos: { x: 0, y: 0 }, text: 'Hz', size: 2, anchor: 'Center' } }, { Field: { kind: 'Tag', pos: { x: 6, y: -4 }, size: 2, anchor: 'Left' } }],
      pins: [{ pos: { x: -8, y: 0 }, label: '1' }, { pos: { x: 8, y: 0 }, label: '2' }] } };
    const s = symbolFromOpenEcraft(f);
    expect(s.prims[1]).toMatchObject({ t: 'text', s: 'Hz', y: 0.7, anchor: 'middle' });
    expect(s).toMatchObject({ tagPos: { x: 6, y: -3.3 }, tagAnchor: 'start', role: 'single', func: 'strumento', category: 'OpenECraft / NFPA / Misure' });
    expect(s.pins.map(p => p.dir)).toEqual(['left', 'right']);
  });
  it('grafica variabile con i valori di serie', () => {
    expect(evalWhen('outlets = 1 or outlets = 3', { outlets: '1' })).toBe(true);
    expect(evalWhen('outlets = 2 or outlets = 4', { outlets: '1' })).toBe(false);
    expect(evalWhen('ip44 and not usb', {})).toBe(false);
    expect(evalWhen('not usb', {})).toBe(true);
  });
  it('import da una cartella: i JSON di OpenECraft diventano simboli, gli altri JSON si saltano', () => {
    const r = symbolsFromFolder('library', [{ rel: 'iec/symbol/coil~1.json', text: COIL }, { rel: 'iec/symbol.order.json', text: '["coil~1"]' }, { rel: 'x/rotto.json', text: '{' }]);
    expect(r.errors).toEqual([]);
    expect(r.symbols.map(s => s.id)).toEqual(['oec:iec:coil']);
    expect(isOpenEcraftSymbol({ kind: 'part', item: {} })).toBe(false);
  });
});
