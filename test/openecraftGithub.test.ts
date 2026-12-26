import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('../src/io/communityNet', () => ({
  savedToken: async () => 'tok',
  me: async () => ({ login: 'mario' }),
}));

import { setOecHttp, sendOecPullRequest, downloadCatalog, catalogFor, loadTarget } from '../src/io/openecraftGithub';
import { itemChanges, applyChanges, githubPart, takenFile, localNumber } from '../src/io/openecraftSync';
import type { Part } from '../src/model/types';

afterEach(() => setOecHttp());

type Req = { url: string; method?: string; body?: string; headers?: Record<string, string> };

describe('OpenECraft su GitHub: invio', () => {
  it('fork, un commit con tutti i file sopra il master attuale, ramo e pull request', async () => {
    const calls: Req[] = [];
    let refTries = 0;
    setOecHttp(async req => {
      calls.push(req);
      const u = req.url.replace('https://api.github.com', ''), m = req.method ?? 'GET';
      const ok = (o: unknown, status = 200) => ({ status, text: JSON.stringify(o) });
      if (m === 'POST' && u === '/repos/nilres/OpenECraft/forks') return ok({ full_name: 'mario/OpenECraft' }, 202);
      if (u === '/repos/mario/OpenECraft/git/ref/heads/master') return ok({ object: { sha: 'f0' } });
      if (u === '/repos/mario/OpenECraft/merge-upstream') return ok({});
      if (u === '/repos/nilres/OpenECraft/git/ref/heads/master') return ok({ object: { sha: 'c1' } });
      if (u === '/repos/nilres/OpenECraft/git/commits/c1') return ok({ tree: { sha: 't1' } });
      if (u === '/repos/mario/OpenECraft/git/blobs') return ok({ sha: `b${calls.length}` }, 201);
      if (u === '/repos/mario/OpenECraft/git/trees') return ok({ sha: 't2' }, 201);
      if (u === '/repos/mario/OpenECraft/git/commits') return ok({ sha: 'c2' }, 201);
      if (u === '/repos/mario/OpenECraft/git/refs') return ++refTries === 1 ? ok({ message: 'Reference already exists' }, 422) : ok({}, 201);
      if (u === '/repos/nilres/OpenECraft/pulls') return ok({ html_url: 'https://github.com/nilres/OpenECraft/pull/2000', number: 2000 }, 201);
      return ok({ message: 'unexpected' }, 404);
    });
    const files = [{ path: 'a/x.json', text: 'Weidmüller\n' }, { path: 'changelog.d/b.md', text: '- x\n' }];
    const r = await sendOecPullRequest(files, 'wago-openwiring-parts', { title: 'T', message: 'M', body: 'B' }, () => {}, async () => {});
    expect(r).toEqual({ url: 'https://github.com/nilres/OpenECraft/pull/2000', number: 2000, login: 'mario', branch: 'wago-openwiring-parts-2' });
    const tree = JSON.parse(calls.find(c => c.url.endsWith('/git/trees'))!.body!);
    expect(tree.base_tree).toBe('t1');
    expect(tree.tree.map((t: { path: string }) => t.path)).toEqual(['a/x.json', 'changelog.d/b.md']);
    const commit = JSON.parse(calls.find(c => c.url.endsWith('/mario/OpenECraft/git/commits'))!.body!);
    expect(commit).toEqual({ message: 'M', tree: 't2', parents: ['c1'] });
    const blob = JSON.parse(calls.find(c => c.url.endsWith('/git/blobs'))!.body!);
    expect(new TextDecoder().decode(Uint8Array.from(atob(blob.content), c => c.charCodeAt(0)))).toBe('Weidmüller\n');
    const pr = JSON.parse(calls.find(c => c.url.endsWith('/pulls'))!.body!);
    expect(pr).toMatchObject({ head: 'mario:wago-openwiring-parts-2', base: 'master', maintainer_can_modify: true });
    expect(calls.every(c => c.headers?.Authorization === 'Bearer tok')).toBe(true);
  });
});

const IOF = {
  number: 'SE.A9A26904', type_number: 'A9A26904', order_number: 'A9A26904', manufacturer: 'Schneider Electric',
  description: 'Auxiliary contact Acti9 iOF, 1 changeover', group: 'Safety devices', subgroup: 'Auxiliary switch', identifier: 'Q',
  voltage: '24 - 240 V AC', current: '6 A', tech_data: 'Contacts: 1 changeover\nWidth: 9 mm', datasheet: 'https://www.se.com/it/it/product/A9A26904/',
  width: 9, height: 86, depth: 73, weight: 0.032, functions: [{ kind: 'Changeover', pins: '11 12 14', description: '' }], accessories: [],
  licence: 'Apache-2.0; compiled by elconfa (OpenWiring) from the public technical data of Schneider Electric (se.com)',
};

