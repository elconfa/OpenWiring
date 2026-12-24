// Campi degli articoli per lo scambio con OpenECraft e la libreria della comunità (punto 207)
import { describe, it, expect } from 'vitest';
import { withUnit, parsePartsXml, exportPartsXml } from '../src/io/eplanXml';
import { oecItem } from '../src/io/openecraftExport';
import { sharedPart, installedPart } from '../src/model/communityItems';
import type { Part } from '../src/model/types';

const part: Part = {
  partNr: 'SIE.3RT2015-1BB41', manufacturer: 'Siemens', descr1: 'Contattore', productGroup: 'Contattori', subGroup: 'Contattori di potenza',
  voltage: '24 V DC', current: '7 A', power: '3 kW', price: 30, currency: 'CHF', priceUnit: 1, packQty: 10, qtyUnit: 'pz',
  license: 'dalla scheda tecnica del costruttore', functionTemplates: [], attrs: {},
};

describe('campi nuovi degli articoli', () => {
  it('unità dei valori elettrici EPLAN', () => {
    expect(withUnit('690', 'V')).toBe('690 V');
    expect(withUnit('24V', 'V', 'DC')).toBe('24V DC');
    expect(withUnit('24V DC', 'V', 'DC')).toBe('24V DC');
    expect(withUnit('380-480', 'V', 'AC 50/60 Hz')).toBe('380-480 V AC 50/60 Hz');
    expect(withUnit('0', 'A')).toBeUndefined();
    expect(withUnit('10,000A', 'A')).toBe('10,000A');
  });
  it('import ed export XML di EPLAN', () => {
    const xml = '<partsmanagement><part P_ARTICLE_PARTNR="X.1" P_ARTICLE_VOLTAGE="230" P_ARTICLE_VOLTAGETYPE="AC" P_ARTICLE_ELECTRICALCURRENT="16A" P_ARTICLE_PRODUCTSUBGROUP="Prese" P_ARTICLE_PACKAGINGQUANTITY="5" P_ARTICLE_PRICEUNIT="0"/></partsmanagement>';
    const p = parsePartsXml(xml).parts[0];
    expect([p.voltage, p.current, p.subGroup, p.packQty, p.priceUnit]).toEqual(['230 V AC', '16A', 'Prese', 5, undefined]);
    expect(exportPartsXml([part])).toContain('P_ARTICLE_VOLTAGE="24 V DC"');
  });
  it('export per OpenECraft', () => {
    const it = oecItem(part, 'Apache-2.0');
    expect([it.subgroup, it.voltage, it.current, it.power, it.currency, it.pack_quantity, it.quantity_unit, it.licence])
      .toEqual(['Contattori di potenza', '24 V DC', '7 A', '3 kW', 'CHF', 10, 'pz', 'dalla scheda tecnica del costruttore']);
    expect(oecItem({ ...part, license: undefined }, 'Apache-2.0').licence).toBe('Apache-2.0');
  });
  it('libreria della comunità: dati tecnici sì, dati commerciali no', () => {
    const s = sharedPart(part, 'Mario');
    expect([s.subGroup, s.voltage, s.current, s.power]).toEqual(['Contattori di potenza', '24 V DC', '7 A', '3 kW']);
    for (const k of ['price', 'currency', 'priceUnit', 'packQty', 'qtyUnit', 'license']) expect(s[k]).toBeUndefined();
    const oec = installedPart({ id: 'comm:oec-1', h: 'h', path: 'parts/x.ecpart', partNr: 'SIE.1' } as never,
      JSON.stringify({ format: 'openwiring-articolo', partNr: 'SIE.1', voltage: '24 V', community: { author: 'OpenECraft contributors', license: 'Apache-2.0', upstream: 'https://github.com/nilres/OpenECraft' } }));
    expect(oec.voltage).toBe('24 V');
    expect(oec.license).toBe('Apache-2.0 · https://github.com/nilres/OpenECraft');
  });
});

import { serverPart, updatedPart, fromServer, takenRevision } from '../src/io/openecraftServer';
describe('server di OpenECraft', () => {
  const item = { number: 'SIE.3RT2015-1BB41', type_number: '3RT2015-1BB41', order_number: '', manufacturer: 'Siemens', description: 'Contactor', voltage: '24 V DC', width: 45, weight: 0,
    catalog: 'siemens', revision: 55, licence: 'Compiled by the OpenECraft contributors from public data of Siemens', links: [{ kind: 'ProductPage', url: 'https://example.com/p' }], functions: [{ kind: 'Coil', pins: 'A1 A2' }] };
  it('articolo preso: campi, licenza, revisione', () => {
    const p = serverPart(item);
    expect([p.partNr, p.orderNr, p.weight, p.voltage, p.license]).toEqual(['SIE.3RT2015-1BB41', undefined, undefined, '24 V DC', item.licence]);
    expect(fromServer(p)).toBe(true);
    expect(takenRevision(p)).toBe(55);
    expect(p.docs?.[0].path).toBe('https://example.com/p');
  });
  it('aggiornamento: restano prezzo, fornitore, simbolo e PDF propri', () => {
    const own = { ...serverPart(item), price: 12, supplier: 'Rossi', symbolId: 'mio', docs: [{ name: 'PDF', path: '/Users/x/a.pdf' }], attrs: { Mio: '1' } };
    const u = updatedPart(own, serverPart({ ...item, revision: 60, voltage: '24 V DC (UC)' }));
    expect([u.price, u.supplier, u.symbolId, u.voltage, takenRevision(u), u.attrs.Mio]).toEqual([12, 'Rossi', 'mio', '24 V DC (UC)', 60, '1']);
    expect(u.docs?.map(d => d.path)).toEqual(['/Users/x/a.pdf', 'https://example.com/p']);
  });
});
