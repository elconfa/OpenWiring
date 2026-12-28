// Scheda articolo: i campi di OpenECraft con le loro scelte (gruppo e sottogruppo del loro elenco, tipi di funzione,
// lato dell'accessorio) e i loro controlli mentre si scrive, così un articolo nuovo si condivide com'è.
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../model/store';
import type { Part } from '../model/types';
import { oecFieldsOf, templatesOf, FN_NAMES } from '../io/oecItem';
import { oecFunctions, partProblems, type OecFn } from '../io/openecraftContrib';
import { oecRules, refreshOecRules, groupOf, TOP_GROUPS, ACCESSORY_MOUNTS, MOUNTINGS } from '../io/oecRules';
import { loadRules } from '../io/openecraftGithub';
import { tx, tn, uiLang } from '../i18n/ui';

/** Attributi delle versioni fino alla 2.2.12 che tenevano questi campi */
const LEGACY: Partial<Record<keyof Part, string[]>> = {
  identifier: ['Lettera di sigla'], techData: ['Dati tecnici', 'Ponticello'], mounting: ['Montaggio'], accessories: ['Accessori'],
  accessory: ['Accessorio', 'Montaggio accessorio'], accessoryMount: ['Montaggio accessorio'], descriptions: ['OpenECraft descrizione'], productGroup: ['OpenECraft gruppo', 'Gruppo'],
};

const list = (s: string) => s.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);

function useOecRules() {
  const [rules, setRules] = useState(oecRules);
  useEffect(() => { void refreshOecRules(loadRules).then(setRules); }, []);
  return rules;
}

/** Modifica dell'articolo che toglie anche gli attributi vecchi dello stesso campo */
function useSave(part: Part) {
  const st = useStore.getState;
  return (patch: Partial<Part>) => {
    const keys = (Object.keys(patch) as (keyof Part)[]).flatMap(k => LEGACY[k] ?? []).filter(k => part.attrs?.[k] !== undefined);
    if (keys.length) {
      const lib = st().library.find(x => x.partNr === part.partNr);
      if (lib?.lite) patch.attrs = { ...lib.attrs, ...Object.fromEntries(keys.map(k => [k, ''])) };
      else { const a = { ...part.attrs }; for (const k of keys) delete a[k]; patch.attrs = a; }
    }
    st().updatePart(part.partNr, patch);
  };
}

