// Interruttore del ponte di controllo per gli agenti IA esterni (server MCP `openwiring mcp`):
// spento in partenza; acceso, gli agenti di questo computer lavorano sul progetto aperto.
import { useEffect, useState } from 'react';
import type { AgentControlState } from '../io/fileio';
import { tx } from '../i18n/ui';

export function AgentControl() {
  const bridge = window.elettro;
  const [state, setState] = useState<AgentControlState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void bridge?.agentGet?.().then(setState); }, [bridge]);
  if (!bridge?.agentSet) return null;
  const toggle = async (on: boolean) => {
    setBusy(true);
    try { setState(await bridge.agentSet!(on)); } finally { setBusy(false); }
  };
  return (
    <div className="pad">
      <h4>{tx('Controllo da agenti esterni (MCP)')}</h4>
      <label className="row">
        <input type="checkbox" disabled={busy || !state} checked={!!state?.enabled} onChange={e => void toggle(e.target.checked)} />
        {' '}{tx('Permetti agli agenti IA di lavorare sul progetto aperto')}
      </label>
      <p className="muted small">
        {tx('Claude Code, Codex e gli altri agenti collegati al server MCP di OpenWiring leggono, controllano e modificano il progetto aperto: le modifiche si vedono subito e si tolgono con Annulla. Accetta solo programmi di questo computer che conoscono la chiave scritta in {0}.', state?.file ?? 'agent-bridge.json')}
      </p>
      {state?.enabled && (state.listening
        ? <p className="issue-ok small">{tx('Attivo sulla porta {0}', String(state.port))}</p>
        : <p className="issue-error small">{tx('Non attivo: {0}', state.error ?? '?')}</p>)}
      <p className="muted small">
        {tx('Per collegare Claude Code, dalla cartella dei sorgenti di OpenWiring:')}
        <br /><code>claude mcp add openwiring -- node "$PWD/dist-cli/openwiring.mjs" mcp</code>
      </p>
    </div>
  );
}
