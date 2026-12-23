// Finestra «Controlla la libreria»: simboli della libreria personale senza funzione, senza punti di
// connessione, senza descrizione o doppi, con le correzioni in blocco (funzioni proposte, unifica i doppi)
// e il passaggio all'editor per gli altri.
import { useMemo, useState } from 'react';
import { DialogShell, useDialogOpen } from './DialogShell';
import { useStore } from '../model/store';
import { checkLibrary, type LibraryIssue } from '../model/libraryCheck';
import { functionById } from '../model/symbolFunctions';
import { SymbolPreview } from './SymbolLibrary';
import { openUnifySymbols } from './LibrarySync';
import { qetFilledSymbols } from '../io/qetRepair';
import * as A from './actions';
import { tx, tn } from '../i18n/ui';

const ISSUE: Record<LibraryIssue, string> = {
  nofunc: tn('senza funzione'), nopins: tn('senza punti di connessione'), nodesc: tn('senza descrizione'), duplicate: tn('doppio (stesso disegno)'),
};

export function LibraryCheckDialog() {
  const open = useDialogOpen('libraryCheck');
  if (!open) return null;
  return <LibraryCheckBody />;
}

function LibraryCheckBody() {
  const st = useStore.getState;
  const library = useStore(s => s.symbolLibrary);
  const userFunctions = useStore(s => s.userFunctions);
  const rows = useMemo(() => checkLibrary(library), [library]);
  const [only, setOnly] = useState<LibraryIssue | ''>('');
  const close = () => st().setDialog(null);
  const count = (k: LibraryIssue) => rows.filter(r => r.issues.includes(k)).length;
  const shown = rows.filter(r => !only || r.issues.includes(only)).slice(0, 300);
  const proposals = rows.filter(r => r.proposedFunc).length;
  const qetFilled = useMemo(() => qetFilledSymbols(library).length, [library]);
  const live = library.filter(s => !s.category.startsWith('Eliminare') && !s.hidden).length;
  return (
    <DialogShell className="wide library-check" label={tx('Controlla la libreria')} onClose={close}>
      <h3>{tx('Controlla la libreria')}</h3>
      <p className="muted small">{rows.length ? tx('{0} simboli su {1} da sistemare. La funzione e la descrizione servono a trovarli; i doppi si unificano.', rows.length, live) : tx('Tutti i {0} simboli della libreria personale hanno funzione, punti di connessione e descrizione, e non ci sono doppi.', live)}</p>
      <div className="community-bar">
        <select value={only} onChange={e => setOnly(e.target.value as LibraryIssue | '')}>
          <option value="">{tx('Tutti i problemi ({0})', rows.length)}</option>
          {(Object.keys(ISSUE) as LibraryIssue[]).map(k => <option key={k} value={k}>{`${tx(ISSUE[k])} (${count(k)})`}</option>)}
        </select>
        <button disabled={!proposals} onClick={() => { const n = st().assignSymbolFunctions(false); st().logMsg(tx('Funzione assegnata a {0} simboli', n)); }}
          title={tx('A ogni simbolo senza funzione quella proposta dal nome e dalla cartella')}>{tx('Assegna le funzioni proposte ({0})', proposals)}</button>
        <button disabled={!count('duplicate')} onClick={() => { close(); openUnifySymbols(); }}>{tx('Unifica i doppi…')}</button>
        {qetFilled > 0 && <button onClick={() => { close(); void A.repairQetFillsAction(); }}
          title={tx('Toglie i riempimenti neri sbagliati ai simboli importati da QElectroTech con le versioni precedenti')}>{tx('Ripara QElectroTech ({0})', qetFilled)}</button>}
      </div>
      <div className="library-check-list">
        <table className="grid">
          <thead><tr><th /><th>{tx('Simbolo')}</th><th>{tx('Cartella')}</th><th>{tx('Da sistemare')}</th><th /></tr></thead>
          <tbody>
            {shown.map(r => (
              <tr key={r.sym.id}>
                <td><SymbolPreview sym={r.sym} size={32} /></td>
                <td>{r.sym.name}</td>
                <td className="muted small">{r.sym.category}</td>
                <td className="small">{r.issues.map(k => tx(ISSUE[k])).join(', ')}{r.proposedFunc ? ` · ${tx('proposta: {0}', tx(functionById(r.proposedFunc, userFunctions)?.name ?? r.proposedFunc))}` : ''}</td>
                <td><button className="mini" onClick={() => { close(); st().openSymbolEditor(r.sym); }}>{tx('Modifica')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length > 300 && !only && <p className="muted small">{tx('Mostrati i primi 300: scegli un problema per vedere gli altri.')}</p>}
      </div>
      <div className="modal-actions"><button onClick={close}>{tx('Chiudi')}</button></div>
    </DialogShell>
  );
}
