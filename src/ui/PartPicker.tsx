// Scelta di uno o più articoli della libreria (es. da collegare a un simbolo nell'editor): elenco con
// ricerca su codice, produttore, tipo e descrizione; per ogni articolo il simbolo che usa già.
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../model/store';
import { getSymbol } from '../model/geometry';
import { tx } from '../i18n/ui';

interface Request { title: string; symbolId?: string; resolve: (v: string[] | undefined) => void }
let show: ((r: Request) => void) | undefined;

/** Chiede gli articoli (codici); symbolId: il simbolo a cui si collegano (quelli già collegati non si ripropongono) */
export function pickParts(title: string, symbolId?: string): Promise<string[] | undefined> {
  return new Promise(resolve => {
    if (!show) { resolve(undefined); return; }
    show({ title, symbolId, resolve });
  });
}

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function PartPickerHost() {
  const library = useStore(s => s.library);
  const project = useStore(s => s.project);
  const [req, setReq] = useState<Request | null>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  useEffect(() => {
    show = r => { setReq(r); setQ(''); setSel(new Set()); };
    return () => { show = undefined; };
  }, []);
  const shown = useMemo(() => {
    if (!req) return [];
    const words = plain(q).split(/\s+/).filter(Boolean);
    return library.filter(p => p.symbolId !== req.symbolId)
      .filter(p => { const t = plain(`${p.partNr} ${p.manufacturer ?? ''} ${p.typeNr ?? ''} ${p.descr1 ?? ''} ${p.productGroup ?? ''}`); return words.every(w => t.includes(w)); })
      .slice(0, 300);
  }, [req, q, library]);
  if (!req) return null;
  const finish = (v: string[] | undefined) => { req.resolve(v); setReq(null); };
  const toggle = (nr: string) => setSel(s => { const n = new Set(s); if (n.has(nr)) n.delete(nr); else n.add(nr); return n; });
  return (
    <div className="modal-back" onMouseDown={e => { if (e.target === e.currentTarget) finish(undefined); }}>
      <div className="modal branch-picker part-picker" role="dialog" aria-label={req.title}
        onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); finish(undefined); } }}>
        <h3>{req.title}</h3>
        <input type="search" className="search" autoFocus placeholder={tx('Cerca per codice, produttore, tipo, descrizione…')} value={q} onChange={e => setQ(e.target.value)} />
        <div className="sym-tree branch-list">
          {shown.map(p => {
            const other = p.symbolId ? getSymbol(p.symbolId, project) : undefined;
            return (
              <label key={p.partNr} className={`tree-row${sel.has(p.partNr) ? ' focus active' : ''}`} title={[p.typeNr, p.productGroup, p.source].filter(Boolean).join(' · ')}>
                <input type="checkbox" checked={sel.has(p.partNr)} onChange={() => toggle(p.partNr)} />
                <span className="tree-label"><b>{p.partNr}</b> <span className="muted small">{[p.manufacturer, p.descr1].filter(Boolean).join(' · ')}</span></span>
                {p.symbolId && <span className="muted small" title={tx('Usa già un altro simbolo: scegliendolo passa a questo')}>{tx('ora: {0}', other?.name ?? p.symbolId)}</span>}
              </label>
            );
          })}
          {!shown.length && <p className="muted small pad">{library.length ? tx('Nessun articolo trovato.') : tx('La libreria degli articoli è vuota.')}</p>}
          {shown.length === 300 && <p className="muted small pad">{tx('Mostrati i primi 300: affina la ricerca.')}</p>}
        </div>
        <div className="modal-actions">
          <span className="muted small">{tx('{0} scelti', sel.size)}</span>
          <span className="spacer" />
          <button onClick={() => finish(undefined)}>{tx('Annulla')}</button>
          <button className="primary" disabled={!sel.size} onClick={() => finish([...sel])}>{tx('Collega')}</button>
        </div>
      </div>
    </div>
  );
}
