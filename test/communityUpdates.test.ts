// Aggiornamenti dalla libreria della comunità: link delle schede tecniche, prefisso del produttore nei codici,
// differenze tra le versioni, articoli propri aggiornati senza perdere i dati privati, esportazione per OpenECraft
import { describe, it, expect } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import type { Part, SymbolDef } from '../src/model/types';
import { canonicalHash, remoteStates, sharedSymbol, type CommunityEntry } from '../src/model/community';
import { installedPart, mergeCommunityPart, partBlock, remoteParts, sharedPart, type PartEntry } from '../src/model/communityItems';
import { hasPrefix, makerPrefix, prefixChanges, renamePartRefs } from '../src/model/partPrefix';
import { diffItems } from '../src/model/itemDiff';
import { oecFunctionKind, oecItemId, oecPartPath, openEcraftZip } from '../src/io/openecraftExport';

const part = (over: Partial<Part> = {}): Part => ({ partNr: 'OT40F4', manufacturer: 'ABB', descr1: 'Sezionatore 40A 4P', functionTemplates: [], attrs: {}, source: 'ElettroCAD', ...over });
const DS = 'https://new.abb.com/products/1SCA022718R7820';

describe('prefisso del produttore', () => {
  it('prefissi come nei cataloghi di OpenECraft, poi il nome corto o le prime lettere', () => {
    expect(['ABB', 'SIEMENS', 'Schneider Electric', 'Weidmüller', 'Weidmuller', 'PIZZATO', 'FINDER', 'REVOLUTION PI', 'FF2', 'Mario Rossi Srl', ''].map(makerPrefix))
      .toEqual(['ABB', 'SIE', 'SE', 'WEI', 'WEI', 'PIZ', 'FIN', 'RPI', 'FF2', 'MAR', '']);
    // Codici EPLAN della tabella di OpenECraft, anche con «-» e «+»
    expect(['Eaton', 'Mitsubishi Electric', 'Allen-Bradley', 'Pepperl+Fuchs', 'Weidmueller', 'Signify', 'Theben'].map(makerPrefix)).toEqual(['MOE', 'MIT', 'A-B', 'P+F', 'WEI', 'SIG', 'THEB']);
    expect([hasPrefix('P+F.NBB2-8GM30'), hasPrefix('A-B.1756-L71'), hasPrefix('CD-100.5')]).toEqual([true, true, false]);
  });
  it('codici come in OpenECraft: prefisso giusto e numero d\'ordine dopo il prefisso', () => {
    const ch = prefixChanges([
      part({ partNr: 'SCH.A9F79325', manufacturer: 'Schneider Electric', orderNr: 'A9F79325' }),
      part({ partNr: 'WEI.CD 100X40', manufacturer: 'Weidmüller', orderNr: '2588450000' }),
      part({ partNr: 'HAG.MCN116', manufacturer: 'Hager', orderNr: 'MCN116E' }),
      part({ partNr: 'SIE.3RV2011-1KA10', manufacturer: 'Siemens', orderNr: '3RV2011-1KA10' }),
    ]);
    expect(ch.map(c => `${c.from}>${c.to}:${c.why}`)).toEqual(['SCH.A9F79325>SE.A9F79325:prefix', 'WEI.CD 100X40>WEI.2588450000:order']);
  });
  it('codici già con il prefisso, codici che cominciano con cifre e codici che esisterebbero già', () => {
    expect(hasPrefix('SE.LXM32CD72N4')).toBe(true);
    expect(hasPrefix('34.51.7.024.0010')).toBe(false);
    expect(hasPrefix('A2C 2.5')).toBe(false);
    const ch = prefixChanges([part(), part({ partNr: 'SE.LXM32', manufacturer: 'Schneider Electric' }), part({ partNr: '34.51.7.024.0010', manufacturer: 'FINDER' }),
      part({ partNr: 'X1' }), part({ partNr: 'ABB.X1' }), part({ partNr: 'Y', manufacturer: undefined })]);
    expect(ch.map(c => `${c.from}>${c.to}`)).toEqual(['OT40F4>ABB.OT40F4', '34.51.7.024.0010>FIN.34.51.7.024.0010']);
  });
  it('i riferimenti del progetto e dei set seguono il codice nuovo', () => {
    const o = { parts: [{ partNr: 'OT40F4' }], pages: [{ elements: [{ partNr: 'OT40F4', handlePartNr: 'OT40F4', spareParts: { 1: 'OT40F4' } }, { partNr: 'altro' }] }], kit: [{ partNr: 'OT40F4', qty: 2 }] };
    expect(renamePartRefs(o, new Map([['OT40F4', 'ABB.OT40F4']]))).toBe(5);
    expect(JSON.stringify(o)).not.toContain('"OT40F4"');
    expect(o.pages[0].elements[1].partNr).toBe('altro');
  });
});

