// Libreria dei simboli della comunità: impronta uguale a quella del repository, simboli condivisibili,
// confronto con l'indice, installazione e testo da incollare nell'issue
import { describe, it, expect } from 'vitest';
import type { SymbolDef } from '../src/model/types';
import { canonicalHash, installedSymbol, issueUrl, localStates, remoteStates, repoFile, shareBlock, sharePayloads, ISSUE_MAX_CHARS, type CommunityEntry } from '../src/model/community';

const lamp = (over: Partial<SymbolDef> = {}): SymbolDef => ({
  id: 'user:abc', name: 'Lampada', category: 'Segnalazione', letter: 'P', role: 'single', func: 'lampada',
  prims: [{ t: 'circle', cx: 0, cy: 8, r: 4 }, { t: 'line', x1: 0, y1: 0, x2: 0, y2: 4, lw: 0.5 }],
  pins: [{ id: '1', x: 0, y: 0, dir: 'up', label: 'X1' }], tagPos: { x: -6, y: 4 }, ...over,
});
const entry = (h: string, over: Partial<CommunityEntry> = {}): CommunityEntry => ({
  id: 'comm:aaaaaaaa', path: 'symbols/Segnalazione/Lampada.ecsym', preview: 'preview/aaaaaaaa.svg', name: 'Lampada', category: 'Segnalazione',
  func: 'lampada', letter: 'P', role: 'single', pins: 1, description: '', author: 'Mario', license: 'CC-BY-4.0', h, ...over,
});

describe('simboli della comunità', () => {
  it('impronta uguale a scripts/lib.mjs del repository (id, categoria, provenienza e comunità non contano)', async () => {
    // Valore calcolato con canonicalHash di elconfa/OpenWiring-symbols/scripts/lib.mjs
    expect(await canonicalHash({ ...lamp(), community: { id: 'comm:x', h: 'y', author: 'x' }, source: 'Formato testo' })).toBe('bcf5a473919e47ee');
    expect(await canonicalHash(lamp({ id: 'altro', category: 'Altro' }))).toBe('bcf5a473919e47ee');
    expect(await canonicalHash(lamp({ name: 'Spia' }))).not.toBe('bcf5a473919e47ee');
  });

  it('si condividono solo i simboli disegnati qui', () => {
    expect(shareBlock(lamp())).toBeUndefined();
    expect(shareBlock(lamp({ source: 'Formato testo' }))).toBeUndefined();
    expect(shareBlock(lamp({ source: 'OpenWiring-symbols' }))).toBeUndefined();
    for (const source of ['Macro EPLAN (EDZ)', 'QElectroTech (CC-BY 3.0)', 'EPLAN Data Portal (anteprima)', 'Import PDF', 'DXF']) expect(shareBlock(lamp({ source }))).toBeTruthy();
    expect(shareBlock(lamp({ hidden: true }))).toBeTruthy();
    // DXF dichiarato proprio da chi l'ha importato: si può condividere
    expect(shareBlock(lamp({ source: 'DXF (disegno proprio)' }))).toBeUndefined();
  });

  it('stato dei simboli locali e di quelli della comunità', async () => {
    const h = await canonicalHash(lamp());
    // Simbolo proprio già nella comunità (stesso disegno): «già nella comunità», da non reinviare
    expect((await localStates([lamp()], [entry(h)]))[0].state).toBe('shared');
    expect((await localStates([lamp()], []))[0].state).toBe('new');
    // Installato e poi modificato qui
    const inst = lamp({ id: 'comm:aaaaaaaa', community: { id: 'comm:aaaaaaaa', h }, name: 'Lampada rossa' });
    expect((await localStates([inst], [entry(h)]))[0].state).toBe('modified');
    // Comunità: nuovo, installato, aggiornato, aggiornato con copia locale modificata
    expect((await remoteStates([entry('ffff')], []))[0].state).toBe('new');
    expect((await remoteStates([entry(h)], [lamp({ community: { id: 'comm:aaaaaaaa', h } })]))[0].state).toBe('installed');
    expect((await remoteStates([entry('ffff')], [lamp({ community: { id: 'comm:aaaaaaaa', h } })]))[0].state).toBe('update');
    expect((await remoteStates([entry('ffff')], [inst]))[0].state).toBe('conflict');
  });

  it('installazione nella cartella Comunità, con autore e impronta', () => {
    const text = JSON.stringify({ format: 'elettrocad-simbolo', version: 1, ...lamp({ id: 'comm:aaaaaaaa' }), community: { author: 'Mario', license: 'CC-BY-4.0', declaration: true } });
    const s = installedSymbol(entry('h1'), text);
    expect(s).toMatchObject({ id: 'comm:aaaaaaaa', category: 'Comunità / Segnalazione', source: 'OpenWiring-symbols', community: { id: 'comm:aaaaaaaa', h: 'h1', author: 'Mario' } });
    expect(installedSymbol(entry('h1'), text, { copy: true }).id).not.toBe('comm:aaaaaaaa');
    expect(() => installedSymbol(entry('h1'), '{"format":"altro"}')).toThrow();
  });

  it('testo per l\'issue diviso in parti; file del repository con id dall\'impronta', async () => {
    const one = await sharePayloads([lamp()], 'Mario');
    expect(one).toHaveLength(1);
    const j = JSON.parse(one[0]);
    expect(j).toMatchObject({ format: 'openwiring-share', symbols: [{ name: 'Lampada', category: 'Segnalazione', community: { author: 'Mario' } }] });
    expect(j.symbols[0].id).toBeUndefined();
    const big = lamp({ prims: Array.from({ length: 600 }, (_, i) => ({ t: 'line' as const, x1: i, y1: 0, x2: i, y2: 4 })) });
    const many = await sharePayloads(Array.from({ length: 6 }, (_, i) => ({ ...big, id: `u${i}`, name: `S${i}` })), 'Mario');
    expect(many.length).toBeGreaterThan(1);
    expect(many.every(p => p.length <= ISSUE_MAX_CHARS)).toBe(true);
    expect(issueUrl(['A', 'B'])).toContain('template=simbolo.yml');
    const f = await repoFile(lamp(), 'Mario', 'mario', [], new Set());
    expect(f.path).toBe('symbols/Segnalazione/Lampada.ecsym');
    expect(f.id).toBe(`comm:${await canonicalHash(lamp())}`);
    expect(JSON.parse(f.text).community).toEqual({ author: 'Mario', github: 'mario', license: 'CC-BY-4.0', declaration: true });
  });
});
