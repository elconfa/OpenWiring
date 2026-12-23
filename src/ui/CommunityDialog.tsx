// Finestra «Libreria della comunità»: scaricare simboli, cartigli e articoli della libreria condivisa
// (nuovi e aggiornati) e condividere i propri, dal browser (issue già pronta, testo negli appunti) o con
// l'account GitHub collegato (pull request automatica). Chi invia dichiara di avere i diritti e ne risponde.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DialogShell, useDialogOpen } from './DialogShell';
import { useStore } from '../model/store';
import { kvGet, kvSet } from '../io/storage';
import { COMMUNITY_REPO, COMMUNITY_SITE, DECLARATION, installedSymbol, localStates, remoteStates } from '../model/community';
import {
  installedPart, installedTitleBlock, localParts, localTitleBlocks, mergeCommunityPart, remoteParts, remoteTitleBlocks, repoFiles, shareItems, sharePayloadParts, sharedPart,
  submissionUrl, tooBigForIssue, type ItemKind, type LibraryIndex,
} from '../model/communityItems';
import { accountAvailable, fetchIndex, fetchItemText, forgetToken, me, savedToken, sendPullRequest, startLogin, waitLogin, type DeviceCode } from '../io/communityNet';
import { SymbolPreview } from './SymbolLibrary';
import { getSymbol } from '../model/geometry';
import type { Part, SymbolDef, TitleBlockTemplate } from '../model/types';
import { tx, tn } from '../i18n/ui';
import { diffItems, type FieldChange } from '../model/itemDiff';
import { withFullParts } from './partsDbSync';

const openUrl = (u: string) => { window.open(u, '_blank', 'noopener'); };
/** Simboli personali con il loro id nella comunità (già condivisi o collegati), per confrontare gli articoli */
const symbolMapOf = (ls: Awaited<ReturnType<typeof localStates>>) => new Map(ls.flatMap(r => {
  const id = r.state === 'shared' && r.entry ? r.entry.id : r.sym.community?.id;
  return id ? [[r.sym.id, id] as [string, string]] : [];
}));
const STATE_LABEL: Record<string, string> = {
  new: tn('nuovo'), update: tn('aggiornato'), installed: tn('installato'), conflict: tn('aggiornato (hai una copia modificata)'),
  present: tn('già nella tua libreria (stesso codice)'), differs: tn('già nella tua libreria, con dati diversi'), modified: tn('modificato'), shared: tn('già nella comunità'), pending: tn('inviato, in attesa di approvazione'),
};
const KIND_LABEL: Record<ItemKind, string> = { symbols: tn('Simboli'), titleblocks: tn('Cartigli'), parts: tn('Articoli') };
const KINDS: ItemKind[] = ['symbols', 'titleblocks', 'parts'];

export function CommunityDialog() {
  const open = useDialogOpen('community');
  if (!open) return null;
  return <CommunityBody />;
}

