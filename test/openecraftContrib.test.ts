import { describe, it, expect } from 'vitest';
import {
  parseOecRules, proposeDrafts, checkDrafts, contributionFiles, prText, oecFunctions, bumpedCatalog, nextVersion,
  catalogPrefix, catalogNumbers, fixCrossSections, branchName, defaultFunctions, ownItem, rememberDraft, type OecTarget,
} from '../src/io/openecraftContrib';
import type { Part } from '../src/model/types';

// Estratto di crates/openecraft-parts/src/part.rs di OpenECraft (master del 26/12/2026), nella stessa forma
const PART_RS = `
pub const PRODUCT_GROUPS: &[(&str, &[&str])] = &[
    ("Relays, contactors", &["Power contactor", "Auxiliary contact block", "Relay"]),
    ("Safety devices", &["Motor protection switch", "Circuit breaker", "Residual current device", "Auxiliary switch", "Main switch"]),
    ("Terminals", &["Feed-through terminal", "PE terminal", "Fuse terminal", "End bracket", "Jumper", "Accessories"]),
    (
        "Mounting",
        &[
            "Mounting rail", "Cable duct",
        ],
    ),
];

/// Kinds of functions in a function template.
#[derive(Clone, Copy)]
pub enum FnKind {
    Coil,
    MainContacts3,
    MainContacts4,
    No,
    Nc,
    Changeover,
    #[serde(rename(serialize = "Disconnector3"))]
    Disconnector4,
    Disconnector3,
    Breaker1,
    Breaker2,
    Breaker3,
    Breaker4,
    ResidualCurrent,
    Terminal,
    #[default]
    Generic,
}

impl FnKind {
}
`;

const rules = parseOecRules(PART_RS);
const target: OecTarget = {
  id: 'schneider_electric', manufacturer: 'Schneider Electric', prefix: 'SE',
  catalogJson: '{\n  "catalog": {\n    "id": "schneider_electric",\n    "version": "2026.3",\n    "licence": "Apache-2.0"\n  },\n  "part_links": []\n}\n',
  numbers: new Set(['se.a9f74206']),
};
const pole = (a: string, b: string, description = 'Polo interruttore') => ({ pos: 0, description, connections: [a, b] });
const base = (o: Partial<Part>): Part => ({ partNr: '', functionTemplates: [], attrs: {}, ...o });

const parts: Part[] = [
  base({
    partNr: 'SCH.A9F75206', typeNr: 'A9F75206', orderNr: 'A9F75206', manufacturer: 'Schneider Electric', productGroup: 'MAGNETOTERMICO',
    descr1: 'Interruttore magnetotermico iC60N 2P C6', current: '6 A', voltage: '400 V AC', width: 36, height: 85, depth: 78.5, weight: 0.25,
    docs: [{ name: 'Scheda', path: 'https://www.se.com/it/it/product/A9F75206/', kind: 'datasheet' }],
    functionTemplates: [pole('1', '2'), pole('3', '4')], attrs: { Accessori: 'SCH.A9A26904' },
  }),
  base({
    partNr: 'SCH.A9A26904', typeNr: 'A9A26904', manufacturer: 'Schneider Electric', descr1: 'Contatto ausiliario iOF',
    docs: [{ name: 'Scheda', path: 'https://www.se.com/it/it/product/A9A26904/' }], width: 9, height: 86, depth: 73, weight: 0.032,
    functionTemplates: [{ pos: 1, description: 'Contatto in scambio', connections: ['11', '12', '14'] }],
  }),
  base({ partNr: 'SCH.A9F74206', typeNr: 'A9F74206', manufacturer: 'Schneider Electric', descr1: 'già da loro' }),
];

