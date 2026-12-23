// Libreria dei simboli della comunità: impronta uguale a quella del repository, simboli condivisibili,
// confronto con l'indice, installazione e testo da incollare nell'issue
import { describe, it, expect } from 'vitest';
import type { SymbolDef } from '../src/model/types';
import { canonicalHash, installedSymbol, localStates, remoteStates, shareBlock, ISSUE_MAX_CHARS, type CommunityEntry } from '../src/model/community';
import { fixedTexts, installedPart, localParts, parseLibraryIndex, partBlock, remoteParts, repoFiles, shareItems, sharePayloadParts, sharedPart, submissionUrl, titleBlockBlock, type LibraryIndex } from '../src/model/communityItems';
import type { Part, TitleBlockTemplate } from '../src/model/types';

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
    // Riferimento al manuale da cui è stato disegnato: non è un import, si può condividere
    for (const source of ['Yamaha RCX3 U/M E V3.16', 'Pizzato General Catalogue Safety 2021-2022, pag. 315']) expect(shareBlock(lamp({ source }))).toBeUndefined();
    // Limite di 1 MB per file
    const huge = lamp({ prims: Array.from({ length: 12000 }, (_, i) => ({ t: 'line' as const, x1: i + 0.123, y1: 0.456, x2: i + 0.789, y2: 4.321 })) });
    expect(shareBlock(huge)).toMatch(/KB/);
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
    expect(s).toMatchObject({ id: 'comm:aaaaaaaa', category: 'Comunità / Segnalazione', source: 'OpenWiring-library', community: { id: 'comm:aaaaaaaa', h: 'h1', author: 'Mario' } });
    expect(installedSymbol(entry('h1'), text, { copy: true }).id).not.toBe('comm:aaaaaaaa');
    expect(() => installedSymbol(entry('h1'), '{"format":"altro"}')).toThrow();
  });

  it('invio unico: testo per l\'issue diviso in parti; file del repository con id dall\'impronta', async () => {
    const empty: LibraryIndex = { symbols: [], titleblocks: [], parts: [] };
    const items = await shareItems({ symbols: [lamp()], titleblocks: [], parts: [] }, 'Mario', { symbolLibrary: [lamp()], index: empty });
    const one = sharePayloadParts(items);
    expect(one).toHaveLength(1);
    const j = JSON.parse(one[0]);
    expect(j).toMatchObject({ format: 'openwiring-share', version: 2, symbols: [{ name: 'Lampada', category: 'Segnalazione', community: { author: 'Mario' } }] });
    expect(j.symbols[0].id).toBeUndefined();
    const big = lamp({ prims: Array.from({ length: 600 }, (_, i) => ({ t: 'line' as const, x1: i, y1: 0, x2: i, y2: 4 })) });
    const bigs = Array.from({ length: 6 }, (_, i) => ({ ...big, id: `u${i}`, name: `S${i}` }));
    const many = sharePayloadParts(await shareItems({ symbols: bigs, titleblocks: [], parts: [] }, 'Mario', { symbolLibrary: bigs, index: empty }));
    expect(many.length).toBeGreaterThan(1);
    expect(many.every(p => p.length <= ISSUE_MAX_CHARS)).toBe(true);
    expect(submissionUrl(['A', 'B'])).toContain('template=simbolo.yml');
    const [f] = await repoFiles(items, 'mario', empty);
    expect(f.path).toBe('symbols/Segnalazione/Lampada.ecsym');
    expect(JSON.parse(f.text).id).toBe(`comm:${await canonicalHash(lamp())}`);
    expect(JSON.parse(f.text).community).toEqual({ author: 'Mario', github: 'mario', license: 'CC-BY-4.0', declaration: true });
  });
});

