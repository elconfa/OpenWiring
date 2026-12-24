// Articoli ▸ Verifica articoli: controlli dei dati di base degli articoli (libreria o progetto), con filtro
// per gravità e tipo; clic su una riga apre la scheda dell'articolo nella vista Articoli.
import { useMemo, useState } from 'react';
import { useStore } from '../model/store';
import { BUILTIN_SYMBOLS } from '../model/symbols';
import { checkParts, PART_CHECKS, type PartIssueLevel } from '../model/partCheck';
import { tx } from '../i18n/ui';

const LEVELS: [PartIssueLevel, string][] = [['error', 'Errori'], ['warn', 'Avvisi'], ['info', 'Note']];

export function PartCheckDialog({ onPick, onClose }: { onPick: (partNr: string) => void; onClose: () => void }) {
  const library = useStore(s => s.library);
  const project = useStore(s => s.project);
  const symbolLibrary = useStore(s => s.symbolLibrary);
  const [scope, setScope] = useState<'library' | 'project'>('library');
  const [levels, setLevels] = useState<Set<PartIssueLevel>>(new Set(['error', 'warn']));
  const [code, setCode] = useState('');

  const parts = scope === 'library' ? library : project.parts;
  const issues = useMemo(() => checkParts(parts, [...BUILTIN_SYMBOLS, ...(project.customSymbols ?? []), ...symbolLibrary]),
    [parts, project.customSymbols, symbolLibrary]);
  const count = (l: PartIssueLevel) => issues.filter(i => i.level === l && (!code || i.code === code)).length;
  const shown = issues.filter(i => levels.has(i.level) && (!code || i.code === code));
  const toggle = (l: PartIssueLevel) => setLevels(s => { const x = new Set(s); if (x.has(l)) x.delete(l); else x.add(l); return x; });
  const parts_ = new Set(shown.map(i => i.partNr)).size;

  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal wide part-search" onMouseDown={e => e.stopPropagation()} role="dialog" aria-label={tx('Verifica degli articoli')}>
        <h3>{tx('Verifica degli articoli')}</h3>
        <div className="part-search-bar">
          <select value={scope} onChange={e => setScope(e.target.value as 'library' | 'project')} aria-label={tx('Articoli da verificare')}>
            <option value="library">{tx('Libreria ({0} articoli)', library.length)}</option>
            <option value="project">{tx('Progetto aperto ({0} articoli)', project.parts.length)}</option>
          </select>
          <select value={code} onChange={e => setCode(e.target.value)} aria-label={tx('Tipo di controllo')}>
            <option value="">{tx('Tutti i controlli')}</option>
            {Object.entries(PART_CHECKS).map(([k, l]) => <option key={k} value={k}>{tx(l)}</option>)}
          </select>
          {LEVELS.map(([l, label]) => (
            <label key={l} className="small nowrap"><input type="checkbox" checked={levels.has(l)} onChange={() => toggle(l)} /> {tx(label)} ({count(l)})</label>
          ))}
        </div>
        <p className="small muted">{shown.length ? tx('{0} segnalazioni su {1} articoli. Clic su una riga: apre l\'articolo.', shown.length, parts_) : tx('Nessuna segnalazione.')}</p>
        <div className="part-search-results">
          {shown.length > 0 && (
            <table className="grid">
              <thead><tr><th></th><th>{tx('Codice articolo')}</th><th>{tx('Controllo')}</th><th>{tx('Messaggio')}</th></tr></thead>
              <tbody>
                {shown.slice(0, 2000).map((i, n) => (
                  <tr key={n} className="clickable" onClick={() => onPick(i.partNr)}>
                    <td className={`check-${i.level}`}>{i.level === 'error' ? '⛔' : i.level === 'warn' ? '⚠️' : 'ℹ️'}</td>
                    <td className="mono nowrap">{i.partNr}</td>
                    <td className="small nowrap">{tx(PART_CHECKS[i.code] ?? i.code)}</td>
                    <td>{i.msg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {shown.length > 2000 && <p className="small muted">{tx('… e altre {0}: usa i filtri', shown.length - 2000)}</p>}
        </div>
        <div className="modal-actions"><button onClick={onClose}>{tx('Chiudi')}</button></div>
      </div>
    </div>
  );
}