describe('invio a OpenECraft: regole lette da part.rs', () => {
  it('gruppi, sottogruppi (anche su più righe) e tipi di funzione', () => {
    expect(rules.groups['Safety devices']).toContain('Circuit breaker');
    expect(rules.groups.Mounting).toEqual(['Mounting rail', 'Cable duct']);
    expect(rules.kinds.has('Disconnector4')).toBe(true);
    expect(rules.kinds.has('Generic')).toBe(true);
    expect(rules.kinds.has('Breaker7')).toBe(false);
  });
  it('prefisso e codici del catalogo dai percorsi dei file', () => {
    const paths = ['schneider_electric/parts/SE/A.json', 'schneider_electric/parts/SE/B.json', 'schneider_electric/parts/X/C.json', 'schneider_electric/catalog.json'];
    expect(catalogPrefix(paths)).toBe('SE');
    expect([...catalogNumbers(paths)]).toEqual(['se.a', 'se.b', 'x.c']);
  });
});

describe('invio a OpenECraft: proposte', () => {
  const drafts = proposeDrafts(parts, rules, target, 'elconfa');
  const [mcb, iof, dup] = drafts;
  it('codice con il prefisso del catalogo, sottogruppo, sigla e funzioni a più poli', () => {
    expect(mcb.number).toBe('SE.A9F75206');
    expect([mcb.group, mcb.subgroup, mcb.identifier]).toEqual(['Safety devices', 'Circuit breaker', 'Q']);
    expect(mcb.functions).toEqual([{ kind: 'Breaker2', pins: '1 3 2 4', description: '' }]);
    expect(mcb.accessories).toEqual(['SE.A9A26904']);
    expect(mcb.description).not.toMatch(/Interruttore/);
    expect(mcb.licence).toBe('Apache-2.0; compiled by elconfa (OpenWiring) from the public technical data of Schneider Electric (se.com)');
  });
  it('l\'accessorio nominato è marcato «accessory» con il lato (iOF a sinistra, come ha corretto il responsabile)', () => {
    expect([iof.subgroup, iof.accessory, iof.accessory_mount]).toEqual(['Auxiliary switch', true, 'Left']);
    expect(iof.functions).toEqual([{ kind: 'Changeover', pins: '11 12 14', description: '' }]);
  });
  it('gli articoli che ci sono già restano fuori', () => {
    expect(dup.include).toBe(false);
  });
  it('ponticello senza funzioni nel sottogruppo Jumper; morsetto con la funzione Terminal senza punti', () => {
    expect(oecFunctions([pole('1', '2')], 'Jumper')).toEqual([]);
    expect(oecFunctions([], 'Feed-through terminal')).toEqual([{ kind: 'Terminal', pins: '', description: '' }]);
    const [t] = proposeDrafts([base({ partNr: 'WEI.1547610000', orderNr: '1547610000', typeNr: 'A2T 2.5', descr1: 'Morsetto a 2 piani 2,5mm2', terminal: { levels: 2 }, attrs: { Ponticello: 'WEI.1527690000' } })],
      rules, { ...target, prefix: 'WEI', manufacturer: 'Weidmüller' }, 'elconfa');
    expect([t.group, t.subgroup]).toEqual(['Terminals', 'Feed-through terminal']);
    expect(t.tech_data).toBe('Jumper: WEI.1527690000');
  });
  it('differenziale: polo e neutro in una funzione sola', () => {
    expect(oecFunctions([pole('1', '2', 'Polo differenziale'), pole('N', "N'", 'Polo differenziale')], 'Residual current device'))
      .toEqual([{ kind: 'ResidualCurrent', pins: "1 N 2 N'", description: '' }]);
  });
  it('sezionatore a 4 poli scritto Disconnector3 con 8 punti', () => {
    const t = ['1', '3', '5', '7'].map(a => pole(a, String(Number(a) + 1), 'Polo sezionatore'));
    expect(oecFunctions(t, 'Main switch')).toEqual([{ kind: 'Disconnector3', pins: '1 3 5 7 2 4 6 8', description: '' }]);
  });
  it('sezioni nel formato «2.5 mm²»', () => {
    expect(fixCrossSections('2,5mm2 e 4.0 mm² e 6 mmq')).toBe('2.5 mm² e 4 mm² e 6 mm²');
  });
});

