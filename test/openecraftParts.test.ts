import { describe, it, expect } from 'vitest';
import { parseOpenEcraftCatalog, isOpenEcraftCatalog, openEcraftFromZip, partsOfCatalog } from '../src/io/openecraftParts';
import { zipSync, strToU8 } from 'fflate';
import { functionKind } from '../src/model/articlePins';

// Catalogo scritto a mano con lo stesso formato dei file di OpenECraft (crates/openecraft-parts/catalogs)
const CATALOG = {
  catalog: { id: 'demo', name: 'Demo', manufacturer: 'Demo', version: '2026.1' },
  part_links: [{ kind: 'ProductPage', url: 'https://example.com/p/{order_number}' }],
  parts: [
    {
      number: 'DEMO.CT9', type_number: 'CT9-24DC', order_number: 'CT9 24', manufacturer: 'Demo', description: 'Contattore 9 A, bobina 24 V DC',
      group: 'Relays, contactors', subgroup: 'Power contactor', identifier: 'K', width: 45, height: 80, depth: 75, price: 30,
      voltage: '24 V DC', tech_data: 'Size: S00',
      functions: [{ kind: 'Coil', pins: 'A1 A2' }, { kind: 'MainContacts3', pins: '1 3 5 2 4 6' }, { kind: 'No', pins: '13 14' }, { kind: 'Nc', pins: '21 22' }],
    },
    { number: 'DEMO.TB4', type_number: 'TB4', manufacturer: 'Demo', description: 'Morsetto 4 mm²', group: 'Terminals', subgroup: 'Feed-through', identifier: 'X', functions: [{ kind: 'Terminal', pins: '' }] },
  ],
};

describe('cataloghi di OpenECraft', () => {
  it('riconosce il formato', () => {
    expect(isOpenEcraftCatalog(CATALOG)).toBe(true);
    expect(isOpenEcraftCatalog({ parts: [] })).toBe(false);
    expect(parseOpenEcraftCatalog('[1,2]', 'x.json').error).toBeTruthy();
  });
  it('codici, misure, funzioni e collegamenti', () => {
    const { parts, name } = parseOpenEcraftCatalog(JSON.stringify(CATALOG), 'demo.json');
    expect(name).toBe('Demo 2026.1');
    const k = parts[0];
    expect([k.partNr, k.typeNr, k.orderNr, k.manufacturer, k.width, k.price]).toEqual(['DEMO.CT9', 'CT9-24DC', 'CT9 24', 'Demo', 45, 30]);
    expect(k.functionTemplates.map(functionKind)).toEqual(['coil', 'power', 'power', 'power', 'NO', 'NC']);
    expect(k.functionTemplates[1].connections).toEqual(['1', '2']);
    expect(k.docs?.[0].path).toBe('https://example.com/p/CT9%2024');
    expect(k.source).toContain('Apache-2.0');
    expect(k.voltage).toBe('24 V DC');
    // La licenza è solo quella scritta nell'articolo (la fonte dice il catalogo)
    expect(k.license).toBeUndefined();
    // Senza codice d'ordine niente collegamento che lo usa; il morsetto è un articolo morsetto
    expect(parts[1].docs).toEqual([]);
    expect(parts[1].terminal).toEqual({ levels: 1 });
  });
  it('formato a cartelle (catalog.json e un file per articolo), anche in ZIP', () => {
    const files: Record<string, Uint8Array> = {
      'demo/catalog.json': strToU8(JSON.stringify({ catalog: CATALOG.catalog, part_links: CATALOG.part_links })),
      ...Object.fromEntries(CATALOG.parts.map(p => [`demo/parts/DEMO/${p.type_number}.json`, strToU8(JSON.stringify({ format: 1, kind: 'part', key: p.number, item: p }))])),
      'demo/parts/DEMO/foto.png': new Uint8Array([1, 2, 3]),
    };
    const { parts, name } = partsOfCatalog(openEcraftFromZip(zipSync(files)), 'demo.zip');
    expect(name).toBe('Demo 2026.1');
    expect(parts.map(p => p.partNr).sort()).toEqual(['DEMO.CT9', 'DEMO.TB4']);
    expect(parts.find(p => p.partNr === 'DEMO.CT9')!.docs?.[0].path).toBe('https://example.com/p/CT9%2024');
  });
});
