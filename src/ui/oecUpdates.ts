// Aggiornamenti da OpenECraft: articoli presi dai cataloghi su GitHub cambiati da allora, articoli presi dal
// server con una revisione nuova e correzioni del responsabile agli articoli inviati (dopo l'unione della PR).
// Il controllo si fa da Articoli ▸ OpenECraft su GitHub e all'avvio (al massimo una volta al giorno, si spegne in
// Impostazioni ▸ Aggiornamenti), solo nell'app installata.
import { useStore } from '../model/store';
import type { Part } from '../model/types';
import { withFullParts } from './partsDbSync';
import { listCatalogDirs, catalogFiles, downloadCatalog, rawFile, prState, loadRules, loadTarget, catalogFor } from '../io/openecraftGithub';
import { fromGithub, githubPart, takenFile, loadSent, saveSent, itemOf, itemChanges, applyChanges, localNumber, type OecSent, type FieldChange } from '../io/openecraftSync';
import { proposeDrafts, ownItem, draftPath } from '../io/openecraftContrib';
import { fromServer, takenRevision, oecFetch } from '../io/openecraftServer';
import { updatedPart } from '../io/openecraftServer';
import { OPENECRAFT_PART } from '../model/communityItems';
import { tx } from '../i18n/ui';

const st = () => useStore.getState();

export interface TakenUpdate { own: Part; remote: Part }
export interface Correction { sent: OecSent; upstream: Record<string, unknown>; changes: FieldChange[] }

/** Articoli presi dai cataloghi su GitHub che lì sono cambiati */
export async function githubUpdates(progress?: (s: string) => void): Promise<TakenUpdate[]> {
  const taken = await withFullParts(st().library.filter(fromGithub), false);
  const byCat = new Map<string, { part: Part; path: string; sha: string }[]>();
  for (const p of taken) { const f = takenFile(p); if (f) byCat.set(f.catalog, [...(byCat.get(f.catalog) ?? []), { part: p, path: f.path, sha: f.sha }]); }
  if (!byCat.size) return [];
  const dirs = await listCatalogDirs();
  const out: TakenUpdate[] = [];
  for (const [id, list] of byCat) {
    const dir = dirs.find(d => d.id === id);
    if (!dir) continue;
    progress?.(tx('Controllo del catalogo {0}…', id));
    const files = await catalogFiles(dir);
    const changed = list.filter(x => files.has(x.path) && files.get(x.path) !== x.sha);
    if (!changed.length) continue;
    const cat = await downloadCatalog(dir, undefined, new Set(changed.map(x => x.path)));
    for (const r of cat.parts) {
      const own = changed.find(x => x.part.partNr === r.number)?.part;
      if (own) out.push({ own, remote: githubPart(r, cat) });
    }
  }
  return out;
}

/** Articoli presi dal server di OpenECraft con una revisione nuova */
export async function serverUpdates(): Promise<number> {
  const taken = st().library.filter(fromServer);
  if (!taken.length) return 0;
  const full = new Map((await withFullParts(taken, false)).map(p => [p.partNr, p]));
  const remote = await oecFetch(taken.map(p => p.partNr));
  return remote.filter(r => (r.revision ?? 0) > takenRevision(full.get(r.number) ?? taken[0])).length;
}

/** Stato delle PR degli invii e correzioni del responsabile negli articoli unite */
export async function corrections(progress?: (s: string) => void): Promise<Correction[]> {
  const sent = await loadSent();
  const prs = [...new Set(sent.filter(s => s.pr && s.state === 'open').map(s => s.pr))];
  for (const n of prs) {
    progress?.(tx('Stato della pull request #{0}…', n));
    const state = await prState(n);
    for (const s of sent) if (s.pr === n) s.state = state;
  }
  if (prs.length) await saveSent(sent);
  const out: Correction[] = [];
  for (const s of sent.filter(x => x.state === 'merged')) {
    progress?.(tx('Lettura di {0}…', s.number));
    let text: string;
    try { text = await rawFile(s.path); } catch { continue; }
    const upstream = itemOf(text);
    if (!upstream) continue;
    out.push({ sent: s, upstream, changes: itemChanges(s.item, upstream) });
  }
  return out;
}

/** Applica le correzioni scelte agli articoli propri e segna gli invii come ripresi */
export async function applyCorrections(list: Correction[]): Promise<number> {
  const sent = await loadSent();
  const lib = st().library;
  const local = localNumber(lib, sent);
  const own = new Map((await withFullParts(lib.filter(p => list.some(c => c.sent.partNr === p.partNr)), true)).map(p => [p.partNr, p]));
  const parts: Part[] = [];
  for (const c of list) {
    const p = own.get(c.sent.partNr);
    if (p && c.changes.length) parts.push(applyChanges(p, c.upstream, c.changes, local));
    const s = sent.find(x => x.partNr === c.sent.partNr && x.number === c.sent.number);
    if (s) { s.item = c.upstream; s.state = 'applied'; }
  }
  if (parts.length) st().replaceParts(parts);
  await saveSent(sent);
  return parts.length;
}

