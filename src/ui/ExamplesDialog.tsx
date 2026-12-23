// Progetti d'esempio: elenco per livello (base, intermedio, avanzato) con descrizione e pulsante per aprirli.
import { useStore } from '../model/store';
import { EXAMPLES, type ExampleLevel } from '../model/examples';
import * as A from './actions';
import { tx, tn } from '../i18n/ui';

const LEVELS: [ExampleLevel, string, string][] = [
  ['base', tn('Base'), tn('Un circuito per volta: autoritenuta, motore, inversione, temporizzatore')],
  ['intermedio', tn('Intermedio'), tn('Come nei progetti veri: più pagine collegate da rimandi, morsettiere, cavi, PLC')],
  ['avanzato', tn('Avanzato'), tn('Sicurezza, inverter, rete Profinet e una macchina completa')],
];

export function ExamplesDialog() {
  const open = useStore(s => s.dialog === 'examples');
  const st = useStore.getState;
  if (!open) return null;
  const close = () => st().setDialog(null);
  const pick = (run: () => Promise<void>) => () => { close(); void run(); };
  return (
    <div className="modal-back" onMouseDown={close}>
      <div className="modal about examples" onMouseDown={e => e.stopPropagation()} role="dialog" aria-label={tx('Progetti d\'esempio')}>
        <h3>{tx('Progetti d\'esempio')}</h3>
        <div className="about-body">
          <p className="small muted">{tx('Progetti pronti da aprire, studiare e modificare: ogni esempio passa tutti i controlli. Si aprono come progetti nuovi, non ancora salvati.')}</p>
          {LEVELS.map(([lv, name, hint]) => (
            <section key={lv}>
              <h4>{tx(name)} <span className="small muted">· {tx(hint)}</span></h4>
              <div className="example-list">
                {EXAMPLES.filter(e => e.level === lv).map(e => (
                  <button key={e.id} className="example-item" onClick={pick(() => A.openExample(e.id))} title={tx('Apri l\'esempio')}>
                    <b>{e.title}</b>
                    <span className="small muted">{e.description}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
          <h4>{tx('Progetto dimostrativo')}</h4>
          <div className="example-list">
            <button className="example-item" onClick={pick(A.loadExample)}>
              <b>{tx('Avviamento motore pompa')}</b>
              <span className="small muted">{tx('Il progetto che si apre al primo avvio: potenza, comando, PLC, rete e unifilare')}</span>
            </button>
          </div>
        </div>
        <div className="modal-actions">
          <button className="primary" onClick={close}>{tx('Chiudi')}</button>
        </div>
      </div>
    </div>
  );
}
