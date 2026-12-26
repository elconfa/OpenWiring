// Articoli ▸ Invia a OpenECraft: gli articoli scritti da te diventano una pull request al loro catalogo su GitHub.
// L'app propone sottogruppo, sigla, funzioni e descrizione inglese; tu controlli e correggi nella tabella; il
// controllo segue le regole del loro repository (lette da part.rs) e l'invio si fa con il tuo account GitHub.
import { useEffect, useMemo, useRef, useState } from 'react';
import { zipSync, strToU8 } from 'fflate';
import { useStore } from '../model/store';
import type { Part } from '../model/types';
import {
  proposeDrafts, checkDrafts, defaultFunctions, contributionFiles, prText, branchName, rememberDraft, NO_FUNCTIONS,
  type OecDraft, type OecRules, type OecTarget, type OecMount,
} from '../io/openecraftContrib';
import { loadRules, listCatalogDirs, loadTarget, catalogFor, sendOecPullRequest, type OecCatalogDir } from '../io/openecraftGithub';
import { accountAvailable, forgetToken, startLogin, waitLogin, type DeviceCode } from '../io/communityNet';
import { linkedLogin } from '../io/openecraftGithub';
import { recordSent } from '../io/openecraftSync';
import { saveFile } from '../io/fileio';
import { tx } from '../i18n/ui';

const openUrl = (u: string) => { window.open(u, '_blank', 'noopener'); };

/** Funzioni come testo: «Breaker2: 1 3 2 4; Changeover: 11 12 14» */
const fnText = (d: OecDraft) => d.functions.map(f => `${f.kind}: ${f.pins}`.trim()).join('; ');
const parseFns = (s: string) => s.split(';').map(x => x.trim()).filter(Boolean).map(x => {
  const [kind, ...pins] = x.split(':');
  return { kind: kind.trim(), pins: pins.join(':').trim().replace(/\s+/g, ' '), description: '' };
});

/** Accesso a GitHub (stesso account della libreria della comunità) */
function useGithubLogin() {
  const [login, setLogin] = useState<string | undefined>();
  const [code, setCode] = useState<DeviceCode | null>(null);
  const cancel = useRef(false);
  useEffect(() => { void linkedLogin().then(setLogin); }, []);
  const connect = async (onError: (s: string) => void) => {
    try {
      cancel.current = false;
      const dc = await startLogin();
      setCode(dc);
      await navigator.clipboard.writeText(dc.user_code).catch(() => {});
      openUrl(dc.verification_uri);
      setLogin(await waitLogin(dc, () => cancel.current));
    } catch (e) { onError((e as Error).message); }
    setCode(null);
  };
  const disconnect = () => { void forgetToken(); setLogin(undefined); };
  return { login, code, connect, disconnect, stop: () => { cancel.current = true; } };
}

