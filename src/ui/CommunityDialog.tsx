// Finestra «Simboli della comunità»: scaricare i simboli della libreria condivisa (nuovi e aggiornati) e
// condividere i propri, dal browser (issue già pronta, testo negli appunti) o con l'account GitHub
// collegato (pull request automatica). Chi invia dichiara di avere i diritti e ne risponde.
import { useEffect, useMemo, useRef, useState } from 'react';
import { DialogShell, useDialogOpen } from './DialogShell';
import { useStore } from '../model/store';
import { kvGet, kvSet } from '../io/storage';
import { COMMUNITY_REPO, COMMUNITY_SITE, DECLARATION, installedSymbol, issueUrl, localStates, remoteStates, sharePayloads, type CommunityEntry, type LocalState, type RemoteState } from '../model/community';
import { accountAvailable, fetchIndex, fetchSymbolText, forgetToken, me, savedToken, sendPullRequest, startLogin, waitLogin, type DeviceCode } from '../io/communityNet';
import { SymbolPreview } from './SymbolLibrary';
import type { SymbolDef } from '../model/types';
import { tx, tn } from '../i18n/ui';

const openUrl = (u: string) => { window.open(u, '_blank', 'noopener'); };
const STATE_LABEL: Record<RemoteState | LocalState, string> = {
  new: tn('nuovo'), update: tn('aggiornato'), installed: tn('installato'), conflict: tn('aggiornato (hai una copia modificata)'), modified: tn('modificato'), shared: tn('già nella comunità'),
};

export function CommunityDialog() {
  const open = useDialogOpen('community');
  if (!open) return null;
  return <CommunityBody />;
}

function CommunityBody() {
  const st = useStore.getState;
  const req = useStore(s => s.community);
  const library = useStore(s => s.symbolLibrary);
  const [tab, setTab] = useState(req.tab);
  const [index, setIndex] = useState<CommunityEntry[] | null>(null);
  const [error, setError] = useState('');
  const close = () => st().setDialog(null);
  useEffect(() => { fetchIndex().then(setIndex, e => setError((e as Error).message)); }, []);
  return (
    <DialogShell className="wide community" label={tx('Simboli della comunità')} onClose={close}>
      <h3>{tx('Simboli della comunità')}</h3>
      <div className="tabs-row">
        <button className={tab === 'get' ? 'on' : ''} onClick={() => setTab('get')}>{tx('Scarica')}</button>
        <button className={tab === 'share' ? 'on' : ''} onClick={() => setTab('share')}>{tx('Condividi i tuoi simboli')}</button>
        <span className="muted small" style={{ marginLeft: 'auto' }}>
          {tx('Libreria {0}, licenza CC BY 4.0', COMMUNITY_REPO)} · <a href={COMMUNITY_SITE} onClick={e => { e.preventDefault(); openUrl(COMMUNITY_SITE); }}>{tx('galleria')}</a>
        </span>
      </div>
      {error && <p className="warn small">{error}</p>}
      {!index && !error && <p className="muted">{tx('Lettura della libreria della comunità…')}</p>}
      {index && tab === 'get' && <GetTab index={index} library={library} />}
      {index && tab === 'share' && <ShareTab index={index} library={library} pick={req.pick} />}
      <div className="modal-actions"><button onClick={close}>{tx('Chiudi')}</button></div>
    </DialogShell>
  );
}