describe('schede tecniche nella libreria della comunità', () => {
  it('gli articoli portano solo i link web, non i file PDF sul disco', () => {
    const s = sharedPart(part({ docs: [{ name: 'Scheda tecnica', path: DS, kind: 'datasheet' }, { name: 'PDF', path: 'Data Sheet/ot40.pdf' }, { name: 'Locale', path: '/Users/x/a.pdf' }] }), 'Mario');
    expect(s.docs).toEqual([{ name: 'Scheda tecnica', path: DS, kind: 'datasheet' }]);
    expect(sharedPart(part({ docs: [{ name: 'PDF', path: 'a.pdf' }] }), 'Mario').docs).toBeUndefined();
    const e = { id: 'comm:part0001', path: 'parts/ABB/OT40F4.ecpart', partNr: 'ABB.OT40F4', manufacturer: 'ABB', typeNr: '', descr1: '', productGroup: '', author: 'Mario', license: 'CC-BY-4.0', h: 'h' };
    const p = installedPart(e, JSON.stringify({ format: 'openwiring-articolo', id: e.id, partNr: 'ABB.OT40F4', manufacturer: 'ABB', functionTemplates: [], docs: [{ name: 'Scheda', path: DS }, { name: 'x', path: 'file:///etc/passwd' }], community: { author: 'Mario' } }));
    expect(p.docs).toEqual([{ name: 'Scheda', path: DS }]);
  });
  it('i simboli portano il link della scheda tecnica', async () => {
    const sym: SymbolDef = { id: 'user:a', name: 'RCX340', category: 'Yamaha', letter: 'A', role: 'single', prims: [{ t: 'rect', x: 0, y: 0, w: 10, h: 10 }], pins: [], datasheet: 'https://example.com/rcx340.pdf' };
    expect((await sharedSymbol(sym, 'Mario')).datasheet).toBe('https://example.com/rcx340.pdf');
    expect(await canonicalHash(sym)).not.toBe(await canonicalHash({ ...sym, datasheet: undefined }));
  });
  it('gli articoli presi da OpenECraft non si rinviano come propri', () => {
    expect(partBlock(part({ source: 'OpenECraft · ABB 2026.3 (Apache-2.0)' }))).toBeTruthy();
  });
});

describe('aggiornamenti e differenze', () => {
  const entryOf = async (p: Part, over: Partial<PartEntry> = {}): Promise<PartEntry> => ({
    id: 'comm:part0001', path: 'parts/ABB/OT40F4.ecpart', partNr: p.partNr, manufacturer: 'ABB', typeNr: '', descr1: '', productGroup: '', author: 'Mario', license: 'CC-BY-4.0',
    h: await canonicalHash(sharedPart(p, '')), ...over,
  });
  it('un proprio articolo non collegato con gli stessi dati è installato; con dati diversi si può aggiornare', async () => {
    const remote = part({ partNr: 'OT40F4', docs: [{ name: 'Scheda tecnica', path: DS }] });
    expect((await remoteParts([await entryOf(part())], [part()]))[0].state).toBe('installed');
    const r = (await remoteParts([await entryOf(remote)], [part({ price: 12 })]))[0];
    expect(r.state).toBe('differs');
    expect(r.local?.partNr).toBe('OT40F4');
  });
  it('codice cambiato nella comunità: l\'articolo installato si riconosce dall\'id ed è un aggiornamento', async () => {
    const old = part();
    const installed = { ...old, source: 'OpenWiring-library', community: { id: 'comm:part0001', h: await canonicalHash(sharedPart(old, '')) } };
    const e = await entryOf(part({ partNr: 'ABB.OT40F4' }));
    const r = (await remoteParts([e], [installed]))[0];
    expect(r.state).toBe('update');
    expect(r.local?.partNr).toBe('OT40F4');
  });
  it('l\'aggiornamento tiene prezzo, fornitore, foto, attributi e PDF propri', () => {
    const own = part({ price: 12, supplier: 'Grossista', picture: 'data:x', attrs: { Mio: '1' }, note: 'nota', docs: [{ name: 'PDF', path: 'Data Sheet/a.pdf' }, { name: 'Vecchio link', path: 'https://old' }] });
    const remote = part({ partNr: 'ABB.OT40F4', descr1: 'Sezionatore generale 40 A 4P', docs: [{ name: 'Scheda tecnica', path: DS }], source: 'OpenWiring-library', community: { id: 'comm:part0001', h: 'h' } });
    const m = mergeCommunityPart(own, remote);
    expect(m).toMatchObject({ partNr: 'ABB.OT40F4', descr1: 'Sezionatore generale 40 A 4P', price: 12, supplier: 'Grossista', picture: 'data:x', note: 'nota', attrs: { Mio: '1' }, source: 'ElettroCAD', community: { id: 'comm:part0001' } });
    expect(m.docs).toEqual([{ name: 'PDF', path: 'Data Sheet/a.pdf' }, { name: 'Scheda tecnica', path: DS }]);
  });
  it('differenze campo per campo, con la grafica riassunta', () => {
    const a = { partNr: 'OT40F4', descr1: 'A', docs: [{ name: 'x', path: 'https://a' }], prims: [{ t: 'line' }, { t: 'rect' }], community: { author: 'x' } };
    const b = { partNr: 'ABB.OT40F4', descr1: 'A', docs: [{ name: 'x', path: 'https://b' }], prims: [{ t: 'line' }, { t: 'circle' }, { t: 'rect' }], community: { author: 'y' } };
    const d = diffItems(a, b);
    expect(d.map(c => c.path)).toEqual(['partNr', 'docs[0].path', 'prims']);
    expect(d[0]).toMatchObject({ before: 'OT40F4', after: 'ABB.OT40F4', label: 'Codice articolo' });
    expect(d[2].after).toBe('3 (+1 −0)');
    expect(diffItems(a, { ...a, community: {} })).toEqual([]);
  });
  it('simbolo proprio non collegato con lo stesso nome e categoria: «differs», non un doppione', async () => {
    const own: SymbolDef = { id: 'user:rcx', name: 'RCX340 Robot Controller', category: 'Yamaha', letter: 'A', role: 'single', prims: [{ t: 'rect', x: 0, y: 0, w: 10, h: 10 }], pins: [] };
    const e: CommunityEntry = { id: 'comm:rcx34000', path: 'symbols/Yamaha/RCX340 Robot Controller.ecsym', preview: 'p.svg', name: 'RCX340 Robot Controller', category: 'Yamaha', func: 'altro', letter: 'A', role: 'single', pins: 0, description: '', author: 'Mario', license: 'CC-BY-4.0', h: 'diverso' };
    const r = (await remoteStates([e], [own]))[0];
    expect(r.state).toBe('differs');
    expect(r.local?.id).toBe('user:rcx');
    expect((await remoteStates([e], [{ ...own, name: 'Altro' }]))[0].state).toBe('new');
  });
});

