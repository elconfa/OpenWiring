// Articoli ▸ Server di OpenECraft: ricerca sul server pubblico degli articoli di OpenECraft, «Prendi» che
// copia gli articoli scelti nella libreria locale e controllo degli aggiornamenti degli articoli già presi.
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../model/store';
import type { Part } from '../model/types';
import type { OecPart } from '../io/openecraftParts';
import { OEC_SERVER, oecCatalogs, oecFetch, oecSearch, serverPart, fromServer, takenRevision, updatedPart, type OecCatalogInfo } from '../io/openecraftServer';
import { withFullParts } from './partsDbSync';
import { tx } from '../i18n/ui';

const PAGE = 50;
type State = 'new' | 'taken' | 'update' | 'own';

export function OecServerDialog({ onClose }: { onClose: () => void }) {
  const st = useStore.getState;
  const library = useStore(s => s.library);
  const [catalogs, setCatalogs] = useState<OecCatalogInfo[]>([]);
  const [catalog, setCatalog] = useState('');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<OecPart[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [updates, setUpdates] = useState<OecPart[] | null>(null);

  const lib = useMemo(() => new Map(library.map(p => [p.partNr, p])), [library]);
  const stateOf = (p: OecPart): State => {
    const l = lib.get(p.number);
    if (!l) return 'new';
    if (!fromServer(l)) return 'own';
    return (p.revision ?? 0) > takenRevision(l) ? 'update' : 'taken';
  };
  const LABEL: Record<State, string> = { new: '', taken: tx('presa'), update: tx('da aggiornare'), own: tx('già nella libreria') };

  const guard = async (label: string, job: () => Promise<void>) => {
    setBusy(label); setError('');
    try { await job(); } catch (e) { setError((e as Error).message ?? String(e)); } finally { setBusy(''); }
  };
  useEffect(() => { void guard(tx('Lettura dei cataloghi…'), async () => setCatalogs(await oecCatalogs())); }, []);

  const search = (more = false) => guard(tx('Ricerca…'), async () => {
    const r = await oecSearch(q, catalog, more ? hits.length : 0, PAGE);
    setHits(more ? [...hits, ...r.parts] : r.parts);
    setTotal(r.total);
    if (!more) setSel(new Set());
  });

  /** Copia (o aggiorna) gli articoli nella libreria; quelli propri con lo stesso codice restano come sono */
  const take = (numbers: string[]) => guard(tx('Copia degli articoli…'), async () => {
    const remote = (await oecFetch(numbers)).map(serverPart);
    const skipped = remote.filter(p => { const l = lib.get(p.partNr); return l && !fromServer(l); });
    const go = remote.filter(p => !skipped.includes(p));
    const own = new Map((await withFullParts(go.map(p => lib.get(p.partNr)).filter((p): p is Part => !!p), true)).map(p => [p.partNr, p]));
    const out = go.map(p => { const o = own.get(p.partNr); return o ? updatedPart(o, p) : p; });
    if (out.length) st().addPartsToLibrary(out, tx('server di OpenECraft'));
    if (skipped.length) st().logMsg(tx('Server di OpenECraft: {0} articoli non presi perché nella libreria c\'è già un articolo tuo con lo stesso codice: {1}', skipped.length, skipped.slice(0, 8).map(p => p.partNr).join(', ')), 'warn');
    st().logMsg(tx('Server di OpenECraft: {0} articoli copiati nella libreria (dati da verificare con il costruttore prima di ordinare)', out.length));
    setSel(new Set());
    setUpdates(u => u && u.filter(x => !numbers.includes(x.number)));
  });

  const checkUpdates = () => guard(tx('Controllo degli aggiornamenti…'), async () => {
    const taken = library.filter(fromServer);
    if (!taken.length) { setUpdates([]); return; }
    const remote = await oecFetch(taken.map(p => p.partNr));
    setUpdates(remote.filter(r => (r.revision ?? 0) > takenRevision(lib.get(r.number)!)));
  });

  const toggle = (n: string) => setSel(s => { const x = new Set(s); if (x.has(n)) x.delete(n); else x.add(n); return x; });
  const taken = library.filter(fromServer).length;
  const rows = updates ?? hits;
  const elec = (p: OecPart) => [p.voltage, p.current, p.power].filter(Boolean).join(' · ');

  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal wide part-search oec-server" onMouseDown={e => e.stopPropagation()} role="dialog" aria-label={tx('Server degli articoli di OpenECraft')}>
        <h3>{tx('Server degli articoli di OpenECraft')}</h3>
        <p className="small muted">
          {tx('Articoli raccolti dai contributori di OpenECraft dai dati pubblici dei costruttori, con la loro licenza. «Prendi» li copia nella tua libreria: poi si usano anche senza internet.')}{' '}
          <a href={OEC_SERVER} target="_blank" rel="noreferrer">{OEC_SERVER.replace('https://', '')}</a>
        </p>
        <div className="part-search-bar">
          <select value={catalog} onChange={e => setCatalog(e.target.value)} aria-label={tx('Catalogo')}>
            <option value="">{tx('Tutti i cataloghi')}</option>
            {catalogs.map(c => <option key={c.id} value={c.id}>{c.name}{c.parts ? ` (${c.parts})` : ''}</option>)}
          </select>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={tx('Codice, tipo, descrizione… (ogni parola deve esserci)')} autoFocus
            onKeyDown={e => { if (e.key === 'Enter') { setUpdates(null); void search(); } }} />
          <button className="primary" disabled={!!busy} onClick={() => { setUpdates(null); void search(); }}>{tx('Cerca')}</button>
          <button disabled={!!busy || !taken} onClick={() => void checkUpdates()} title={tx('Confronta gli articoli presi dal server con la loro versione attuale')}>
            {tx('Aggiornamenti ({0} presi)', taken)}</button>
        </div>
        {busy && <p className="small muted">{busy}</p>}
        {error && <p className="small error">{error}</p>}
        {updates && <p className="small">{updates.length ? tx('{0} articoli presi sono cambiati sul server.', updates.length) : tx('Gli articoli presi sono aggiornati.')}{' '}
          <button className="mini" onClick={() => setUpdates(null)}>{tx('Torna alla ricerca')}</button></p>}
        {!updates && total !== null && <p className="small muted">{tx('{0} articoli trovati', total)}</p>}
        <div className="part-search-results">
          {rows.length > 0 && (
            <table className="grid">
              <thead><tr><th></th><th>{tx('Codice articolo')}</th><th>{tx('Descrizione')}</th><th>{tx('Dati elettrici')}</th><th>{tx('Costruttore')}</th><th></th></tr></thead>
              <tbody>
                {rows.map(p => {
                  const s = stateOf(p);
                  return (
                    <tr key={p.number} className="clickable" onClick={() => s !== 'own' && toggle(p.number)}>
                      <td><input type="checkbox" disabled={s === 'own'} checked={sel.has(p.number)} onChange={() => toggle(p.number)} onClick={e => e.stopPropagation()} /></td>
                      <td className="mono nowrap">{p.number}</td>
                      <td>{p.description}</td>
                      <td className="small nowrap">{elec(p)}</td>
                      <td className="nowrap">{p.manufacturer}</td>
                      <td className="small nowrap">{s !== 'new' && <span className={`badge ${s === 'update' ? 'differs' : ''}`}>{LABEL[s]}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {!updates && total !== null && hits.length < total && <button className="mini" disabled={!!busy} onClick={() => void search(true)}>{tx('Altri {0}…', Math.min(PAGE, total - hits.length))}</button>}
        </div>
        <div className="modal-actions">
          <span className="small muted">{tx('Dati da verificare con il costruttore prima di ordinare.')}</span>
          {updates && updates.length > 0 && <button disabled={!!busy} onClick={() => void take(updates.map(p => p.number))}>{tx('Aggiorna tutti')}</button>}
          <button className="primary" disabled={!!busy || !sel.size} onClick={() => void take([...sel])}>{tx('Prendi ({0})', sel.size)}</button>
          <button onClick={onClose}>{tx('Chiudi')}</button>
        </div>
      </div>
    </div>
  );
}