describe('cartigli e articoli della comunità', () => {
  const part = (over: Partial<Part> = {}): Part => ({ partNr: 'SPIA-24V', manufacturer: 'ACME', descr1: 'Spia', price: 3, supplier: 'X', picture: 'data:...', attrs: { A: '1' }, functionTemplates: [], source: 'inserimento manuale', ...over });
  it('indice con le tre liste (anche quello della 2.2.0 con i soli simboli)', () => {
    expect(parseLibraryIndex('{"format":"openwiring-symbols-index","symbols":[]}')).toEqual({ symbols: [], titleblocks: [], parts: [] });
    const ix = parseLibraryIndex(JSON.stringify({ format: 'openwiring-symbols-index', symbols: [], titleblocks: [{ id: 'comm:abcdef12', path: 'titleblocks/A.ectb' }, { id: 'comm:x', path: '../x.ectb' }], parts: [{ id: 'comm:abcdef13', path: 'parts/ACME/X.ecpart' }] }));
    expect(ix.titleblocks).toHaveLength(1);
    expect(ix.parts).toHaveLength(1);
  });
  it('articolo: solo i campi scritti dall\'utente, mai prezzi, fornitori, foto o attributi; gli importati sono bloccati', () => {
    const s = sharedPart(part(), 'Mario');
    expect(s).toEqual({ partNr: 'SPIA-24V', manufacturer: 'ACME', descr1: 'Spia', functionTemplates: [], community: { author: 'Mario' } });
    expect(partBlock(part())).toBeUndefined();
    expect(partBlock(part({ source: 'catalogo.edz' }))).toBeTruthy();
    expect(partBlock(part({ source: 'Siemens.xml' }))).toBeTruthy();
    // Scritti a mano (anche con il nome vecchio del programma): si possono condividere
    for (const source of ['ElettroCAD', 'OpenWiring', '', undefined]) expect(partBlock(part({ source }))).toBeUndefined();
    for (const source of ['ETA.PM12.xml/ETA.PM12.xml', 'EPLAN Data Portal - SE.html (EPLAN Data Portal)', 'listino.csv', 'XPS-AFL.zip/XPS-AFL/parts/a.xml', 'Excel']) expect(partBlock(part({ source }))).toBeTruthy();
  });
  it('un articolo collegato a un simbolo personale porta con sé il simbolo, con l\'id che avrà nella comunità', async () => {
    const sym = lamp({ id: 'user:lamp' });
    const empty: LibraryIndex = { symbols: [], titleblocks: [], parts: [] };
    const items = await shareItems({ symbols: [], titleblocks: [], parts: [part({ symbolId: 'user:lamp' })] }, 'Mario', { symbolLibrary: [sym], index: empty });
    expect(items.added.map(s => s.id)).toEqual(['user:lamp']);
    expect(items.parts[0].symbolId).toBe(`comm:${await canonicalHash(lamp())}`);
    const files = await repoFiles(items, 'mario', empty);
    expect(files.map(f => f.path)).toEqual(['symbols/Segnalazione/Lampada.ecsym', 'parts/ACME/SPIA-24V.ecpart']);
    // Simbolo importato: l'articolo parte senza simbolo, con una nota
    const imp = lamp({ id: 'user:imp', source: 'Macro EPLAN (EDZ)' });
    const it2 = await shareItems({ symbols: [], titleblocks: [], parts: [part({ symbolId: 'user:imp' })] }, 'Mario', { symbolLibrary: [imp], index: empty });
    expect(it2.parts[0].symbolId).toBeUndefined();
    expect(it2.notes).toHaveLength(1);
    // Simbolo di base: resta il suo id
    const it3 = await shareItems({ symbols: [], titleblocks: [], parts: [part({ symbolId: 'no' })] }, 'Mario', { symbolLibrary: [], index: empty });
    expect(it3.parts[0].symbolId).toBe('no');
  });
  it('stati degli articoli: un codice già presente non si sovrascrive da solo; installazione', async () => {
    const h = 'h1';
    const e = { id: 'comm:part0001', path: 'parts/ACME/SPIA-24V.ecpart', partNr: 'SPIA-24V', manufacturer: 'ACME', typeNr: '', descr1: '', productGroup: '', author: 'Mario', license: 'CC-BY-4.0', h };
    expect((await remoteParts([e], []))[0].state).toBe('new');
    // Stesso codice, non collegato e con dati diversi: si aggiorna solo scegliendolo
    expect((await remoteParts([e], [part()]))[0].state).toBe('differs');
    expect((await remoteParts([e], [part({ community: { id: 'comm:altro0001', h: 'z' } })]))[0].state).toBe('present');
    const p = installedPart(e, JSON.stringify({ format: 'openwiring-articolo', id: e.id, partNr: 'SPIA-24V', manufacturer: 'ACME', price: 9, functionTemplates: [], community: { author: 'Mario' } }));
    expect(p).toMatchObject({ partNr: 'SPIA-24V', manufacturer: 'ACME', source: 'OpenWiring-library', community: { id: e.id, h } });
    expect(p.price).toBeUndefined();
    expect((await remoteParts([e], [p]))[0].state).toBe('installed');
    // Stesso produttore e codice, non collegato: è lo stesso articolo modificato, si collega e si aggiorna
    const same = (await localParts([part({ manufacturer: 'ACME' })], [e]))[0];
    expect(same.state).toBe('modified');
    expect(same.block).toBeUndefined();
    expect(same.link?.id).toBe(e.id);
    // Collegato a un id sparito dalla libreria: si ricollega all'articolo con lo stesso produttore e codice
    const relinked = (await localParts([part({ manufacturer: 'ACME', community: { id: 'comm:sparito01', h: 'x' } })], [e]))[0];
    expect(relinked.block).toBeUndefined();
    expect(relinked.link?.id).toBe(e.id);
  });
  it('cartigli: quelli inclusi non si inviano; testi fissi da controllare', () => {
    const t: TitleBlockTemplate = { id: 't1', name: 'Mio', prims: [{ t: 'text', x: 0, y: 0, s: 'ACME Srl' }, { t: 'text', x: 0, y: 5, s: '{progetto}' }, { t: 'rect', x: 0, y: 0, w: 10, h: 10 }] };
    expect(titleBlockBlock(t)).toBeUndefined();
    expect(titleBlockBlock({ ...t, builtin: true })).toBeTruthy();
    expect(fixedTexts(t)).toEqual(['ACME Srl']);
  });
});