function GetTab({ index, library }: { index: CommunityEntry[]; library: SymbolDef[] }) {
  const st = useStore.getState;
  const [rows, setRows] = useState<{ entry: CommunityEntry; state: RemoteState }[] | null>(null);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState('');
  const [mk, setMk] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  useEffect(() => { void remoteStates(index, library).then(setRows); }, [index, library]);
  const shown = useMemo(() => (rows ?? []).filter(r => (all || r.state !== 'installed') && (!mk || r.entry.maker === mk)
    && `${r.entry.name} ${r.entry.category} ${r.entry.author} ${r.entry.description} ${r.entry.func} ${(r.entry.keywords ?? []).join(' ')} ${r.entry.maker ?? ''} ${r.entry.series ?? ''}`.toLowerCase().includes(q.toLowerCase())), [rows, all, q, mk]);
  const makers = useMemo(() => [...new Set(index.map(e => e.maker).filter((x): x is string => !!x))].sort(), [index]);
  if (!rows) return <p className="muted">{tx('Confronto con la tua libreria…')}</p>;
  const toggle = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const install = async () => {
    const pick = rows.filter(r => sel.has(r.entry.id));
    const out: SymbolDef[] = [];
    try {
      for (const r of pick) {
        setBusy(tx('Scarico «{0}»…', r.entry.name));
        out.push(installedSymbol(r.entry, await fetchSymbolText(r.entry), { copy: r.state === 'conflict' }));
      }
      st().addSymbolsToLibrary(out, tx('libreria della comunità'));
      setSel(new Set());
    } catch (e) {
      st().logMsg((e as Error).message, 'error');
    }
    setBusy('');
  };
  const fresh = rows.filter(r => r.state === 'new' || r.state === 'update' || r.state === 'conflict').length;
  return (
    <>
      <div className="community-bar">
        <input type="search" placeholder={tx('Cerca')} value={q} onChange={e => setQ(e.target.value)} />
        {makers.length > 0 && (
          <select value={mk} onChange={e => setMk(e.target.value)}>
            <option value="">{tx('Produttore: tutti')}</option>
            {makers.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        )}
        <label className="small"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} /> {tx('Mostra anche quelli già installati')}</label>
        <span className="muted small">{tx('{0} simboli nella comunità, {1} nuovi o aggiornati per te', rows.length, fresh)}</span>
      </div>
      <div className="community-list">
        {shown.map(({ entry: e, state }) => (
          <label key={e.id} className={`community-item${sel.has(e.id) ? ' on' : ''}`} title={e.description || e.name}>
            <input type="checkbox" checked={sel.has(e.id)} disabled={state === 'installed'} onChange={() => toggle(e.id)} />
            <img src={COMMUNITY_SITE + e.preview} alt="" width={56} height={56} loading="lazy" />
            <span><b>{e.name}</b><span className="muted small">{e.category} · {e.author}</span>{e.maker && <span className="muted small">{[e.maker, e.series].filter(Boolean).join(' · ')}</span>}<span className={`badge ${state}`}>{tx(STATE_LABEL[state])}</span></span>
          </label>
        ))}
        {!shown.length && <p className="muted">{rows.length ? tx('Hai già tutti i simboli della comunità.') : tx('La libreria della comunità è ancora vuota: condividi i tuoi simboli!')}</p>}
      </div>
      <div className="community-bar">
        <span className="muted small">{busy || tx('I simboli vanno nella cartella «Comunità» della tua libreria. Sono forniti così come sono: controllali prima di usarli in un progetto.')}</span>
        <button className="primary" style={{ marginLeft: 'auto' }} disabled={!sel.size || !!busy} onClick={() => void install()}>{tx('Installa ({0})', sel.size)}</button>
      </div>
    </>
  );
}