describe('invio a OpenECraft: controllo', () => {
  it('le bozze proposte passano; gli errori tipici si vedono', () => {
    const drafts = proposeDrafts(parts, rules, target, 'elconfa');
    drafts[0].description = 'Miniature circuit breaker iC60N 2P C6'; drafts[1].description = 'Auxiliary contact iOF, 1 changeover';
    expect(checkDrafts(drafts, rules, target).filter(p => p.error)).toEqual([]);
    const bad = drafts.map(d => ({ ...d }));
    bad[0] = { ...bad[0], number: 'SCH.A9F75206', subgroup: 'Magnetotermici', voltage: '400', datasheet: '', identifier: '' };
    bad[1] = { ...bad[1], include: false };
    const found = checkDrafts(bad, rules, target);
    const fields = found.filter(p => p.error).map(p => p.field);
    expect(fields).toEqual(expect.arrayContaining(['number', 'voltage', 'identifier', 'accessories']));
    // Come OpenECraft (OW-B04, OW-B05): sottogruppo fuori elenco e scheda tecnica mancante sono avvisi
    expect(found.filter(p => p.field === 'subgroup' || p.field === 'datasheet').map(p => p.error)).toEqual([false, false]);
    expect(checkDrafts([{ ...drafts[0], datasheet: 'scheda.pdf' }], rules, target).filter(p => p.field === 'datasheet').map(p => p.error)).toEqual([true]);
  });
  it('unità ammesse come OpenECraft (OW-B06)', () => {
    const [d] = proposeDrafts([parts[0]], rules, target, 'x');
    d.description = 'Miniature circuit breaker iC60N 2P C6';
    for (const [voltage, current, power] of [['230 VAC', '10 AX', '405 Wp'], ['24 VDC', '50 µA', '4.8 kWh'], ['400 V', '16 A', '3 kvar']])
      expect(checkDrafts([{ ...d, voltage, current, power }], rules, target).filter(p => ['voltage', 'current', 'power'].includes(p.field))).toEqual([]);
    expect(checkDrafts([{ ...d, voltage: '230', current: '10 X', power: '5 kg' }], rules, target).filter(p => p.error && ['voltage', 'current', 'power'].includes(p.field)).map(p => p.field)).toEqual(['voltage', 'current', 'power']);
  });
  it('funzioni negli accessori e funzioni sconosciute', () => {
    const [d] = proposeDrafts([parts[0]], rules, target, 'x');
    const p = checkDrafts([{ ...d, subgroup: 'Jumper', group: 'Terminals', functions: [{ kind: 'Breaker9', pins: '1 2', description: '' }] }], rules, target);
    expect(p.map(x => x.text).join('|')).toMatch(/senza funzioni.*Breaker9|Breaker9.*senza funzioni/);
  });
});

describe('invio a OpenECraft: file', () => {
  it('file degli articoli, catalog.json con la versione alzata e frammento di changelog', async () => {
    const drafts = proposeDrafts(parts, rules, target, 'elconfa');
    const branch = branchName(target, new Date('2026-12-27T10:00:00Z'));
    expect(branch).toBe('schneider-electric-openwiring-parts-20261227');
    const files = await contributionFiles(drafts, target, branch);
    expect(files.map(f => f.path)).toEqual([
      'crates/openecraft-parts/catalogs/schneider_electric/parts/SE/A9F75206.json',
      'crates/openecraft-parts/catalogs/schneider_electric/parts/SE/A9A26904.json',
      'crates/openecraft-parts/catalogs/schneider_electric/catalog.json',
      'changelog.d/schneider-electric-openwiring-parts-20261227.md',
    ]);
    const f = JSON.parse(files[1].text);
    // Stesso id e stessi campi del file accettato da nilres (SE.A9A26904, #1819)
    expect(f.id).toBe('f81e537c81a1b5471c7c657c863fccfb');
    expect(Object.keys(f)).toEqual(['id', 'name', 'format', 'kind', 'standard', 'key', 'item']);
    expect(f.item.accessory).toBe(true);
    expect(f.item.accessory_mount).toBe('Left');
    expect(files[2].text).toContain('"version": "2026.4"');
    expect(files[2].text.split('\n').length).toBe(target.catalogJson.split('\n').length);
    expect(files[3].text).toMatch(/^- \*\*Schneider Electric catalog:\*\* 2 more parts: A9F75206 and A9A26904\.\n$/);
    const pr = prText(drafts, target, 'elconfa', branch);
    expect(pr.title).toBe('Schneider Electric: 2 parts from OpenWiring (A9F75206 and A9A26904)');
    expect(pr.body).toContain('| SE.A9F75206 | A9F75206 | Safety devices / Circuit breaker |');
  });
  it('versione del catalogo', () => {
    expect(nextVersion('2026.3', 2026)).toBe('2026.4');
    expect(nextVersion('2025.7', 2026)).toBe('2026.1');
    expect(nextVersion('2026-12-01', 2026)).toBe('2026.1');
    expect(() => bumpedCatalog('{}')).toThrow();
  });
});