describe('modifiche dopo l\'invio: diventano aggiornamenti dello stesso elemento', () => {
  const sym = (over: Partial<SymbolDef> = {}): SymbolDef => ({
    id: 'user:lamp', name: 'Lampada', category: 'Segnalazione', letter: 'P', role: 'single', func: 'lampada',
    prims: [{ t: 'circle', cx: 0, cy: 8, r: 4 }], pins: [{ id: '1', x: 0, y: 0, dir: 'up', label: 'X1' }], ...over,
  });
  const entryOf = (id: string, h: string): CommunityEntry => ({ id, path: 'symbols/Segnalazione/Lampada.ecsym', preview: '', name: 'Lampada', category: 'Segnalazione', func: 'lampada', letter: 'P', role: 'single', pins: 1, description: '', author: 'Mario', license: 'CC-BY-4.0', h });
  it('simbolo: inviato → in attesa → nella comunità → modificato, con lo stesso id', async () => {
    const empty: LibraryIndex = { symbols: [], titleblocks: [], parts: [] };
    const items = await shareItems({ symbols: [sym()], titleblocks: [], parts: [] }, 'Mario', { symbolLibrary: [sym()], index: empty });
    const [[localId, link]] = items.links.symbols;
    expect(localId).toBe('user:lamp');
    const linked = sym({ community: link });
    // Inviato ma non ancora unito: resta da condividere, «in attesa»
    expect((await localStates([linked], []))[0].state).toBe('pending');
    // Unito: nella comunità
    const ix = [entryOf(link.id, link.h)];
    expect((await localStates([linked], ix))[0].state).toBe('shared');
    // Modificato qui: «modificato» e si invia con lo stesso id
    const changed = { ...linked, prims: [...linked.prims, { t: 'line' as const, x1: 0, y1: 0, x2: 2, y2: 2 }] };
    expect((await localStates([changed], ix))[0].state).toBe('modified');
    const again = await shareItems({ symbols: [changed], titleblocks: [], parts: [] }, 'Mario', { symbolLibrary: [changed], index: { ...empty, symbols: ix } });
    expect(again.symbols[0].id).toBe(link.id);
    // Un altro autore che modifica il simbolo lo invia come nuovo
    const other = await shareItems({ symbols: [changed], titleblocks: [], parts: [] }, 'Luigi', { symbolLibrary: [changed], index: { ...empty, symbols: ix } });
    expect(other.symbols[0].id).toBeUndefined();
  });
  it('simbolo inviato da un\'altra installazione e poi modificato (caso RevPi): stesso nome e categoria = aggiornamento', async () => {
    const ix = [entryOf('comm:revpi0001', 'vecchia')];
    const r = (await localStates([sym({ prims: [{ t: 'rect', x: 0, y: 0, w: 9, h: 9 }] })], ix))[0];
    expect(r.state).toBe('modified');
    expect(r.link?.id).toBe('comm:revpi0001');
    const linked = sym({ prims: [{ t: 'rect', x: 0, y: 0, w: 9, h: 9 }], community: r.link });
    const out = await shareItems({ symbols: [linked], titleblocks: [], parts: [] }, 'Mario', { symbolLibrary: [linked], index: { symbols: ix, titleblocks: [], parts: [] } });
    expect(out.symbols[0].id).toBe('comm:revpi0001');
  });
  it('simbolo proprio trovato nella comunità senza collegamento: si collega da solo', async () => {
    const h = await canonicalHash(sym());
    const r = (await localStates([sym()], [entryOf('comm:x1234567', h)]))[0];
    expect(r.state).toBe('shared');
    expect(r.link).toMatchObject({ id: 'comm:x1234567', h });
  });
  it('articolo con simbolo personale: dopo l\'invio è nella comunità; modificato non è un doppione ma un aggiornamento', async () => {
    const part: Part = { partNr: 'SPIA', manufacturer: 'ACME', descr1: 'Spia', symbolId: 'user:lamp', functionTemplates: [], attrs: {}, source: 'OpenWiring' };
    const empty: LibraryIndex = { symbols: [], titleblocks: [], parts: [] };
    const items = await shareItems({ symbols: [], titleblocks: [], parts: [part] }, 'Mario', { symbolLibrary: [sym()], index: empty });
    const [, plink] = items.links.parts[0];
    const [, slink] = items.links.symbols[0];
    const linkedSym = sym({ community: slink }), linkedPart = { ...part, community: plink };
    const symIx = [entryOf(slink.id, slink.h)];
    const partIx = [{ id: plink.id, path: 'parts/ACME/SPIA.ecpart', partNr: 'SPIA', manufacturer: 'ACME', typeNr: '', descr1: 'Spia', productGroup: '', symbolId: slink.id, author: 'Mario', license: 'CC-BY-4.0', h: plink.h }];
    const map = new Map([['user:lamp', slink.id]]);
    expect((await localStates([linkedSym], symIx))[0].state).toBe('shared');
    expect((await localParts([linkedPart], partIx, map))[0].state).toBe('shared');
    const changed = { ...linkedPart, descr1: 'Spia verde' };
    const r = (await localParts([changed], partIx, map))[0];
    expect(r.state).toBe('modified');
    expect(r.block).toBeUndefined();
    const again = await shareItems({ symbols: [], titleblocks: [], parts: [changed] }, 'Mario', { symbolLibrary: [linkedSym], index: { ...empty, symbols: symIx, parts: partIx } });
    expect(again.parts[0].id).toBe(plink.id);
    expect(again.parts[0].symbolId).toBe(slink.id);
    expect(again.added).toEqual([]);
  });
});