describe('esportazione per OpenECraft', () => {
  it('id del file come in OpenECraft (SHA-256 di general/part/<chiave>)', async () => {
    // Valore di un file del catalogo abb di OpenECraft
    expect(await oecItemId('ABB.2CDS781001R4352')).toBe('c8101ebee070c59f9455715e3be8f394');
    expect(oecPartPath('ABB.2CDS781001R4352')).toBe('parts/ABB/2CDS781001R4352.json');
    expect(oecPartPath('ZQV 2.5N/10')).toBe('parts/_/ZQV 2.5N-10.json');
  });
  it('funzioni nei tipi di OpenECraft', () => {
    const f = (description: string, connections: string[], category?: string) => oecFunctionKind({ pos: 1, description, connections, category });
    expect([f('Bobina', ['A1', 'A2']), f('Contatto NA', ['13', '14']), f('x', ['21', '22'], '202'), f('Polo interruttore', ['1', '3', '5', '2', '4', '6']), f('boh', ['1'])])
      .toEqual(['Coil', 'No', 'Nc', 'Breaker3', 'Generic']);
  });
  it('ZIP con catalog.json e un file per articolo, con licenza e scheda tecnica', async () => {
    const parts = [part({ partNr: 'ABB.OT40F4', typeNr: 'OT40F4', orderNr: '1SCA022718R7820', docs: [{ name: 'Scheda tecnica', path: DS }], width: 45 }), part({ partNr: 'WEI.A2C 2.5', manufacturer: 'Weidmuller', terminal: { levels: 1 } })];
    const { zip, count } = await openEcraftZip(parts, { id: 'openwiring', name: 'OpenWiring community', licence: 'Apache-2.0, Mario' });
    expect(count).toBe(2);
    const files = unzipSync(zip);
    expect(Object.keys(files).sort()).toEqual(['openwiring/catalog.json', 'openwiring/parts/ABB/OT40F4.json', 'openwiring/parts/WEI/A2C 2.5.json']);
    const cat = JSON.parse(strFromU8(files['openwiring/catalog.json']));
    expect(cat.catalog).toMatchObject({ id: 'openwiring', name: 'OpenWiring community', licence: 'Apache-2.0, Mario' });
    const a = JSON.parse(strFromU8(files['openwiring/parts/ABB/OT40F4.json']));
    expect(a).toMatchObject({ format: 1, kind: 'part', standard: 'general', key: 'ABB.OT40F4', id: await oecItemId('ABB.OT40F4') });
    expect(a.item).toMatchObject({ number: 'ABB.OT40F4', type_number: 'OT40F4', order_number: '1SCA022718R7820', manufacturer: 'ABB', datasheet: DS, licence: 'Apache-2.0, Mario', width: 45, price: 0 });
    expect(JSON.parse(strFromU8(files['openwiring/parts/WEI/A2C 2.5.json'])).item.functions).toEqual([{ kind: 'Terminal', pins: '1 2', description: '' }]);
  });
});