describe('invio a OpenECraft: funzioni proposte per gli articoli senza modello funzione', () => {
  // Marcature di serie, come negli articoli accettati in OpenECraft (PR #1819)
  const k = (sub: string, text: string) => defaultFunctions(sub, text).map(f => `${f.kind}:${f.pins}`);
  it('interruttori, differenziali, contattori, contatti e prese', () => {
    expect(k('Circuit breaker', 'Interruttore magnetotermico iC60N 4P D 20A')).toEqual(['Breaker4:1 3 5 7 2 4 6 8']);
    expect(k('Residual current device', 'iCV40N 3P+N C 16A')).toEqual(["ResidualCurrent:1 3 5 N 2 4 6 N'"]);
    expect(k('Residual current device', 'Interruttore differenziale, 2P, 25 A')).toEqual(["ResidualCurrent:1 N 2 N'"]);
    expect(k('Power contactor', 'Contattore TeSys LP1-K - 4 poli')).toEqual(['Coil:A1 A2', 'MainContacts4:1 3 5 7 2 4 6 8']);
    expect(k('Auxiliary contact block', 'Contatto ausiliario - 1NO + 1NC')).toEqual(['No:53 54', 'Nc:61 62']);
    expect(k('Auxiliary switch', 'iOF')).toEqual(['Changeover:11 12 14']);
    expect(k('Socket outlet', 'Presa fissa da parete 16A 380V 3P+N+T')).toEqual(['SocketOutlet:L1 L2 L3 N PE']);
    expect(k('Circuit breaker', 'senza poli')).toEqual([]);
  });
  it('il contatto iOF non diventa un differenziale per la parola «iID»', () => {
    const [d] = proposeDrafts([base({ partNr: 'SCH.A9A26904', typeNr: 'A9A26904', descr1: 'Contatto ausiliario Acti9 iOF per iC40/iC60/iID/iSW-NA/RCA/ARA' })], rules, target, 'x');
    expect([d.subgroup, d.accessory_mount]).toEqual(['Auxiliary switch', 'Left']);
  });
  it('dopo l\'invio l\'articolo ricorda le scelte; il confronto con OpenECraft parte dall\'articolo com\'è', () => {
    const [d] = proposeDrafts([parts[0]], rules, target, 'x');
    const kept = rememberDraft(parts[0], d);
    expect([kept.subGroup, kept.identifier, kept.functionTemplates.map(f => f.connections.join('-'))]).toEqual(['Circuit breaker', 'Q', ['1-2', '3-4']]);
    // Il gruppo diventa quello di OpenECraft
    expect(kept.productGroup).toBe('Safety devices');
    const own = ownItem(parts[1], proposeDrafts([parts[1]], rules, target, 'x')[0]);
    expect([own.subgroup, own.identifier, own.accessory]).toEqual(['', '', undefined]);
  });
});