describe('collegamento a un elemento sparito dalla libreria (doppione unito)', () => {
  const sym = (over: Partial<SymbolDef> = {}): SymbolDef => ({
    id: 'user:revpi', name: 'RevPi Connect 5', category: 'PLC', letter: 'A', role: 'single', func: 'plc-cpu',
    prims: [{ t: 'rect', x: 0, y: 0, w: 9, h: 9 }], pins: [{ id: '1', x: 0, y: 0, dir: 'up', label: '1' }], ...over,
  });
  const entry = (id: string, h: string): CommunityEntry => ({ id, path: 'symbols/PLC/RevPi Connect 5.ecsym', preview: '', name: 'RevPi Connect 5', category: 'PLC', func: 'plc-cpu', letter: 'A', role: 'single', pins: 1, description: '', author: 'Mario', license: 'CC-BY-4.0', h });
  it('si ricollega all\'elemento con lo stesso nome; l\'articolo usa il nuovo id', async () => {
    const h = await canonicalHash(sym());
    const linkedToGone = sym({ community: { id: 'comm:doppione1', h, lh: h } });
    const ix = [entry('comm:unito0001', h)];
    const r = (await localStates([linkedToGone], ix))[0];
    expect(r.state).toBe('shared');
    expect(r.link?.id).toBe('comm:unito0001');
    const items = await shareItems({ symbols: [], titleblocks: [], parts: [{ partNr: 'RP5', manufacturer: 'KUNBUS', symbolId: 'user:revpi', functionTemplates: [], attrs: {} }] }, 'Mario',
      { symbolLibrary: [sym({ community: r.link })], index: { symbols: ix, titleblocks: [], parts: [] } });
    expect(items.parts[0].symbolId).toBe('comm:unito0001');
  });
});