/**
 * Articoli propri già in OpenECraft con la licenza «compiled by … (OpenWiring)» (inviati prima che l'app tenesse
 * traccia degli invii): si collegano come inviati e uniti, con come base i dati che l'app proporrebbe oggi.
 */
export async function linkEarlierSends(progress?: (s: string) => void): Promise<number> {
  const sent = await loadSent();
  const mine = st().library.filter(p => !OPENECRAFT_PART.test(p.source ?? '') && p.manufacturer && !sent.some(s => s.partNr === p.partNr));
  if (!mine.length) return 0;
  const [rules, dirs] = await Promise.all([loadRules(), listCatalogDirs()]);
  const byDir = new Map<string, Part[]>();
  for (const p of mine) { const d = catalogFor(p.manufacturer!, dirs); if (d) byDir.set(d.id, [...(byDir.get(d.id) ?? []), p]); }
  const date = new Date().toISOString().slice(0, 10);
  let n = 0;
  for (const [id, parts] of byDir) {
    progress?.(tx('Controllo del catalogo {0}…', id));
    const target = await loadTarget(dirs.find(d => d.id === id)!);
    const full = await withFullParts(parts, false);
    const drafts = proposeDrafts(full, rules, target, '');
    for (const d of drafts) {
      if (!target.numbers.has(d.number.toLowerCase())) continue;
      const path = draftPath(target, d.number);
      let item: Record<string, unknown> | undefined;
      try { item = itemOf(await rawFile(path)); } catch { continue; }
      if (!item || !/\(OpenWiring\)/.test(String(item.licence ?? ''))) continue;
      sent.push({ partNr: d.partNr, number: d.number, catalog: id, path, pr: 0, url: '', item: ownItem(full.find(p => p.partNr === d.partNr)!, d), state: 'merged', date });
      n++;
    }
  }
  if (n) await saveSent(sent);
  return n;
}

const PREF_ON = 'elettrocad.oecCheck';
const PREF_LAST = 'elettrocad.oecLast';
const DAY = 24 * 3600 * 1000;
export const oecCheckOn = () => { try { return localStorage.getItem(PREF_ON) !== '0'; } catch { return true; } };
export const setOecCheckOn = (on: boolean) => { try { if (on) localStorage.removeItem(PREF_ON); else localStorage.setItem(PREF_ON, '0'); } catch { /* preferenza non salvabile */ } };

/** Controllo all'avvio: solo se ci sono articoli presi da OpenECraft o inviati, una volta al giorno, in silenzio se GitHub non risponde */
export async function autoCheckOec(): Promise<void> {
  if (!oecCheckOn()) return;
  const lib = st().library;
  const sent = await loadSent();
  if (!lib.some(fromGithub) && !lib.some(fromServer) && !sent.some(s => s.state === 'open' || s.state === 'merged')) return;
  try {
    if (Date.now() - Number(localStorage.getItem(PREF_LAST) ?? 0) < DAY) return;
    localStorage.setItem(PREF_LAST, String(Date.now()));
  } catch { /* senza preferenze si controlla a ogni avvio */ }
  try {
    const [g, s, c] = await Promise.all([githubUpdates(), serverUpdates().catch(() => 0), corrections()]);
    const fixes = c.filter(x => x.changes.length).length;
    const merged = c.length;
    if (g.length || s || merged) {
      st().logMsg(tx('OpenECraft: {0} articoli presi sono cambiati, {1} articoli inviati sono stati accettati ({2} con correzioni del responsabile): Articoli ▸ OpenECraft su GitHub ▸ Aggiornamenti', g.length + s, merged, fixes), 'warn');
    }
  } catch { /* GitHub non risponde: si riprova domani */ }
}

/** Prende o aggiorna gli articoli scaricati; quelli propri con lo stesso codice restano come sono */
export async function takeParts(remote: Part[], label: string): Promise<{ added: number; updated: number; skipped: string[] }> {
  const lib = new Map(st().library.map(p => [p.partNr, p]));
  const skipped = remote.filter(p => { const l = lib.get(p.partNr); return l && !fromGithub(l) && !fromServer(l); }).map(p => p.partNr);
  const go = remote.filter(p => !skipped.includes(p.partNr));
  const existing = go.map(p => lib.get(p.partNr)).filter((p): p is Part => !!p);
  const own = new Map((await withFullParts(existing, true)).map(p => [p.partNr, p]));
  const fresh = go.filter(p => !own.has(p.partNr));
  const upd = go.filter(p => own.has(p.partNr)).map(p => updatedPart(own.get(p.partNr)!, p));
  if (fresh.length) st().addPartsToLibrary(fresh, label);
  if (upd.length) st().replaceParts(upd);
  return { added: fresh.length, updated: upd.length, skipped };
}