function CommunityBody() {
  const st = useStore.getState;
  const req = useStore(s => s.community);
  const [tab, setTab] = useState(req.tab);
  const [kind, setKind] = useState<ItemKind>(req.kind ?? 'symbols');
  const [index, setIndex] = useState<LibraryIndex | null>(null);
  const [error, setError] = useState('');
  const close = () => st().setDialog(null);
  useEffect(() => { fetchIndex().then(setIndex, e => setError((e as Error).message)); }, []);
  return (
    <DialogShell className="wide community" label={tx('Libreria della comunità')} onClose={close}>
      <h3>{tx('Libreria della comunità')}</h3>
      <div className="tabs-row">
        <button className={tab === 'get' ? 'on' : ''} onClick={() => setTab('get')}>{tx('Scarica')}</button>
        <button className={tab === 'share' ? 'on' : ''} onClick={() => setTab('share')}>{tx('Condividi')}</button>
        <span className="tabs-sep" />
        {KINDS.map(k => <button key={k} className={`kind${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{tx(KIND_LABEL[k])}{index ? ` (${index[k].length})` : ''}</button>)}
        <span className="muted small" style={{ marginLeft: 'auto' }}>
          {tx('Libreria {0}, licenza CC BY 4.0 (articoli di OpenECraft: Apache-2.0)', COMMUNITY_REPO)} · <a href={COMMUNITY_SITE} onClick={e => { e.preventDefault(); openUrl(COMMUNITY_SITE); }}>{tx('galleria')}</a>
        </span>
      </div>
      {error && <p className="warn small">{error}</p>}
      {!index && !error && <p className="muted">{tx('Lettura della libreria della comunità…')}</p>}
      {index && tab === 'get' && <GetTab index={index} kind={kind} />}
      {index && <div hidden={tab !== 'share'} className="community-share"><ShareTab index={index} kind={kind} pick={req.pick} /></div>}
      <div className="modal-actions"><button onClick={close}>{tx('Chiudi')}</button></div>
    </DialogShell>
  );
}

interface Row { local?: SymbolDef | Part; key: string; state: string; title: string; sub: string; extra?: string; img?: string; node?: ReactNode; search: string; maker?: string; blocked?: string; warn?: string }

/** Stati con una versione propria da confrontare */
const COMPARABLE = new Set(['update', 'conflict', 'differs']);

function Item({ r, checked, disabled, onToggle, wide, onDiff }: { r: Row; checked: boolean; disabled: boolean; onToggle: () => void; wide?: boolean; onDiff?: () => void }) {
  return (
    <label className={`community-item${r.blocked ? ' blocked' : ''}${checked ? ' on' : ''}${wide ? ' wide' : ''}`} title={r.blocked ?? r.warn ?? r.title}>
      <input type="checkbox" checked={checked && !disabled} disabled={disabled} onChange={onToggle} />
      {r.img ? <img src={r.img} alt="" width={wide ? 120 : 56} height={wide ? 30 : 56} loading="lazy" /> : <span className="community-thumb">{r.node}</span>}
      <span><b>{r.title}</b>{r.sub && <span className="muted small">{r.sub}</span>}{r.extra && <span className="muted small">{r.extra}</span>}
        <span className={`badge ${r.blocked ? 'blocked' : r.state}`}>{r.blocked ?? tx(STATE_LABEL[r.state] ?? r.state)}</span>
        {r.warn && !r.blocked && <span className="badge modified">{r.warn}</span>}
        {onDiff && <button className="mini" onClick={e => { e.preventDefault(); e.stopPropagation(); onDiff(); }} title={tx('Confronta la tua versione con quella della comunità')}>{tx('Differenze')}</button>}</span>
    </label>
  );
}

function GetTab({ index, kind }: { index: LibraryIndex; kind: ItemKind }) {
  const st = useStore.getState;
  const symbolLibrary = useStore(s => s.symbolLibrary);
  const tbLibrary = useStore(s => s.tbLibrary);
  const parts = useStore(s => s.library);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState('');
  const [mk, setMk] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  const [diff, setDiff] = useState<{ title: string; changes: FieldChange[]; sym?: SymbolDef; img?: string } | null>(null);
  useEffect(() => { setSel(new Set()); setMk(''); setDiff(null); }, [kind]);
  useEffect(() => {
    setRows(null);
    if (kind === 'symbols') void remoteStates(index.symbols, symbolLibrary).then(l => setRows(l.map(({ entry: e, state, local }) => ({
      key: e.id, state, local, title: e.name, sub: `${e.category} · ${e.author}`, extra: e.maker ? [e.maker, e.series].filter(Boolean).join(' · ') : undefined,
      img: COMMUNITY_SITE + e.preview, maker: e.maker, search: `${e.name} ${e.category} ${e.author} ${e.description} ${e.func} ${(e.keywords ?? []).join(' ')} ${e.maker ?? ''} ${e.series ?? ''}`,
    }))));
    else if (kind === 'titleblocks') void remoteTitleBlocks(index.titleblocks, tbLibrary).then(l => setRows(l.map(({ entry: e, state }) => ({
      key: e.id, state, title: e.name, sub: e.author, img: COMMUNITY_SITE + e.preview, search: `${e.name} ${e.author}`,
    }))));
    else void localStates(symbolLibrary, index.symbols).then(ls => remoteParts(index.parts, parts, symbolMapOf(ls))).then(l => setRows(l.map(({ entry: e, state, local }) => ({
      key: e.id, state, local, title: e.partNr, sub: [e.manufacturer, e.descr1].filter(Boolean).join(' · '), extra: e.author,
      img: e.preview ? COMMUNITY_SITE + e.preview : undefined, maker: e.manufacturer || undefined, search: `${e.partNr} ${e.manufacturer} ${e.typeNr} ${e.descr1} ${e.productGroup} ${e.author}`,
    }))));
  }, [index, kind, symbolLibrary, tbLibrary, parts]);
  const shown = useMemo(() => (rows ?? []).filter(r => (all || (r.state !== 'installed' && r.state !== 'present')) && (!mk || r.maker === mk) && r.search.toLowerCase().includes(q.toLowerCase())), [rows, all, q, mk]);
  const makers = useMemo(() => [...new Set((rows ?? []).map(r => r.maker).filter((x): x is string => !!x))].sort(), [rows]);
  if (!rows) return <p className="muted">{tx('Confronto con la tua libreria…')}</p>;
  const toggle = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const install = async () => {
    try {
      if (kind === 'symbols') {
        const states = new Map(rows.map(r => [r.key, r.state]));
        const out: SymbolDef[] = [];
        const locals = new Map(rows.map(r => [r.key, r.local as SymbolDef | undefined]));
        for (const e of index.symbols.filter(x => sel.has(x.id))) {
          setBusy(tx('Scarico «{0}»…', e.name));
          const got = installedSymbol(e, await fetchItemText(e, e.name), { copy: states.get(e.id) === 'conflict' });
          // Proprio simbolo con lo stesso nome: si aggiorna lui (stesso id, i progetti lo ritrovano) e si collega
          const own = states.get(e.id) === 'differs' ? locals.get(e.id) : undefined;
          out.push(own ? { ...got, id: own.id, category: own.category, ...(own.source ? { source: own.source } : { source: undefined }), ...(own.replaces ? { replaces: own.replaces } : {}) } : got);
        }
        st().addSymbolsToLibrary(out, tx('libreria della comunità'));
      } else if (kind === 'titleblocks') {
        const out: TitleBlockTemplate[] = [];
        for (const e of index.titleblocks.filter(x => sel.has(x.id))) { setBusy(tx('Scarico «{0}»…', e.name)); out.push(installedTitleBlock(e, await fetchItemText(e, e.name))); }
        st().addTitleBlocksToLibrary(out);
        st().logMsg(tx('{0} cartigli installati dalla libreria della comunità', out.length));
      } else {
        const out: Part[] = [], syms: SymbolDef[] = [], renames: [string, string][] = [], renamed: Part[] = [];
        const locals = new Map(rows.map(r => [r.key, r.local as Part | undefined]));
        const owns = await withFullParts(rows.filter(r => sel.has(r.key) && r.local).map(r => r.local as Part), true);
        for (const e of index.parts.filter(x => sel.has(x.id))) {
          setBusy(tx('Scarico «{0}»…', e.partNr));
          const got = installedPart(e, await fetchItemText(e, e.partNr));
          // Aggiornamento di un articolo che hai già: restano i tuoi dati privati; codice cambiato: si rinomina
          const l = locals.get(e.id);
          const own = l && owns.find(p => p.partNr === l.partNr);
          const merged = own ? mergeCommunityPart(own, got) : got;
          if (own && own.partNr !== merged.partNr) { renames.push([own.partNr, merged.partNr]); renamed.push({ ...merged, partNr: own.partNr }); }
          else out.push(merged);
          // Il simbolo della comunità collegato si installa insieme all'articolo, se manca
          const se = e.symbolId?.startsWith('comm:') ? index.symbols.find(s => s.id === e.symbolId) : undefined;
          if (se && !symbolLibrary.some(s => s.id === se.id || s.community?.id === se.id) && !syms.some(s => s.id === se.id)) syms.push(installedSymbol(se, await fetchItemText(se, se.name)));
        }
        if (syms.length) st().addSymbolsToLibrary(syms, tx('libreria della comunità'));
        if (renames.length) {
          const refs = st().renamePartNumbers(renames, renamed);
          st().logMsg(tx('{0} articoli aggiornati con il codice nuovo della comunità ({1}){2}', renames.length, renames.map(([a, b]) => `${a} → ${b}`).join(', '), refs ? tx('; {0} riferimenti cambiati nel progetto aperto', refs) : ''));
        }
        if (out.length) st().addPartsToLibrary(out, tx('libreria della comunità'));
      }
      setSel(new Set());
    } catch (e) {
      st().logMsg((e as Error).message, 'error');
    }
    setBusy('');
  };
  /** Differenze tra la propria versione e quella della comunità */
  const showDiff = async (r: Row) => {
    try {
      setBusy(tx('Confronto «{0}»…', r.title));
      if (kind === 'symbols') {
        const e = index.symbols.find(x => x.id === r.key)!, l = r.local as SymbolDef;
        const remote = installedSymbol(e, await fetchItemText(e, e.name));
        setDiff({ title: e.name, changes: diffItems(l as unknown as Record<string, unknown>, remote as unknown as Record<string, unknown>), sym: l, img: COMMUNITY_SITE + e.preview });
      } else if (kind === 'parts') {
        const e = index.parts.find(x => x.id === r.key)!;
        const [own] = await withFullParts([r.local as Part], false);
        const remote = installedPart(e, await fetchItemText(e, e.partNr));
        setDiff({ title: e.partNr, changes: diffItems(sharedPart(own, ''), sharedPart(remote, '')) });
      }
    } catch (err) { st().logMsg((err as Error).message, 'error'); }
    setBusy('');
  };
  const fresh = rows.filter(r => r.state === 'new' || r.state === 'update' || r.state === 'conflict' || r.state === 'differs').length;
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
        <span className="muted small">{tx('{0} nella comunità, {1} nuovi o aggiornati per te', rows.length, fresh)}</span>
      </div>
      <div className={`community-list${kind === 'titleblocks' ? ' wide' : ''}`}>
        {shown.map(r => <Item key={r.key} r={r} wide={kind === 'titleblocks'} checked={sel.has(r.key)} disabled={r.state === 'installed' || r.state === 'present'} onToggle={() => toggle(r.key)}
          onDiff={r.local && COMPARABLE.has(r.state) && kind !== 'titleblocks' ? () => void showDiff(r) : undefined} />)}
        {!shown.length && <p className="muted">{rows.length ? tx('Hai già tutto quello che c\'è nella comunità.') : tx('Questa parte della libreria della comunità è ancora vuota: condividi i tuoi!')}</p>}
      </div>
      {diff && (
        <div className="community-diff">
          <div className="community-bar">
            <b>{tx('Differenze: {0}', diff.title)}</b>
            <span className="muted small">{tx('a sinistra la tua versione, a destra quella della comunità')}</span>
            <button className="mini" style={{ marginLeft: 'auto' }} onClick={() => setDiff(null)}>✕</button>
          </div>
          {diff.sym && (
            <div className="community-diff-pics">
              <SymbolPreview sym={diff.sym} size={120} />
              <img src={diff.img} alt="" width={120} height={120} />
            </div>
          )}
          {diff.changes.length ? (
            <table className="grid">
              <thead><tr><th>{tx('Campo')}</th><th>{tx('La tua versione')}</th><th>{tx('Comunità')}</th></tr></thead>
              <tbody>{diff.changes.map(c => <tr key={c.path}><td>{tx(c.label)}</td><td className="del">{c.before ?? '—'}</td><td className="ins">{c.after ?? '—'}</td></tr>)}</tbody>
            </table>
          ) : <p className="muted small">{tx('Nessuna differenza nei dati condivisi.')}</p>}
        </div>
      )}
      <div className="community-bar">
        <span className="muted small">{busy || (kind === 'symbols' ? tx('I simboli vanno nella cartella «Comunità» della tua libreria. Sono forniti così come sono: controllali prima di usarli in un progetto.')
          : kind === 'parts' ? tx('Gli articoli portano con sé il simbolo collegato. Un codice che hai già si aggiorna solo se lo scegli (prima guarda le Differenze): restano prezzo, fornitore, foto e attributi tuoi. Controlla i dati sulla documentazione del produttore.')
          : tx('I cartigli si aggiungono ai tuoi cartigli personali. Sono forniti così come sono.'))}</span>
        <button className="primary" style={{ marginLeft: 'auto' }} disabled={!sel.size || !!busy} onClick={() => void install()}>{tx('Installa ({0})', sel.size)}</button>
      </div>
    </>
  );
}

function ShareTab({ index, kind, pick }: { index: LibraryIndex; kind: ItemKind; pick?: string }) {
  const st = useStore.getState;
  const symbolLibrary = useStore(s => s.symbolLibrary);
  const tbLibrary = useStore(s => s.tbLibrary);
  const parts = useStore(s => s.library);
  const [rows, setRows] = useState<Record<ItemKind, Row[]> | null>(null);
  const [sel, setSel] = useState<Record<ItemKind, Set<string>>>({ symbols: new Set(pick ? [pick] : []), titleblocks: new Set(), parts: new Set() });
  const [author, setAuthor] = useState('');
  const [declared, setDeclared] = useState(false);
  const [mode, setMode] = useState<'browser' | 'account'>('browser');
  const [login, setLogin] = useState<string | undefined>();
  const [code, setCode] = useState<DeviceCode | null>(null);
  const [status, setStatus] = useState('');
  const [chunks, setChunks] = useState<{ list: string[]; names: string[]; i: number } | null>(null);
  const cancel = useRef(false);
  useEffect(() => {
    void (async () => {
      const s = await localStates(symbolLibrary, index.symbols);
      const [t, p] = await Promise.all([localTitleBlocks(tbLibrary, index.titleblocks), localParts(parts, index.parts, symbolMapOf(s))]);
      // Elementi propri già nella comunità ma non ancora collegati: si collegano, così una modifica futura è un aggiornamento
      const links = {
        symbols: s.flatMap(r => (r.link ? [[r.sym.id, r.link] as [string, typeof r.link]] : [])),
        titleblocks: t.flatMap(r => (r.link ? [[r.item.id, r.link] as [string, typeof r.link]] : [])),
        parts: p.flatMap(r => (r.link ? [[r.item.partNr, r.link] as [string, typeof r.link]] : [])),
      };
      if (links.symbols.length || links.titleblocks.length || links.parts.length) { useStore.getState().linkCommunity(links); return; }
      setRows({
        symbols: s.map(r => ({ key: r.sym.id, state: r.state, title: r.sym.name, sub: r.sym.category, node: <SymbolPreview sym={r.sym} size={56} />, search: '', blocked: r.block })),
        titleblocks: t.map(r => ({
          key: r.item.id, state: r.state, title: r.item.name, sub: '', search: '', blocked: r.block,
          node: <SymbolPreview sym={{ id: r.item.id, name: r.item.name, category: '', letter: '', role: 'single', prims: r.item.prims, pins: [] }} size={56} />,
          warn: r.warn.length ? tx('Testi fissi: {0} (togli nomi di ditte o clienti)', r.warn.slice(0, 4).join(', ')) : undefined,
        })),
        parts: p.map(r => {
          const s = r.item.symbolId ? getSymbol(r.item.symbolId, useStore.getState().project) : undefined;
          return { key: r.item.partNr, state: r.state, title: r.item.partNr, sub: [r.item.manufacturer, r.item.descr1].filter(Boolean).join(' · '), node: s ? <SymbolPreview sym={s} size={56} /> : <span className="muted">—</span>, search: '', blocked: r.block };
        }),
      });
    })();
  }, [index, symbolLibrary, tbLibrary, parts]);
  useEffect(() => { void kvGet<string>('communityAuthor').then(a => a && setAuthor(a)); void kvGet<string>('communityMode').then(m => m === 'account' && setMode('account')); }, []);
  useEffect(() => {
    if (!accountAvailable()) return;
    void savedToken().then(t => { if (t) void me(t).then(u => setLogin(u.login), () => setLogin(undefined)); });
    return () => { cancel.current = true; };
  }, []);
  if (!rows) return <p className="muted">{tx('Confronto con la libreria della comunità…')}</p>;
  const list = rows[kind].filter(r => r.state !== 'shared');
  const shared = rows[kind].length - list.length;
  const toggle = (id: string) => setSel(s => { const n = new Set(s[kind]); if (n.has(id)) n.delete(id); else n.add(id); return { ...s, [kind]: n }; });
  const chosenKeys = (k: ItemKind) => rows[k].filter(r => sel[k].has(r.key) && !r.blocked && r.state !== 'shared').map(r => r.key);
  const count = KINDS.reduce((n, k) => n + chosenKeys(k).length, 0);
  const ready = count > 0 && author.trim().length > 1 && declared && (mode === 'browser' || !!login);
  const selection = () => ({
    symbols: symbolLibrary.filter(s => chosenKeys('symbols').includes(s.id)),
    titleblocks: tbLibrary.filter(t => chosenKeys('titleblocks').includes(t.id)),
    parts: parts.filter(p => chosenKeys('parts').includes(p.partNr)),
  });
  const copyAndOpen = async (p: { list: string[]; names: string[]; i: number }) => {
    await navigator.clipboard.writeText(p.list[p.i]);
    openUrl(submissionUrl(p.names, { i: p.i + 1, n: p.list.length }));
    setStatus(tx('Testo copiato negli appunti e modulo aperto nel browser: incollalo nel campo del testo copiato, spunta la dichiarazione e invia (parte {0} di {1}).', p.i + 1, p.list.length));
  };
  const send = async () => {
    void kvSet('communityAuthor', author.trim());
    void kvSet('communityMode', mode);
    try {
      const items = await shareItems(selection(), author, { symbolLibrary, index });
      const link = () => st().linkCommunity(items.links);
      const extra = [...(items.added.length ? [tx('Aggiunti i simboli collegati agli articoli: {0}', items.added.map(s => s.name).join(', '))] : []), ...items.notes];
      const names = [...items.symbols, ...items.titleblocks, ...items.parts].map(x => String(x.name ?? x.partNr));
      if (mode === 'browser') {
        // Un elemento grande non sta nel modulo dell'issue: va inviato con l'account collegato
        const big = tooBigForIssue(items);
        if (big.length) {
          setStatus(tx('Troppo grandi per l\'invio dal browser (massimo circa 60 KB ciascuno): {0}. Inviali con «Con l\'account GitHub collegato».', big.map(b => `${b.name} (${b.kb} KB)`).join(', ')));
          return;
        }
        const p = { list: sharePayloadParts(items), names, i: 0 };
        setChunks(p);
        await copyAndOpen(p);
        link();
        if (extra.length) setStatus(s => `${s} ${extra.join(' · ')}`);
      } else {
        const url = await sendPullRequest(gh => repoFiles(items, gh, index), author, setStatus);
        link();
        setStatus([tx('Pull request creata: {0}. Gli elementi entrano nella libreria dopo il controllo.', url), ...extra].join(' · '));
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
  const intro = kind === 'symbols' ? tx('Simboli creati o modificati da te che non sono ancora nella comunità. Quelli importati (EPLAN, produttori, QElectroTech, PDF, DXF) non si possono condividere.')
    : kind === 'titleblocks' ? tx('I tuoi cartigli che non sono ancora nella comunità. Prima di inviarli togli logo, nomi di ditte e dati dei clienti: restano grafica e segnaposto.')
    : tx('Articoli scritti da te che non sono ancora nella comunità. Si inviano codice, produttore, descrizione, dimensioni, uso dei morsetti e simbolo collegato; mai prezzi, fornitori, foto o documenti. Quelli importati da EDZ, XML, listini o Excel non si possono condividere.');
  return (
    <>
      <p className="muted small">{intro}{shared ? ` ${tx('{0} dei tuoi sono già nella comunità.', shared)}` : ''} {kind === 'symbols' && <button className="mini" onClick={() => st().setDialog('libraryCheck')} title={tx('Simboli senza funzione, senza punti di connessione, senza descrizione o doppi')}>{tx('Controlla la libreria…')}</button>}</p>
      <div className={`community-list${kind === 'titleblocks' ? ' wide' : ''}`}>
        {list.map(r => <Item key={r.key} r={r} checked={sel[kind].has(r.key)} disabled={!!r.blocked} onToggle={() => toggle(r.key)} />)}
        {!list.length && <p className="muted">{tx('Niente da condividere qui.')}</p>}
      </div>
      <div className="community-form">
        <label className="community-author">{tx('Autore (nome mostrato nella libreria)')}<input type="text" value={author} onChange={e => setAuthor(e.target.value)} placeholder={tx('es. Mario Rossi o il tuo nome utente')} maxLength={80} /></label>
        <div className="community-mode">
          <label><input type="radio" checked={mode === 'browser'} onChange={() => setMode('browser')} /> {tx('Dal browser')} <span className="muted small">{tx('(copia il testo e apre il modulo di GitHub: serve solo un account GitHub nel browser)')}</span></label>
          <label title={accountAvailable() ? '' : tx('Disponibile nell\'app installata: qui usa l\'invio dal browser')}>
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
          <span>{tx(DECLARATION)} <span className="muted">{tx('Ogni elemento resta registrato con il tuo nome; il responsabile della libreria non verifica i diritti e lo toglie se riceve una segnalazione fondata.')}</span></span>
        </label>
      </div>
      <div className="community-bar">
        <span className="small">{status || tx('Scelti: {0} simboli, {1} cartigli, {2} articoli', chosenKeys('symbols').length, chosenKeys('titleblocks').length, chosenKeys('parts').length)}</span>
        {chunks && chunks.i + 1 < chunks.list.length && (
          <button onClick={() => { const p = { ...chunks, i: chunks.i + 1 }; setChunks(p); void copyAndOpen(p); }}>{tx('Copia e apri la parte {0}', chunks.i + 2)}</button>
        )}
        <button className="primary" style={{ marginLeft: 'auto' }} disabled={!ready} onClick={() => void send()}
          title={!declared ? tx('Spunta la dichiarazione dell\'autore') : author.trim().length < 2 ? tx('Scrivi il nome dell\'autore') : ''}>{tx('Invia ({0})', count)}</button>
      </div>
    </>
  );
}
