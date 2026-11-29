// Ponte di controllo per gli agenti IA (server MCP collegato all'app): il processo principale riceve
// le richieste sulla porta locale e le passa qui; si eseguono sul progetto aperto con le azioni dello
// stato, così le modifiche passano per Annulla/Ripeti e si vedono subito sullo schema.
import { useStore } from '../model/store';
import { checkText, exportText, verify, catalog, guide, projectSummary, stripFence } from '../model/agentOps';
import { saveProject } from './actions';
import { tx } from '../i18n/ui';

type Params = Record<string, unknown>;
const st = () => useStore.getState();
const strings = (v: unknown) => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? v.split(',').map(s => s.trim()) : undefined);

function info() {
  const s = st();
  const page = s.project.pages.find(p => p.id === s.pageId);
  return {
    ...projectSummary(s.project),
    file: s.filePath ?? null,
    dirty: s.dirty,
    currentPage: page?.name ?? null,
    view: s.view,
    undo: s.past.length,
    redo: s.future.length,
    selection: selection(),
    readOnly: !!s.viewing,
  };
}

/** Elementi selezionati sulla pagina corrente, descritti con la sigla o il numero del filo */
function selection() {
  const s = st();
  const page = s.project.pages.find(p => p.id === s.pageId);
  if (!page || !s.selection.length) return [];
  const sel = new Set(s.selection);
  return page.elements.filter(e => sel.has(e.id)).map(e => {
    if (e.kind === 'symbol') return { kind: 'simbolo', id: e.id, tag: e.tag ? `-${e.tag}` : '', symbol: e.symbolId, at: [e.x, e.y] };
    if (e.kind === 'wire') return { kind: 'filo', id: e.id, points: e.points.map(p => [p.x, p.y]) };
    return { kind: e.kind, id: e.id };
  });
}

function writable() {
  if (st().viewing) throw new Error('è aperta una revisione archiviata in sola lettura: chiudila prima di modificare il progetto');
}

function gotoPage(name: string) {
  const s = st();
  const pg = s.project.pages.find(p => p.name === name);
  if (!pg) throw new Error(`pagina inesistente: ${name} (pagine: ${s.project.pages.map(p => p.name).join(', ')})`);
  useStore.setState({ pageId: pg.id, view: 'schema', selection: [] });
  return { currentPage: pg.name };
}

export async function handleAgent(method: string, p: Params): Promise<unknown> {
  const s = st();
  const lib = s.symbolLibrary;
  switch (method) {
    case 'info': return info();
    case 'export': return { text: exportText(s.project, lib, { pages: strings(p.pages), catalog: !!p.catalog, projectData: p.projectData as boolean | undefined }) };
    case 'check': return checkText(s.project, String(p.text ?? ''));
    case 'apply': {
      writable();
      const text = stripFence(String(p.text ?? ''));
      const trial = checkText(s.project, text);
      if (!trial.ok && p.force !== true) return { ...trial, applied: false };
      // importText registra la modifica come un passo di Annulla e porta lo schema sulla prima pagina toccata
      const r = st().importText(text);
      if (r.errors.length) return { ...trial, applied: false };
      st().logMsg(tx('Agente IA: modifiche applicate al progetto'));
      return { ...trial, applied: true, undo: st().past.length };
    }
    case 'verify': return verify(s.project, { pages: strings(p.pages), level: p.level as 'error' | 'warn' | 'info' | undefined });
    case 'catalog': return { text: catalog(s.project, lib, !!p.all) };
    case 'guide': return { text: guide(s.project, lib) };
    case 'goto': return gotoPage(String(p.page ?? ''));
    case 'undo': { writable(); s.undo(); return { undo: st().past.length, redo: st().future.length }; }
    case 'redo': { writable(); s.redo(); return { undo: st().past.length, redo: st().future.length }; }
    case 'save': {
      if (!s.filePath) throw new Error('il progetto non ha ancora un file: l\'utente deve salvarlo la prima volta dall\'app (Salva con nome)');
      const ok = await saveProject(false);
      return { saved: ok, file: st().filePath ?? null, dirty: st().dirty };
    }
    default: throw new Error(`metodo sconosciuto: ${method}`);
  }
}

/** Registra il ponte (solo nell'app desktop) */
export function installAgentBridge() {
  const bridge = window.elettro;
  if (!bridge?.onAgentRequest) return;
  bridge.onAgentRequest(async (id, method, params) => {
    try { bridge.agentReply!(id, { ok: true, result: await handleAgent(method, params ?? {}) }); }
    catch (e) { bridge.agentReply!(id, { ok: false, error: e instanceof Error ? e.message : String(e) }); }
  });
}
