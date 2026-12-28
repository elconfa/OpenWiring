// @vitest-environment node
// Articolo ↔ item di OpenECraft senza perdite. Con OEC_CATALOGS=<copia di crates/openecraft-parts/catalogs>
// la prova gira su tutti i file dei loro cataloghi; senza, sugli esempi qui sotto.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { partFromOecItem, oecItemFromPart } from '../src/io/oecItem';
import type { Part } from '../src/model/types';

const BREAKER = {
  number: 'SE.A9F79325', type_number: 'A9F79325', order_number: 'A9F79325', manufacturer: 'Schneider Electric', supplier: '',
  description: 'Miniature circuit breaker Acti9 iC60N, 3P, characteristic C, 25 A', note: '', top_group: 'Electrical', group: 'Safety devices',
  subgroup: 'Circuit breaker', identifier: 'Q', price: 0, currency: 'EUR', price_unit: 1, pack_quantity: 1, quantity_unit: 'pcs',
  voltage: '230/400 V AC', current: '25 A', power: '', tech_data: 'Characteristic: C\nPoles: 3', certificates: '',
  datasheet: 'https://www.se.com/it/it/product/A9F79325/', width: 54, height: 85, depth: 78.5, weight: 0.375, mounting: 'Mounting rail 35 mm',
  functions: [{ kind: 'Breaker3', pins: '1 3 5 2 4 6', description: '' }], accessories: ['SE.A9A26904'],
  licence: 'Apache-2.0; compiled by someone (OpenWiring) from the public technical data of Schneider Electric',
};
const LUMINAIRE = {
  number: 'LDV.X1', type_number: 'X1', order_number: '4058075000001', manufacturer: 'LEDVANCE', supplier: '', description: 'Downlight',
  note: 'Hinweis', descriptions: { de: 'Einbauleuchte', it: 'Faretto' }, top_group: 'Electrical', group: 'Lighting', subgroup: 'Luminaire',
  identifier: 'E', price: 12.5, currency: 'EUR', price_unit: 1, pack_quantity: 10, quantity_unit: 'pcs', voltage: '230 V AC', current: '',
  power: '9 W', tech_data: 'Luminous flux: 1020 lm', certificates: 'CE', datasheet: '', links: [{ kind: 'Manual', url: 'https://example.com/m.pdf', title: 'Manual' }],
  width: 90, height: 90, depth: 40, weight: 0, mounting: 'Ceiling', mounting_data: { wall_mount: true, power_loss: 9, door_cutouts: [{ shape: { round: { d: 52 } } }] },
  functions: [{ kind: 'Generic', pins: 'L N', description: 'Supply', channel: 'X' }, { kind: 'Terminal', pins: '', description: '' }],
  plan_symbol: 'inst_light', accessories: [], accessory: true, accessory_mount: 'Front', fits: ['LDV.BASE'],
  connection_points: [{ pin: 'L', pos: [1, 2, 3], exit: 'Front' }], successor: 'LDV.X2', licence: 'Apache-2.0', future_field: { a: 1 },
};

const roundTrip = (item: Record<string, unknown>, lang = 'it') => oecItemFromPart(partFromOecItem(item, { lang }), { lang });

describe('item di OpenECraft', () => {
  it('torna identico, anche nell\'ordine dei campi', () => {
    for (const item of [BREAKER, LUMINAIRE]) expect(JSON.stringify(roundTrip(item))).toBe(JSON.stringify(item));
    expect(JSON.stringify(roundTrip(LUMINAIRE, 'en'))).toBe(JSON.stringify(LUMINAIRE));
  });

  it('dà i campi propri all\'articolo', () => {
    const p = partFromOecItem(LUMINAIRE, { lang: 'it' });
    expect([p.descr1, p.descriptions?.en, p.identifier, p.techData, p.mounting, p.powerLoss, p.accessory, p.accessoryMount, p.fits])
      .toEqual(['Faretto', 'Downlight', 'E', 'Luminous flux: 1020 lm', 'Ceiling', 9, true, 'Front', ['LDV.BASE']]);
    const b = partFromOecItem(BREAKER);
    expect(b.functionTemplates.map(f => f.connections.join('-'))).toEqual(['1-2', '3-4', '5-6']);
    expect(b.docs?.[0]).toMatchObject({ path: BREAKER.datasheet, kind: 'datasheet' });
  });

  it('la descrizione italiana cambiata nell\'app va in descriptions.it, l\'inglese resta', () => {
    const p = partFromOecItem(BREAKER);
    const item = oecItemFromPart({ ...p, descr1: 'Interruttore magnetotermico 3P C25' });
    expect([item.description, item.descriptions]).toEqual([BREAKER.description, { it: 'Interruttore magnetotermico 3P C25' }]);
  });

  it('legge gli attributi delle versioni precedenti', () => {
    const old: Part = {
      partNr: 'SE.A9A26924', descr1: 'Contatto ausiliario iOF', functionTemplates: [], note: 'Contacts: 1 changeover\nnota',
      attrs: { 'Lettera di sigla': 'Q', 'Dati tecnici': 'Contacts: 1 changeover', Accessorio: 'sì', 'Montaggio accessorio': 'Left', 'OpenECraft descrizione': 'Auxiliary contact iOF', Montaggio: 'Mounting rail 35 mm' },
    };
    const item = oecItemFromPart(old);
    expect([item.description, item.descriptions, item.identifier, item.tech_data, item.note, item.accessory, item.accessory_mount, item.mounting])
      .toEqual(['Auxiliary contact iOF', { it: 'Contatto ausiliario iOF' }, 'Q', 'Contacts: 1 changeover', 'nota', true, 'Left', 'Mounting rail 35 mm']);
  });

  it('non invia i campi del server', () => {
    const item = oecItemFromPart(partFromOecItem({ ...BREAKER, revision: 7, catalog: 'se', modified: 1 }));
    expect(['revision', 'catalog', 'modified'].some(k => k in item)).toBe(false);
  });

  const dir = process.env.OEC_CATALOGS;
  it.runIf(!!dir && existsSync(dir))('tutti i file dei cataloghi di OpenECraft tornano identici', () => {
    const bad: string[] = [];
    let n = 0;
    for (const cat of readdirSync(dir!)) {
      const parts = join(dir!, cat, 'parts');
      if (!existsSync(parts)) continue;
      for (const pre of readdirSync(parts)) for (const f of readdirSync(join(parts, pre))) {
        const item = JSON.parse(readFileSync(join(parts, pre, f), 'utf8')).item;
        n++;
        if (JSON.stringify(roundTrip(item)) !== JSON.stringify(item)) bad.push(`${cat}/${pre}/${f}`);
      }
    }
    expect(n).toBeGreaterThan(500);
    expect(bad).toEqual([]);
  });
});