function ShareTab({ index, library, pick }: { index: CommunityEntry[]; library: SymbolDef[]; pick?: string }) {
  const st = useStore.getState;
  const [rows, setRows] = useState<Awaited<ReturnType<typeof localStates>> | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set(pick ? [pick] : []));
  const [author, setAuthor] = useState('');
  const [declared, setDeclared] = useState(false);
  const [mode, setMode] = useState<'browser' | 'account'>('browser');
  const [login, setLogin] = useState<string | undefined>();
  const [code, setCode] = useState<DeviceCode | null>(null);
  const [status, setStatus] = useState('');
  const [parts, setParts] = useState<{ list: string[]; names: string[]; i: number } | null>(null);
  const cancel = useRef(false);
  useEffect(() => { void localStates(library, index).then(setRows); }, [index, library]);
  useEffect(() => { void kvGet<string>('communityAuthor').then(a => a && setAuthor(a)); void kvGet<string>('communityMode').then(m => m === 'account' && setMode('account')); }, []);
  useEffect(() => {
    if (!accountAvailable()) return;
    void savedToken().then(t => { if (t) void me(t).then(u => setLogin(u.login), () => setLogin(undefined)); });
    return () => { cancel.current = true; };
  }, []);
  if (!rows) return <p className="muted">{tx('Confronto con la libreria della comunità…')}</p>;
  const list = rows.filter(r => r.state !== 'shared');
  const shared = rows.length - list.length;
  const toggle = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const chosen = list.filter(r => sel.has(r.sym.id) && !r.block).map(r => r.sym);
  const ready = chosen.length > 0 && author.trim().length > 1 && declared && (mode === 'browser' || !!login);
  const copyAndOpen = async (p: { list: string[]; names: string[]; i: number }) => {
    await navigator.clipboard.writeText(p.list[p.i]);
    openUrl(issueUrl(p.names, { i: p.i + 1, n: p.list.length }));
    setStatus(tx('Testo copiato negli appunti e modulo aperto nel browser: incollalo nel campo «Simboli», spunta la dichiarazione e invia (parte {0} di {1}).', p.i + 1, p.list.length));
  };
  const send = async () => {
    void kvSet('communityAuthor', author.trim());
    void kvSet('communityMode', mode);
    try {
      if (mode === 'browser') {
        const p = { list: await sharePayloads(chosen, author), names: chosen.map(s => s.name), i: 0 };
        setParts(p);
        await copyAndOpen(p);
      } else {
        const url = await sendPullRequest(chosen, author, index, setStatus);
        setStatus(tx('Pull request creata: {0}. I simboli entrano nella libreria dopo il controllo.', url));
        openUrl(url);
      }
    } catch (e) {
      setStatus((e as Error).message);
    }
  };
  const connect = async () => {
    try {
      cancel.current = false;
      const dc = await startLogin();
      setCode(dc);
      await navigator.clipboard.writeText(dc.user_code).catch(() => {});
      openUrl(dc.verification_uri);
      setLogin(await waitLogin(dc, () => cancel.current));
    } catch (e) {
      setStatus((e as Error).message);
    }
    setCode(null);
  };
  return (
    <>
      <p className="muted small">{tx('Simboli creati o modificati da te che non sono ancora nella comunità. Quelli importati (EPLAN, produttori, QElectroTech, PDF, DXF) non si possono condividere.')}{shared ? ` ${tx('{0} dei tuoi simboli sono già nella comunità.', shared)}` : ''} <button className="mini" onClick={() => st().setDialog('libraryCheck')} title={tx('Simboli senza funzione, senza punti di connessione, senza descrizione o doppi')}>{tx('Controlla la libreria…')}</button></p>
      <div className="community-list">
        {list.map(({ sym, state, block }) => (
          <label key={sym.id} className={`community-item${block ? ' blocked' : ''}${sel.has(sym.id) ? ' on' : ''}`} title={block ?? sym.name}>
            <input type="checkbox" checked={sel.has(sym.id) && !block} disabled={!!block} onChange={() => toggle(sym.id)} />
            <span className="community-thumb"><SymbolPreview sym={sym} size={56} /></span>
            <span><b>{sym.name}</b><span className="muted small">{sym.category}</span><span className={`badge ${block ? 'blocked' : state}`}>{block ?? tx(STATE_LABEL[state])}</span></span>
          </label>
        ))}
        {!list.length && <p className="muted">{tx('Nessun simbolo da condividere: crea o modifica un simbolo nell\'editor dei simboli.')}</p>}
      </div>
      <div className="community-form">
        <label className="community-author">{tx('Autore (nome mostrato nella libreria)')}<input type="text" value={author} onChange={e => setAuthor(e.target.value)} placeholder={tx('es. Mario Rossi o il tuo nome utente')} maxLength={80} /></label>
        <div className="community-mode">
          <label><input type="radio" checked={mode === 'browser'} onChange={() => setMode('browser')} /> {tx('Dal browser')} <span className="muted small">{tx('(copia i simboli e apre il modulo di GitHub: serve solo un account GitHub nel browser)')}</span></label>
          <label title={accountAvailable() ? '' : tx('Non disponibile in questa versione: usa l\'invio dal browser')}>
            <input type="radio" checked={mode === 'account'} disabled={!accountAvailable()} onChange={() => setMode('account')} /> {tx('Con l\'account GitHub collegato')} <span className="muted small">{tx('(l\'app crea da sola la pull request)')}</span>
          </label>
          {mode === 'account' && (
            <div className="community-account small">
              {login ? <>{tx('Collegato come {0}', `@${login}`)} <button className="mini" onClick={() => { void forgetToken(); setLogin(undefined); }}>{tx('Scollega')}</button></>
                : code ? <>{tx('Scrivi il codice {0} nella pagina di GitHub aperta nel browser (è già negli appunti), poi autorizza OpenWiring.', code.user_code)} <button className="mini" onClick={() => openUrl(code.verification_uri)}>{tx('Apri di nuovo')}</button> <button className="mini" onClick={() => { cancel.current = true; }}>{tx('Annulla')}</button></>
                : <button onClick={() => void connect()}>{tx('Collega l\'account GitHub…')}</button>}
            </div>
          )}
        </div>
        <label className="community-decl"><input type="checkbox" checked={declared} onChange={e => setDeclared(e.target.checked)} />
          <span>{tx(DECLARATION)} <span className="muted">{tx('Il simbolo resta registrato con il tuo nome; il responsabile della libreria non verifica i diritti e lo toglie se riceve una segnalazione fondata.')}</span></span>
        </label>
      </div>
      <div className="community-bar">
        <span className="small">{status}</span>
        {parts && parts.i + 1 < parts.list.length && (
          <button onClick={() => { const p = { ...parts, i: parts.i + 1 }; setParts(p); void copyAndOpen(p); }}>{tx('Copia e apri la parte {0}', parts.i + 2)}</button>
        )}
        <button className="primary" style={{ marginLeft: 'auto' }} disabled={!ready} onClick={() => void send()}
          title={!declared ? tx('Spunta la dichiarazione dell\'autore') : author.trim().length < 2 ? tx('Scrivi il nome dell\'autore') : ''}>{tx('Invia ({0})', chosen.length)}</button>
      </div>
    </>
  );
}
