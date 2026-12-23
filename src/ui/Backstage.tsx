// Pagina File della barra multifunzione (come il «Backstage» di Office): a pagina intera, a sinistra i
// comandi del file (nuovo, apri, salva, stampa…), a destra la schermata iniziale con i progetti recenti
// oppure l'elenco di cosa si può importare ed esportare, con la spiegazione di ogni voce.
import { useEffect, useState } from 'react';
import { useStore } from '../model/store';
import * as A from './actions';
import { buildMenus, type Item } from './MenuBar';
import { StartBody } from './StartScreen';
import { openSettingsAt } from './SettingsDialog';
import { keyLabel } from './shortcuts';
import { Icon } from './icons';
import { COMMUNITY_SITE } from '../model/community';
import { tx } from '../i18n/ui';

declare const __APP_VERSION__: string | undefined;

type Pane = 'start' | 'import' | 'export' | 'community';

/** Voci del menu File sotto un titolo (Importa, Esporta) */
function section(items: Item[], header: string): Extract<Item, { run: () => void }>[] {
  const out: Extract<Item, { run: () => void }>[] = [];
  let inside = false;
  for (const it of items) {
    if ('header' in it) inside = it.header === header;
    else if ('sep' in it) { if (inside && out.length) inside = false; }
    else if (inside) out.push(it);
  }
  return out;
}

export function Backstage() {
  const open = useStore(s => s.dialog === 'backstage');
  const [pane, setPane] = useState<Pane>('start');
  useEffect(() => { if (open) setPane('start'); }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') useStore.getState().setDialog(null); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);
  if (!open) return null;
  const st = useStore.getState;
  const close = () => st().setDialog(null);
  // I comandi chiudono prima la pagina (molti aprono un dialogo del sistema o un'altra finestra)
  const go = (f: () => unknown) => () => { close(); void f(); };
  const file = buildMenus(st())[0].items;
  const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '';
  const nav = (icon: string, label: string, run: () => void, opts: { key?: string; on?: boolean } = {}) => (
    <button className={opts.on ? 'bs-nav on' : 'bs-nav'} onClick={run}>
      <Icon name={icon} size={18} /><span>{label}</span>{opts.key && <kbd>{opts.key}</kbd>}
    </button>
  );
  const list = (header: string) => (
    <div className="bs-list">
      {section(file, header).map((it, k) => (
        <button key={k} className="bs-row" disabled={it.disabled} onClick={go(it.run)}>
          <b>{it.label}</b>{it.title && <span className="small muted">{it.title}</span>}
        </button>
      ))}
    </div>
  );
  return (
    <div className="backstage modal-back" role="dialog" aria-label={tx('File')}>
      <nav className="bs-side">
        <button className="bs-back" onClick={close} title={tx('Torna al progetto (Esc)')}><Icon name="back" size={20} /></button>
        {nav('home', tx('Inizio'), () => setPane('start'), { on: pane === 'start' })}
        {nav('new', tx('Nuovo progetto'), go(A.newProject), { key: keyLabel('new') })}
        {nav('open', tx('Apri…'), go(A.openProject), { key: keyLabel('open') })}
        {nav('open', tx('Apri accanto…'), go(A.openProjectAlongside))}
        {nav('folder', tx('Progetti d\'esempio…'), go(() => st().setDialog('examples')))}
        {nav('save', tx('Salva'), go(() => A.saveProject()), { key: keyLabel('save') })}
        {nav('saveAs', tx('Salva con nome…'), go(() => A.saveProject(true)), { key: keyLabel('saveAs') })}
        <div className="bs-sep" />
        {nav('import', tx('Importa'), () => setPane('import'), { on: pane === 'import' })}
        {nav('export', tx('Esporta'), () => setPane('export'), { on: pane === 'export' })}
        {nav('web', tx('Libreria della comunità'), () => setPane('community'), { on: pane === 'community' })}
        {nav('print', tx('Stampa…'), go(() => st().setDialog('print')), { key: keyLabel('print') })}
        {nav('pdf', 'PDF…', go(A.exportPdfAction))}
        <div className="bs-fill" />
        {nav('settings', tx('Impostazioni'), go(() => openSettingsAt('commandBar')))}
        {nav('info', tx('Informazioni'), go(() => st().setDialog('about')))}
      </nav>
      <main className="bs-main">
        {pane === 'start' && <>
          <h2>OpenWiring <span className="muted">{version}</span></h2>
          <div className="start-screen"><StartBody close={close} /></div>
        </>}
        {pane === 'import' && <><h2>{tx('Importa')}</h2>{list(tx('Importa'))}</>}
        {pane === 'export' && <><h2>{tx('Esporta')}</h2>{list(tx('Esporta'))}</>}
        {pane === 'community' && <>
          <h2>{tx('Libreria della comunità')}</h2>
          <p className="muted small">{tx('Simboli, cartigli e articoli condivisi dagli utenti di OpenWiring (licenza CC BY 4.0).')}</p>
          <div className="bs-list">
            {([
              [tx('Scarica dalla comunità…'), tx('Simboli, cartigli e articoli nuovi e aggiornati, da installare nella tua libreria'), () => st().openCommunity('get')],
              [tx('Condividi nella comunità…'), tx('I simboli, cartigli e articoli creati da te: inviali alla libreria della comunità'), () => st().openCommunity('share')],
              [tx('Condividi un cartiglio…'), tx('I tuoi cartigli, senza logo né dati di ditte o clienti'), () => st().openCommunity('share', undefined, 'titleblocks')],
              [tx('Condividi un articolo…'), tx('Gli articoli scritti da te, con il loro simbolo; mai prezzi, fornitori o foto'), () => st().openCommunity('share', undefined, 'parts')],
              [tx('Apri la galleria online'), COMMUNITY_SITE, () => { window.open(COMMUNITY_SITE, '_blank', 'noopener'); }],
            ] as [string, string, () => void][]).map(([label, title, run]) => (
              <button key={label} className="bs-row" onClick={go(run)}><b>{label}</b><span className="small muted">{title}</span></button>
            ))}
          </div>
        </>}
      </main>
    </div>
  );
}
