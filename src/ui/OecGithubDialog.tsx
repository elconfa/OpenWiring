// Articoli ▸ OpenECraft su GitHub: cataloghi da scaricare interi dal loro repository (ramo master) e
// aggiornamenti: articoli presi che sono cambiati e correzioni del responsabile agli articoli inviati.
import { useEffect, useState } from 'react';
import { useStore } from '../model/store';
import { listCatalogDirs, downloadCatalog, type OecCatalogDir } from '../io/openecraftGithub';
import { githubPart, FIELD_LABEL } from '../io/openecraftSync';
import { githubUpdates, corrections, applyCorrections, linkEarlierSends, takeParts, type TakenUpdate, type Correction } from './oecUpdates';
import { tx } from '../i18n/ui';

type Tab = 'catalogs' | 'updates';
const short = (s: string) => (s.length > 90 ? `${s.slice(0, 87)}…` : s);

export function OecGithubDialog({ onClose, initial = 'catalogs' }: { onClose: () => void; initial?: Tab }) {
  const st = useStore.getState;
  const [tab, setTab] = useState<Tab>(initial);
  const [dirs, setDirs] = useState<OecCatalogDir[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [updates, setUpdates] = useState<TakenUpdate[] | null>(null);
  const [fixes, setFixes] = useState<Correction[] | null>(null);
  const [pick, setPick] = useState<Set<string>>(new Set());

  const guard = async (label: string, job: () => Promise<void>) => {
    setBusy(label); setError(''); setInfo('');
    try { await job(); } catch (e) { setError((e as Error).message ?? String(e)); } finally { setBusy(''); }
  };
  useEffect(() => { void guard(tx('Lettura dei cataloghi…'), async () => setDirs(await listCatalogDirs())); }, []);
  useEffect(() => { if (tab === 'updates' && !updates && !fixes) void check(); }, [tab]);

  const download = () => guard(tx('Scaricamento…'), async () => {
    let added = 0, updated = 0;
    const skipped: string[] = [];
    for (const id of sel) {
      const dir = dirs.find(d => d.id === id)!;
      const cat = await downloadCatalog(dir, (n, t) => setBusy(tx('{0}: {1} di {2} file', id, n, t)));
      const r = await takeParts(cat.parts.map(p => githubPart(p, cat)), `OpenECraft ${id}`);
      added += r.added; updated += r.updated; skipped.push(...r.skipped);
    }
    setInfo(tx('{0} articoli nuovi, {1} aggiornati.', added, updated) + (skipped.length ? ` ${tx('{0} non presi perché nella libreria c\'è già un articolo tuo con lo stesso codice: {1}', skipped.length, skipped.slice(0, 8).join(', '))}` : ''));
    st().logMsg(tx('OpenECraft su GitHub: {0} articoli nuovi, {1} aggiornati (dati da verificare con il costruttore prima di ordinare)', added, updated));
    setSel(new Set());
  });

  const check = () => guard(tx('Controllo degli aggiornamenti…'), async () => {
    const [u, c] = [await githubUpdates(setBusy), await corrections(setBusy)];
    setUpdates(u); setFixes(c);
    setPick(new Set([...u.map(x => `u:${x.own.partNr}`), ...c.filter(x => x.changes.length && x.sent.state !== 'applied').map(x => `c:${x.sent.partNr}`)]));
  });
  const link = () => guard(tx('Ricerca degli articoli inviati prima…'), async () => {
    const n = await linkEarlierSends(setBusy);
    setInfo(n ? tx('{0} articoli tuoi trovati in OpenECraft e collegati.', n) : tx('Nessun articolo tuo nuovo trovato in OpenECraft.'));
    setUpdates(null); setFixes(null);
    await check();
  });
  const apply = () => guard(tx('Aggiornamento della libreria…'), async () => {
    const u = (updates ?? []).filter(x => pick.has(`u:${x.own.partNr}`));
    const c = (fixes ?? []).filter(x => pick.has(`c:${x.sent.partNr}`));
    if (u.length) await takeParts(u.map(x => x.remote), 'OpenECraft');
    const n = c.length ? await applyCorrections(c) : 0;
    st().logMsg(tx('OpenECraft: {0} articoli aggiornati, correzioni riprese in {1} articoli tuoi', u.length, n));
    setUpdates(null); setFixes(null);
    await check();
    setInfo(tx('{0} articoli aggiornati, correzioni riprese in {1} articoli tuoi.', u.length, n));
  });
  const toggle = (set: Set<string>, k: string, f: (s: Set<string>) => void) => { const x = new Set(set); if (x.has(k)) x.delete(k); else x.add(k); f(x); };
  const pending = (fixes ?? []).filter(x => x.changes.length);
  const waiting = (fixes ?? []).length - pending.length;

  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal wide part-search community" onMouseDown={e => e.stopPropagation()} role="dialog" aria-label={tx('OpenECraft su GitHub')}>
        <h3>{tx('OpenECraft su GitHub')}</h3>
        <div className="tabs-row">
          <button className={tab === 'catalogs' ? 'on' : ''} onClick={() => setTab('catalogs')}>{tx('Cataloghi')}</button>
          <button className={tab === 'updates' ? 'on' : ''} onClick={() => setTab('updates')}>{tx('Aggiornamenti')}</button>
        </div>
        {busy && <p className="small muted">{busy}</p>}
        {error && <p className="small error">{error}</p>}
        {info && <p className="small">{info}</p>}
        {tab === 'catalogs' && <>
          <p className="small muted">{tx('Cataloghi dei costruttori nel repository di OpenECraft (licenza Apache-2.0), come sono ora sul ramo principale. Gli articoli scaricati vanno nella tua libreria; quelli tuoi con lo stesso codice non si toccano.')}</p>
          <div className="part-search-results oec-catalogs">
            {dirs.map(d => <label key={d.id} className="inline"><input type="checkbox" checked={sel.has(d.id)} onChange={() => toggle(sel, d.id, setSel)} /> {d.id}</label>)}
          </div>
        </>}
        {tab === 'updates' && <>
          <p className="small muted">{tx('Articoli presi da GitHub che lì sono cambiati, e articoli che hai inviato: quando la pull request è unita, qui vedi cosa ha corretto il responsabile e lo riprendi nella tua libreria (la tua descrizione italiana resta; quella inglese va nell\'attributo «OpenECraft descrizione»).')}</p>
          <div className="part-search-results">
            {updates && updates.length > 0 && <>
              <h4>{tx('Articoli presi cambiati in OpenECraft')}</h4>
              {updates.map(u => <label key={u.own.partNr} className="inline"><input type="checkbox" checked={pick.has(`u:${u.own.partNr}`)} onChange={() => toggle(pick, `u:${u.own.partNr}`, setPick)} /> <span className="mono">{u.own.partNr}</span> {u.remote.descr1}</label>)}
            </>}
            {pending.length > 0 && <>
              <h4>{tx('Correzioni ai tuoi invii')}</h4>
              <table className="grid">
                <thead><tr><th></th><th>{tx('Articolo')}</th><th>{tx('Campo')}</th><th>{tx('Inviato')}</th><th>{tx('Ora in OpenECraft')}</th></tr></thead>
                <tbody>
                  {pending.flatMap(c => c.changes.map((ch, k) => (
                    <tr key={`${c.sent.partNr}-${ch.field}`}>
                      <td>{k === 0 && <input type="checkbox" checked={pick.has(`c:${c.sent.partNr}`)} onChange={() => toggle(pick, `c:${c.sent.partNr}`, setPick)} />}</td>
                      <td className="mono nowrap">{k === 0 ? <>{c.sent.partNr}{c.sent.pr ? <div className="small muted">PR #{c.sent.pr}</div> : null}</> : ''}</td>
                      <td className="nowrap">{FIELD_LABEL[ch.field] ? tx(FIELD_LABEL[ch.field]) : ch.field}</td>
                      <td className="small">{short(ch.before)}</td>
                      <td className="small">{short(ch.after)}</td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </>}
            {updates && fixes && !updates.length && !pending.length && <p className="small">{tx('Niente da aggiornare.')}{waiting ? ` ${tx('{0} articoli inviati e accettati senza correzioni.', waiting)}` : ''}</p>}
          </div>
        </>}
        <div className="modal-actions">
          <span className="small muted">{tx('Dati da verificare con il costruttore prima di ordinare.')}</span>
          {tab === 'catalogs' && <button className="primary" disabled={!!busy || !sel.size} onClick={() => void download()}>{tx('Scarica ({0})', sel.size)}</button>}
          {tab === 'updates' && <>
            <button disabled={!!busy} onClick={() => void link()} title={tx('Cerca nei cataloghi di OpenECraft gli articoli tuoi inviati prima, con la licenza «compiled by … (OpenWiring)», e li collega per vedere le correzioni')}>{tx('Collega gli invii precedenti')}</button>
            <button disabled={!!busy} onClick={() => void check()}>{tx('Controlla')}</button>
            <button className="primary" disabled={!!busy || !pick.size} onClick={() => void apply()}>{tx('Applica ({0})', pick.size)}</button>
          </>}
          <button onClick={onClose}>{tx('Chiudi')}</button>
        </div>
      </div>
    </div>
  );
}