export function PartOecFields({ part }: { part: Part }) {
  const rules = useOecRules();
  const library = useStore(s => s.library);
  const known = useMemo(() => new Set(library.map(p => p.partNr.toLowerCase())), [library]);
  const save = useSave(part);
  const f = oecFieldsOf(part);
  const problems = useMemo(() => partProblems(part, rules, known), [part, rules, known]);
  const group = f.group && rules.groups[f.group] ? f.group : groupOf(rules, part.subGroup ?? '') || f.group;
  const subs = rules.groups[group] ?? [];
  const english = uiLang() !== 'en';
  const text = (k: keyof Part, label: string, value: string, apply: (v: string) => Partial<Part>, opts: { list?: string; area?: boolean; placeholder?: string } = {}) => (
    <tr>
      <td className="prop-name">{tx(label)}</td>
      <td className="prop-value">
        {opts.area
          ? <textarea key={`${part.partNr}-${String(k)}`} rows={4} defaultValue={value} placeholder={opts.placeholder} onBlur={e => { if (e.target.value.trim() !== value) save(apply(e.target.value.trim())); }} />
          : <input key={`${part.partNr}-${String(k)}`} defaultValue={value} list={opts.list} placeholder={opts.placeholder} onBlur={e => { if (e.target.value.trim() !== value) save(apply(e.target.value.trim())); }} />}
      </td>
    </tr>
  );
  return (
    <>
      <h4>{tx('OpenECraft')}</h4>
      <p className="muted small">{tx('Campi come nei cataloghi di OpenECraft: con questi l\'articolo si condivide com\'è. I testi per OpenECraft vanno in inglese.')}</p>
      {problems.length > 0 && (
        <ul className="oec-problems small">
          {problems.map((p, i) => <li key={i} className={p.error ? 'error' : 'warn'}>{p.error ? '✕' : '⚠'} {p.text}</li>)}
        </ul>
      )}
      {!problems.length && <p className="small ok">✓ {tx('Pronto per OpenECraft')}</p>}
      <table className="prop-table">
        <tbody>
          {english && text('descriptions', tn('Descrizione inglese'), f.english, v => ({ descriptions: { ...(part.descriptions ?? {}), en: v } }), { placeholder: tx('es. {0}', 'Miniature circuit breaker 3P, C, 16 A') })}
          <tr>
            <td className="prop-name">{tx('Gruppo principale')}</td>
            <td className="prop-value">
              <select value={part.topGroup ?? 'Electrical'} onChange={e => save({ topGroup: e.target.value === 'Electrical' ? undefined : e.target.value })}>
                {TOP_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </td>
          </tr>
          <tr>
            <td className="prop-name">{tx('Gruppo prodotto')}</td>
            <td className="prop-value">
              <select value={group} onChange={e => save({ productGroup: e.target.value || undefined, subGroup: undefined })}>
                <option value="">{tx('— scegli —')}</option>
                {group && !rules.groups[group] && <option value={group}>{tx('{0} (non è di OpenECraft)', group)}</option>}
                {Object.keys(rules.groups).map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </td>
          </tr>
          <tr>
            <td className="prop-name">{tx('Sottogruppo')}</td>
            <td className="prop-value">
              <select value={part.subGroup ?? ''} onChange={e => save({ subGroup: e.target.value || undefined, ...(e.target.value && group !== f.group ? { productGroup: group } : {}) })}>
                <option value="">{tx('— scegli —')}</option>
                {part.subGroup && !subs.includes(part.subGroup) && <option value={part.subGroup}>{tx('{0} (non è di OpenECraft)', part.subGroup)}</option>}
                {subs.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </td>
          </tr>
          {text('identifier', tn('Lettera di sigla'), f.identifier, v => ({ identifier: v || undefined }), { placeholder: tx('es. {0}', 'K, Q, F, XD') })}
          {text('mounting', tn('Montaggio'), f.mounting, v => ({ mounting: v || undefined }), { list: 'oec-mountings', placeholder: tx('es. {0}', 'Mounting rail 35 mm') })}
          {text('techData', tn('Dati tecnici'), f.techData, v => ({ techData: v || undefined }), { area: true, placeholder: tx('Una riga per dato, «Nome: valore» (es. Poles: 3); «Jumper: <codice>» per il ponticello del morsetto') })}
          {text('certificates', tn('Certificati'), part.certificates ?? '', v => ({ certificates: v || undefined }), { placeholder: tx('es. {0}', 'CE, UL') })}
          <tr>
            <td className="prop-name">{tx('Accessorio')}</td>
            <td className="prop-value">
              <label className="inline-check" title={tx('L\'articolo si monta su un altro (contatto ausiliario, blocco contatti…)')}>
                <input type="checkbox" checked={f.accessory} onChange={e => save({ accessory: e.target.checked || undefined, accessoryMount: e.target.checked ? f.accessoryMount || 'Front' : undefined })} />
                {' '}{tx('Si monta su un altro articolo (accessorio)')}
              </label>
              {f.accessory && (
                <select value={f.accessoryMount} onChange={e => save({ accessory: true, accessoryMount: e.target.value || undefined })} style={{ width: 'auto', marginLeft: 8 }}>
                  <option value="">{tx('automatico')}</option>
                  {ACCESSORY_MOUNTS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              )}
            </td>
          </tr>
          {text('accessories', tn('Accessori'), f.accessories.join(', '), v => ({ accessories: list(v).length ? list(v) : undefined }), { placeholder: tx('Codici separati da virgola') })}
          {f.accessory && text('fits', tn('Si monta su'), (part.fits ?? []).join(', '), v => ({ fits: list(v).length ? list(v) : undefined }), { placeholder: tx('Codici separati da virgola') })}
        </tbody>
      </table>
      <datalist id="oec-mountings">{MOUNTINGS.map(m => <option key={m} value={m} />)}</datalist>
    </>
  );
}

/** Modello funzione come le funzioni di OpenECraft: tipo, punti di connessione (prima gli ingressi, poi le uscite), descrizione */
export function PartOecFunctions({ part }: { part: Part }) {
  const rules = useOecRules();
  const save = useSave(part);
  const kinds = useMemo(() => [...rules.kinds].sort(), [rules]);
  const shown = useMemo(() => oecFunctions(part.functionTemplates, part.subGroup ?? ''), [part]);
  const [rows, setRows] = useState<OecFn[]>(shown);
  useEffect(() => setRows(shown), [shown]);
  const guessed = part.functionTemplates.some(t => t.connections.length && !t.kind);
  const commit = (next: OecFn[]) => {
    setRows(next);
    const old = new Map(part.functionTemplates.map(t => [t.connections.join(' '), t]));
    // Le righe ancora senza punti di connessione restano solo nella tabella (il morsetto può non averne)
    const fts = templatesOf(next.filter(r => r.kind && (r.pins.trim() || r.kind === 'Terminal')).map(r => ({ ...r, pins: r.pins.trim().replace(/\s+/g, ' ') }))).map(t => {
      // Categoria e funzione del morsetto EPLAN restano
      const o = old.get(t.connections.join(' '));
      return { ...t, ...(o?.category ? { category: o.category } : {}), ...(o?.terminalFunction ? { terminalFunction: o.terminalFunction } : {}) };
    });
    save({ functionTemplates: fts });
  };
  const edit = (i: number, patch: Partial<OecFn>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } as OecFn : r)));
  return (
    <>
      <h4>{tx('Modello funzione (punti di connessione)')}</h4>
      <p className="muted small">{tx('Una riga per funzione di OpenECraft. Per gli apparecchi a più poli si scrivono prima gli ingressi e poi le uscite (es. Breaker3: 1 3 5 2 4 6); nell\'app diventano un polo per volta.')}</p>
      {guessed && <p className="small warn">⚠ {tx('Tipi proposti dall\'app dalle descrizioni: controllali e conferma.')} <button className="mini" onClick={() => commit(rows)}>{tx('Conferma i tipi')}</button></p>}
      <table className="grid oec-functions">
        <thead><tr><th>{tx('Tipo')}</th><th>{tx('Punti di connessione')}</th><th>{tx('Descrizione')}</th><th /></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>
                <select value={r.kind} onChange={e => commit(rows.map((x, k) => (k === i ? { ...x, kind: e.target.value } as OecFn : x)))}>
                  {!kinds.includes(r.kind) && <option value={r.kind}>{r.kind}</option>}
                  {kinds.map(k => <option key={k} value={k}>{k}{FN_NAMES[k] ? ` · ${tx(FN_NAMES[k])}` : ''}</option>)}
                </select>
              </td>
              <td><input value={r.pins} onChange={e => edit(i, { pins: e.target.value })} onBlur={() => commit(rows)} placeholder="13 14" /></td>
              <td><input value={r.description} onChange={e => edit(i, { description: e.target.value })} onBlur={() => commit(rows)} placeholder={FN_NAMES[r.kind] ? tx(FN_NAMES[r.kind]) : ''} /></td>
              <td><button className="mini" title={tx('Togli la funzione')} onClick={() => commit(rows.filter((_, k) => k !== i))}>✕</button></td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={4} className="muted">{tx('Nessuna funzione.')}</td></tr>}
        </tbody>
      </table>
      <div className="row-buttons">
        <button onClick={() => setRows([...rows, { kind: 'No', pins: '', description: '' }])}>{tx('Aggiungi funzione')}</button>
      </div>
    </>
  );
}