export function OecSendDialog({ parts, onClose }: { parts: Part[]; onClose: () => void }) {
  const st = useStore.getState;
  const gh = useGithubLogin();
  const [rules, setRules] = useState<OecRules>();
  const [dirs, setDirs] = useState<OecCatalogDir[]>([]);
  const makers = useMemo(() => [...new Set(parts.map(p => (p.manufacturer ?? '').trim()).filter(Boolean))].sort(), [parts]);
  const [maker, setMaker] = useState(makers[0] ?? '');
  const [dirId, setDirId] = useState('');
  const [target, setTarget] = useState<OecTarget>();
  const [drafts, setDrafts] = useState<OecDraft[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ url: string; count: number } | null>(null);

  const guard = async (label: string, job: () => Promise<void>) => {
    setBusy(label); setError('');
    try { await job(); } catch (e) { setError((e as Error).message ?? String(e)); } finally { setBusy(''); }
  };
  useEffect(() => {
    void guard(tx('Lettura delle regole e dei cataloghi di OpenECraft…'), async () => {
      const [r, d] = await Promise.all([loadRules(), listCatalogDirs()]);
      setRules(r); setDirs(d);
    });
  }, []);
  // Catalogo del costruttore scelto
  useEffect(() => { if (dirs.length) setDirId(catalogFor(maker, dirs)?.id ?? ''); }, [maker, dirs]);
  useEffect(() => {
    const dir = dirs.find(d => d.id === dirId);
    setTarget(undefined); setDrafts([]); setOpen(null); setDone(null);
    if (!dir || !rules) return;
    void guard(tx('Lettura del catalogo {0}…', dir.id), async () => {
      const t = await loadTarget(dir);
      setTarget(t);
      setDrafts(proposeDrafts(parts.filter(p => (p.manufacturer ?? '').trim() === maker), rules, t, gh.login ?? ''));
    });
  }, [dirId, rules]);
  // Licenza con il nome dell'account, appena si collega
  useEffect(() => {
    if (!gh.login) return;
    setDrafts(ds => ds.map(d => ({ ...d, licence: d.licence.replace(/compiled by an OpenWiring user/, `compiled by ${gh.login}`) })));
  }, [gh.login]);

  const problems = useMemo(() => (rules && target ? checkDrafts(drafts, rules, target) : []), [drafts, rules, target]);
  const errors = problems.filter(p => p.error);
  const sending = drafts.filter(d => d.include);
  const edit = (i: number, patch: Partial<OecDraft>) => setDrafts(ds => ds.map((d, j) => {
    if (j !== i) return d;
    const n = { ...d, ...patch };
    if (patch.order_number !== undefined && target) n.number = `${target.prefix}.${patch.order_number}`;
    if (patch.subgroup !== undefined && NO_FUNCTIONS.has(patch.subgroup)) n.functions = [];
    else if (patch.subgroup !== undefined && !d.functions.length) n.functions = defaultFunctions(patch.subgroup, `${d.description} ${d.type_number} ${parts.find(p => p.partNr === d.partNr)?.descr1 ?? ''}`);
    return n;
  }));

  const files = async () => {
    if (!target) return [];
    return contributionFiles(drafts, target, branchName(target));
  };
  const saveZip = () => guard(tx('Preparazione dei file…'), async () => {
    const fs = await files();
    const zip = zipSync(Object.fromEntries(fs.map(f => [f.path, strToU8(f.text)])), { level: 9 });
    await saveFile(`${target!.id}-openecraft.zip`, zip, [{ name: 'ZIP', extensions: ['zip'] }]);
  });
  const send = () => guard(tx('Invio a OpenECraft…'), async () => {
    if (!target || !gh.login) return;
    const branch = branchName(target);
    const fs = await contributionFiles(drafts, target, branch);
    const r = await sendOecPullRequest(fs, branch, prText(drafts, target, gh.login, branch), s => setBusy(s));
    await recordSent(drafts, target, r);
    const by = new Map(drafts.filter(d => d.include).map(d => [d.partNr, d]));
    st().replaceParts(parts.filter(p => by.has(p.partNr)).map(p => rememberDraft(p, by.get(p.partNr)!)));
    st().logMsg(tx('OpenECraft: {0} articoli inviati con la pull request {1}', by.size, r.url));
    setDone({ url: r.url, count: by.size });
  });

  const problemsOf = (d: OecDraft) => problems.filter(p => p.partNr === d.partNr);
  const groups = rules ? Object.entries(rules.groups) : [];
  const d = open !== null ? drafts[open] : undefined;

  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal wide part-search oec-send" onMouseDown={e => e.stopPropagation()} role="dialog" aria-label={tx('Invia a OpenECraft')}>
        <h3>{tx('Invia a OpenECraft')}</h3>
        <p className="small muted">{tx('Gli articoli scritti da te diventano una pull request al catalogo del costruttore in OpenECraft (github.com/nilres/OpenECraft). L\'app propone i dati nel loro formato: controllali con la scheda tecnica del costruttore, poi invia. Un costruttore per volta, come chiede il responsabile.')}</p>
        <div className="part-search-bar">
          <label>{tx('Costruttore')} <select value={maker} onChange={e => setMaker(e.target.value)}>{makers.map(m => <option key={m}>{m}</option>)}</select></label>
          <label>{tx('Catalogo')} <select value={dirId} onChange={e => setDirId(e.target.value)}>
            <option value="">{tx('— scegli —')}</option>
            {dirs.map(x => <option key={x.id} value={x.id}>{x.id}</option>)}
          </select></label>
          {target && <span className="small muted">{tx('prefisso {0}, {1} articoli già presenti', `${target.prefix}.`, target.numbers.size)}</span>}
        </div>
        {!dirId && dirs.length > 0 && <p className="small">{tx('OpenECraft non ha ancora un catalogo per «{0}»: un catalogo nuovo va concordato con il responsabile (logo e cartella), quindi qui non si crea.', maker)}</p>}
        {busy && <p className="small muted">{busy}</p>}
        {error && <p className="small error">{error}</p>}
        <div className="part-search-results">
          {drafts.length > 0 && (
            <table className="grid">
              <thead><tr><th></th><th>{tx('Codice in OpenECraft')}</th><th>{tx('Descrizione (inglese)')}</th><th>{tx('Sottogruppo')}</th><th>{tx('Sigla')}</th><th>{tx('Funzioni')}</th><th></th></tr></thead>
              <tbody>
                {drafts.map((x, i) => {
                  const ps = problemsOf(x), err = ps.filter(p => p.error).length;
                  return (
                    <tr key={x.partNr} className={open === i ? 'selected' : ''}>
                      <td><input type="checkbox" checked={x.include} onChange={e => edit(i, { include: e.target.checked })} title={x.partNr} /></td>
                      <td className="mono nowrap clickable" onClick={() => setOpen(open === i ? null : i)}>{x.number}<div className="small muted">{x.partNr}</div></td>
                      <td><input value={x.description} onChange={e => edit(i, { description: e.target.value })} style={{ width: '100%' }} /></td>
                      <td><select value={`${x.group}|${x.subgroup}`} onChange={e => { const [g, s] = e.target.value.split('|'); edit(i, { group: g, subgroup: s }); }}>
                        <option value="|">{tx('— scegli —')}</option>
                        {groups.map(([g, subs]) => <optgroup key={g} label={g}>{subs.map(s => <option key={s} value={`${g}|${s}`}>{s}</option>)}</optgroup>)}
                      </select></td>
                      <td><input value={x.identifier} onChange={e => edit(i, { identifier: e.target.value.toUpperCase() })} size={3} /></td>
                      <td><input className="mono" value={fnText(x)} onChange={e => edit(i, { functions: parseFns(e.target.value) })} placeholder={NO_FUNCTIONS.has(x.subgroup) ? tx('nessuna') : tx('es. {0}', 'Breaker3: 1 3 5 2 4 6')} /></td>
                      <td className="nowrap clickable" onClick={() => setOpen(open === i ? null : i)}>
                        {!x.include ? <span className="badge">{tx('escluso')}</span> : err ? <span className="badge differs">{tx('{0} da correggere', err)}</span> : ps.length ? <span className="badge">{tx('{0} avvisi', ps.length)}</span> : <span className="badge new">{tx('pronto')}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {d && open !== null && (
          <div className="oec-send-detail">
            <h4>{d.partNr}</h4>
            {problemsOf(d).map((p, k) => <p key={k} className={`small ${p.error ? 'error' : 'muted'}`}>{p.error ? '✗' : '!'} {p.text}</p>)}
            <div className="panel-row">
              <label>{tx('Numero d\'ordine')} <input className="mono" value={d.order_number} onChange={e => edit(open, { order_number: e.target.value.trim() })} /></label>
              <label>{tx('Tipo')} <input value={d.type_number} onChange={e => edit(open, { type_number: e.target.value })} /></label>
              <label>{tx('Tensione')} <input value={d.voltage} onChange={e => edit(open, { voltage: e.target.value })} size={10} /></label>
              <label>{tx('Corrente')} <input value={d.current} onChange={e => edit(open, { current: e.target.value })} size={8} /></label>
              <label>{tx('Potenza')} <input value={d.power} onChange={e => edit(open, { power: e.target.value })} size={8} /></label>
            </div>
            <div className="panel-row">
              <label style={{ flex: 1 }}>{tx('Scheda tecnica (link)')} <input value={d.datasheet} onChange={e => edit(open, { datasheet: e.target.value.trim() })} style={{ width: '100%' }} /></label>
              <label>{tx('Montaggio')} <input value={d.mounting} onChange={e => edit(open, { mounting: e.target.value })} /></label>
            </div>
            <div className="panel-row">
              <label><input type="checkbox" checked={d.accessory} onChange={e => edit(open, { accessory: e.target.checked, accessory_mount: e.target.checked ? d.accessory_mount || 'Front' : '' })} /> {tx('Si monta su un altro articolo (accessorio)')}</label>
              {d.accessory && <label>{tx('Lato')} <select value={d.accessory_mount} onChange={e => edit(open, { accessory_mount: e.target.value as OecMount })}>
                {(['Front', 'Left', 'Right'] as const).map(m => <option key={m} value={m}>{m === 'Front' ? tx('davanti') : m === 'Left' ? tx('a sinistra') : tx('a destra')}</option>)}
              </select></label>}
              <label style={{ flex: 1 }}>{tx('Accessori (codici in OpenECraft)')} <input className="mono" value={d.accessories.join(', ')} onChange={e => edit(open, { accessories: e.target.value.split(/[,;\s]+/).filter(Boolean) })} style={{ width: '100%' }} /></label>
            </div>
            <label className="small">{tx('Dati tecnici (in inglese, una riga per dato; per i morsetti «Jumper: <codice>» nomina il ponticello)')}
              <textarea rows={3} value={d.tech_data} onChange={e => edit(open, { tech_data: e.target.value })} style={{ width: '100%' }} /></label>
            <p className="small muted">{tx('Misure {0} × {1} × {2} mm, {3} kg: si cambiano nella scheda dell\'articolo.', d.width, d.height, d.depth, d.weight)} {tx('Licenza: {0}', d.licence)}</p>
          </div>
        )}
        {done && <p className="small">{tx('Pull request aperta con {0} articoli:', done.count)} <a href={done.url} onClick={e => { e.preventDefault(); openUrl(done.url); }}>{done.url}</a>. {tx('Quando il responsabile la unisce, Articoli ▸ OpenECraft su GitHub ▸ Aggiornamenti riprende le sue correzioni.')}</p>}
        <div className="modal-actions">
          <span className="small">
            {!accountAvailable() ? tx('L\'invio con l\'account si fa dall\'app installata; qui puoi salvare lo ZIP di prova.')
              : gh.login ? <>{tx('Collegato come {0}', `@${gh.login}`)} <button className="mini" onClick={gh.disconnect}>{tx('Scollega')}</button></>
              : gh.code ? <>{tx('Scrivi il codice {0} nella pagina di GitHub aperta nel browser (è già negli appunti), poi autorizza OpenWiring.', gh.code.user_code)} <button className="mini" onClick={gh.stop}>{tx('Annulla')}</button></>
              : <button className="mini" onClick={() => void gh.connect(setError)}>{tx('Collega l\'account GitHub')}</button>}
          </span>
          <span className="small muted">{tx('{0} da inviare, {1} errori', sending.length, errors.length)}</span>
          <button disabled={!!busy || !sending.length || !target} onClick={() => void saveZip()} title={tx('I file come andrebbero nel loro repository, per controllarli')}>{tx('Salva ZIP di prova')}</button>
          <button className="primary" disabled={!!busy || !sending.length || !!errors.length || !gh.login || !!done} onClick={() => void send()}>{tx('Invia ({0})', sending.length)}</button>
          <button onClick={onClose}>{tx('Chiudi')}</button>
        </div>
      </div>
    </div>
  );
}