describe('OpenECraft su GitHub: scaricamento', () => {
  it('catalogo dai file del ramo master, con lo SHA di ogni file', async () => {
    setOecHttp(async req => {
      if (req.url.includes('/git/trees/d1')) return { status: 200, text: JSON.stringify({ tree: [
        { path: 'catalog.json', sha: 's0', type: 'blob' }, { path: 'parts', sha: 'x', type: 'tree' },
        { path: 'parts/SE/A9A26904.json', sha: 'a'.repeat(40), type: 'blob' }, { path: 'logo.png', sha: 's9', type: 'blob' },
      ] }) };
      if (req.url.endsWith('/schneider_electric/catalog.json')) return { status: 200, text: JSON.stringify({ catalog: { id: 'schneider_electric', name: 'Schneider Electric', manufacturer: 'Schneider Electric', version: '2026.4' }, part_links: [] }) };
      if (req.url.endsWith('/parts/SE/A9A26904.json')) return { status: 200, text: JSON.stringify({ kind: 'part', item: { ...IOF, accessory: true, accessory_mount: 'Left' } }) };
      return { status: 404, text: '' };
    });
    const dir = { id: 'schneider_electric', sha: 'd1' };
    const cat = await downloadCatalog(dir);
    expect(cat.parts.map(p => p.number)).toEqual(['SE.A9A26904']);
    const p = githubPart(cat.parts[0], cat);
    expect(p.source).toBe('OpenECraft · GitHub schneider_electric 2026.4 (Apache-2.0)');
    expect(takenFile(p)).toEqual({ catalog: 'schneider_electric', path: 'parts/SE/A9A26904.json', sha: 'a'.repeat(40) });
    expect([p.attrs.Accessorio, p.attrs['Montaggio accessorio'], p.attrs['Dati tecnici']]).toEqual(['sì', 'Left', 'Contacts: 1 changeover\nWidth: 9 mm']);
    const t = await loadTarget(dir);
    expect([t.manufacturer, t.prefix, [...t.numbers]]).toEqual(['Schneider Electric', 'SE', ['se.a9a26904']]);
  });
  it('catalogo del costruttore', () => {
    const dirs = ['abb', 'schneider_electric', 'weidmueller', 'phoenix_contact'].map(id => ({ id, sha: '' }));
    expect(catalogFor('Weidmüller', dirs)?.id).toBe('weidmueller');
    expect(catalogFor('Schneider', dirs)?.id).toBe('schneider_electric');
    expect(catalogFor('Phoenix Contact', dirs)?.id).toBe('phoenix_contact');
    expect(catalogFor('Finder', dirs)).toBeUndefined();
  });
});

describe('OpenECraft su GitHub: correzioni del responsabile', () => {
  // Come nella PR #1819: l'iOF inviato senza «accessory», corretto da nilres con accessorio a sinistra
  const sent = { ...IOF, tech_data: 'Contacts: 1 changeover' };
  const upstream = { ...IOF, accessory: true, accessory_mount: 'Left' };
  it('si vedono solo i campi cambiati', () => {
    expect(itemChanges(sent, upstream).map(c => c.field).sort()).toEqual(['accessory', 'accessory_mount', 'tech_data']);
    expect(itemChanges(upstream, upstream)).toEqual([]);
  });
  it('si riprendono nell\'articolo proprio, con i codici della libreria', () => {
    const own: Part = { partNr: 'SCH.A9A26904', orderNr: 'A9A26904', manufacturer: 'Schneider Electric', descr1: 'Contatto ausiliario iOF', functionTemplates: [], attrs: {} };
    const lib: Part[] = [own, { partNr: 'SCH.A9F75206', orderNr: 'A9F75206', functionTemplates: [], attrs: {} }];
    const up = { ...upstream, accessories: ['SE.A9F75206'], description: 'Auxiliary contact iOF' };
    const changes = itemChanges(sent, up);
    const p = applyChanges(own, up, changes, localNumber(lib, []));
    expect(p.attrs.Accessorio).toBe('sì');
    expect(p.attrs['Montaggio accessorio']).toBe('Left');
    expect(p.attrs.Accessori).toBe('SCH.A9F75206');
    // La descrizione italiana resta; l'inglese va nell'attributo
    expect(p.descr1).toBe('Contatto ausiliario iOF');
    expect(p.attrs['OpenECraft descrizione']).toBe('Auxiliary contact iOF');
  });
});
