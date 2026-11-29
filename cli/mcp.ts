// Server MCP (Model Context Protocol) di OpenWiring: `openwiring mcp`, su stdio (JSON-RPC 2.0, un
// messaggio per riga). Gli strumenti lavorano sul progetto aperto nell'app, se il ponte di controllo è
// acceso (Assistenti IA ▸ Controllo da agenti esterni), così l'utente vede le modifiche dal vivo e le
// può annullare; altrimenti su un progetto in memoria (aperto da file con `apri` o `--in`), senza app.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import type { Project, SymbolDef } from '../src/model/types';
import { emptyProject } from '../src/model/project';
import { parseProject, serializeProject } from '../src/io/fileio';
import { setUiLang, UI_LANGS, type UiLang } from '../src/i18n/ui';
import { applyText, checkText, exportText, verify, catalog, guide, projectSummary } from '../src/model/agentOps';

const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
type Json = Record<string, unknown>;
type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };

// ── Collegamento all'app ────────────────────────────────────────────────────────────────────────

/** File del ponte scritto dall'app (porta e chiave), nella cartella dei dati dell'app */
function bridgeFiles(): string[] {
  const home = homedir();
  const base = process.platform === 'darwin' ? join(home, 'Library', 'Application Support')
    : process.platform === 'win32' ? process.env.APPDATA ?? join(home, 'AppData', 'Roaming') : process.env.XDG_CONFIG_HOME ?? join(home, '.config');
  return ['OpenWiring', 'openwiring'].map(n => join(base, n, 'agent-bridge.json'));
}

interface Bridge { url: string; token: string }

function readBridge(): Bridge | null {
  for (const f of bridgeFiles()) {
    try {
      const b = JSON.parse(readFileSync(f, 'utf8')) as { port?: number; token?: string };
      if (b.port && b.token) return { url: `http://127.0.0.1:${b.port}/rpc`, token: b.token };
    } catch { /* file assente: ponte spento */ }
  }
  return null;
}

async function rpc(b: Bridge, method: string, params: Json = {}, timeoutMs = 200_000): Promise<unknown> {
  const res = await fetch(b.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${b.token}` },
    body: JSON.stringify({ method, params }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const r = await res.json() as { ok: boolean; result?: unknown; error?: string };
  if (!r.ok) throw new Error(r.error ?? `errore ${res.status}`);
  return r.result;
}

// ── Sessione ────────────────────────────────────────────────────────────────────────────────────

export interface McpOptions { library: () => SymbolDef[]; inFile?: string; headless?: boolean }

class Session {
  /** Progetto in memoria (senza app) */
  project: Project = emptyProject();
  file: string | null = null;
  dirty = false;
  past: Project[] = [];
  future: Project[] = [];
  private lib: SymbolDef[] | null = null;

  constructor(readonly opts: McpOptions) {
    if (opts.inFile) this.open(opts.inFile);
  }
  library() { return (this.lib ??= this.opts.library()); }

  /**
   * L'app, se il ponte è acceso e risponde. Una sessione senza app con modifiche non salvate resta
   * senza app, perché quelle modifiche non andrebbero perse in silenzio.
   */
  async app(): Promise<Bridge | null> {
    if (this.opts.headless || this.dirty) return null;
    const b = readBridge();
    if (!b) return null;
    try { await rpc(b, 'ping', {}, 3000); return b; } catch { return null; }
  }

  open(path: string) {
    const abs = resolve(path);
    this.project = existsSync(abs) ? parseProject(readFileSync(abs, 'utf8')) : emptyProject();
    this.file = abs;
    this.dirty = false; this.past = []; this.future = [];
  }
  edit(fn: (p: Project) => void) {
    const before = structuredClone(this.project);
    fn(this.project);
    this.past.push(before); this.future = [];
    if (this.past.length > 50) this.past.shift();
    this.dirty = true;
  }
}

// ── Strumenti ───────────────────────────────────────────────────────────────────────────────────

const str = { type: 'string' } as const;
const pages = { type: 'array', items: str, description: 'Nomi (numeri) delle pagine, es. ["2","3"]; senza: tutte' } as const;

const TOOLS = [
  {
    name: 'stato',
    description: 'Dove si lavora (app collegata o progetto in memoria), il progetto (pagine con nome, titolo, tipo, numero di elementi, se generate dal programma), file, modifiche non salvate, pagina corrente e selezione dell\'utente nell\'app. Chiamalo per primo.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'guida',
    description: 'La guida completa per agenti IA: formato testo delle pagine (OpenWiring testo v1), regole, convenzioni del progettista e catalogo dei simboli. Leggila prima di scrivere pagine.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'catalogo',
    description: 'Catalogo dei simboli (id, nome, lettera di sigla, punti di connessione con le coordinate relative) e tipi di scheda PLC.',
    inputSchema: { type: 'object', properties: { tutti: { type: 'boolean', description: 'Anche i simboli importati in blocco (QElectroTech, macro EPLAN)' } }, additionalProperties: false },
  },
  {
    name: 'esporta',
    description: 'Pagine del progetto in formato testo, da modificare e rimandare con `applica`. Una pagina riscritta sostituisce per intero quella con lo stesso numero: riscrivi tutti i suoi elementi con tutti gli attributi esportati.',
    inputSchema: { type: 'object', properties: { pagine: pages, catalogo: { type: 'boolean', description: 'Aggiungi il catalogo dei simboli' }, dati_progetto: { type: 'boolean', description: 'Aggiungi i dati di progetto (predefinito: solo esportando tutte le pagine)' } }, additionalProperties: false },
  },
  {
    name: 'controlla',
    description: 'Controlla un testo di pagine senza applicarlo: errori con il numero di riga, avvisi e problemi della verifica sulle pagine toccate. `ok: true` solo senza errori.',
    inputSchema: { type: 'object', properties: { testo: { ...str, description: 'Pagine in formato testo OpenWiring' } }, required: ['testo'], additionalProperties: false },
  },
  {
    name: 'applica',
    description: 'Applica il testo al progetto: sostituisce le pagine con lo stesso numero e aggiunge le nuove. Nell\'app è un passo di Annulla e lo schema va sulla prima pagina toccata. Con errori nel testo o nella verifica non applica nulla (salvo `forza` per i soli errori della verifica).',
    inputSchema: { type: 'object', properties: { testo: str, forza: { type: 'boolean', description: 'Applica anche se la verifica delle pagine trova errori (mai con errori nel testo)' } }, required: ['testo'], additionalProperties: false },
  },
  {
    name: 'verifica',
    description: 'Verifica del progetto (sigle doppie, punti non collegati, fili sopra i punti, morsetti, PLC…): problemi con livello, categoria, messaggio e pagina.',
    inputSchema: { type: 'object', properties: { pagine: pages, livello: { type: 'string', enum: ['error', 'warn', 'info'], description: 'Livello minimo: error solo gli errori, warn anche gli avvisi (predefinito info: tutto)' } }, additionalProperties: false },
  },
  {
    name: 'vai_pagina',
    description: 'Solo app: mostra all\'utente la pagina indicata.',
    inputSchema: { type: 'object', properties: { pagina: str }, required: ['pagina'], additionalProperties: false },
  },
  {
    name: 'schermata',
    description: 'Solo app: immagine PNG della finestra di OpenWiring, per controllare come appare lo schema. Con `pagina` prima la mostra.',
    inputSchema: { type: 'object', properties: { pagina: str, larghezza: { type: 'integer', description: 'Larghezza massima in pixel (predefinita 1600)' } }, additionalProperties: false },
  },
  {
    name: 'annulla',
    description: 'Annulla l\'ultima modifica (nell\'app: come Modifica ▸ Annulla, anche le modifiche dell\'utente).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'ripeti',
    description: 'Ripete la modifica annullata.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'salva',
    description: 'Salva il progetto. Nell\'app sul suo file (un progetto mai salvato va salvato la prima volta dall\'utente); senza app sul file aperto o su `percorso` (.ecad).',
    inputSchema: { type: 'object', properties: { percorso: { ...str, description: 'Solo senza app: file .ecad di destinazione' } }, additionalProperties: false },
  },
  {
    name: 'apri',
    description: 'Solo senza app: apre un progetto .ecad in memoria (se non esiste ne crea uno vuoto, scritto con `salva`). Nell\'app i progetti li apre l\'utente.',
    inputSchema: { type: 'object', properties: { percorso: str }, required: ['percorso'], additionalProperties: false },
  },
];

const text = (v: unknown): Content[] => [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v, null, 1) }];

async function callTool(s: Session, name: string, a: Json): Promise<Content[]> {
  const app = await s.app();
  const pagesArg = Array.isArray(a.pagine) ? a.pagine.map(String) : undefined;
  const onlyApp = () => { if (!app) throw new Error(`${name}: serve l'app di OpenWiring aperta con il controllo da agenti acceso (Assistenti IA ▸ Controllo da agenti esterni)`); return app; };

  switch (name) {
    case 'stato': {
      if (app) return text({ modalita: 'app', ...(await rpc(app, 'info') as Json) });
      return text({
        modalita: 'senza app', nota: s.opts.headless ? 'avviato con --headless' : s.dirty ? 'modifiche non salvate in memoria: si resta senza app finché non le salvi' : 'app chiusa o controllo da agenti spento: si lavora su un progetto in memoria (apri/salva)',
        ...projectSummary(s.project), file: s.file, dirty: s.dirty, undo: s.past.length, redo: s.future.length,
      });
    }
    case 'guida': return text(app ? (await rpc(app, 'guide') as { text: string }).text : guide(s.project, s.library()));
    case 'catalogo': return text(app ? (await rpc(app, 'catalog', { all: !!a.tutti }) as { text: string }).text : catalog(s.project, s.library(), !!a.tutti));
    case 'esporta': {
      const opts = { pages: pagesArg, catalog: !!a.catalogo, projectData: a.dati_progetto as boolean | undefined };
      return text(app ? (await rpc(app, 'export', opts) as { text: string }).text : exportText(s.project, s.library(), opts));
    }
    case 'controlla': return text(app ? await rpc(app, 'check', { text: String(a.testo ?? '') }) : checkText(s.project, String(a.testo ?? '')));
    case 'applica': {
      const t = String(a.testo ?? '');
      if (app) return text(await rpc(app, 'apply', { text: t, force: a.forza === true }));
      const trial = checkText(s.project, t);
      if (trial.errors.length || (!trial.ok && a.forza !== true)) return text({ ...trial, applied: false });
      let r = trial;
      s.edit(p => { r = applyText(p, t); });
      return text({ ...r, applied: true, undo: s.past.length });
    }
    case 'verifica': return text(app ? await rpc(app, 'verify', { pages: pagesArg, level: a.livello }) : verify(s.project, { pages: pagesArg, level: a.livello as 'error' | 'warn' | 'info' | undefined }));
    case 'vai_pagina': return text(await rpc(onlyApp(), 'goto', { page: String(a.pagina ?? '') }));
    case 'schermata': {
      const r = await rpc(onlyApp(), 'screenshot', { page: a.pagina, width: a.larghezza }) as { png: string; width: number; height: number };
      return [{ type: 'image', data: r.png, mimeType: 'image/png' }, { type: 'text', text: `${r.width}×${r.height} px` }];
    }
    case 'annulla':
    case 'ripeti': {
      if (app) return text(await rpc(app, name === 'annulla' ? 'undo' : 'redo'));
      const [from, to] = name === 'annulla' ? [s.past, s.future] : [s.future, s.past];
      const prev = from.pop();
      if (!prev) throw new Error(name === 'annulla' ? 'niente da annullare' : 'niente da ripetere');
      to.push(s.project); s.project = prev; s.dirty = true;
      return text({ undo: s.past.length, redo: s.future.length });
    }
    case 'salva': {
      if (app) {
        if (a.percorso) throw new Error('nell\'app si salva solo sul file del progetto aperto: per un altro file usa Salva con nome dall\'app');
        return text(await rpc(app, 'save'));
      }
      const target = a.percorso ? resolve(String(a.percorso)) : s.file;
      if (!target) throw new Error('indica `percorso` (.ecad): il progetto in memoria non ha ancora un file');
      if (!/\.ecad$/i.test(target)) throw new Error('il file deve avere estensione .ecad');
      writeFileSync(target, serializeProject(s.project));
      s.file = target; s.dirty = false;
      return text({ saved: true, file: target });
    }
    case 'apri': {
      if (app) throw new Error('l\'app è collegata: i progetti li apre l\'utente nell\'app (oppure riavvia il server con --headless)');
      if (s.dirty) throw new Error('il progetto in memoria ha modifiche non salvate: salvale prima con `salva`');
      s.open(String(a.percorso ?? ''));
      return text({ file: s.file, ...projectSummary(s.project) });
    }
    default: throw new Error(`strumento sconosciuto: ${name}`);
  }
}

// ── Protocollo ──────────────────────────────────────────────────────────────────────────────────

export function runMcp(opts: McpOptions, version: string): Promise<number> {
  // Messaggi della verifica nella lingua della guida e del formato testo (in Node navigator.language
  // è quella del sistema, spesso inglese); OPENWIRING_LANG sceglie un'altra lingua dell'interfaccia
  const lang = process.env.OPENWIRING_LANG ?? 'it';
  setUiLang((UI_LANGS.some(l => l.id === lang) ? lang : 'it') as UiLang);
  const s = new Session(opts);
  const send = (msg: Json) => process.stdout.write(JSON.stringify(msg) + '\n');
  const reply = (id: unknown, result: unknown) => send({ jsonrpc: '2.0', id, result });
  const fail = (id: unknown, code: number, message: string) => send({ jsonrpc: '2.0', id, error: { code, message } });

  async function onMessage(m: Json) {
    const { id, method } = m;
    const params = (m.params ?? {}) as Json;
    if (id === undefined) return; // notifiche (initialized, cancelled…)
    switch (method) {
      case 'initialize': {
        const asked = String(params.protocolVersion ?? '');
        return reply(id, {
          protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
          capabilities: { tools: {} },
          serverInfo: { name: 'openwiring', version },
          instructions: INSTRUCTIONS,
        });
      }
      case 'ping': return reply(id, {});
      case 'tools/list': return reply(id, { tools: TOOLS });
      case 'tools/call': {
        try { return reply(id, { content: await callTool(s, String(params.name), (params.arguments ?? {}) as Json) }); }
        catch (e) { return reply(id, { content: text(e instanceof Error ? e.message : String(e)), isError: true }); }
      }
      case 'resources/list': return reply(id, { resources: [] });
      case 'prompts/list': return reply(id, { prompts: [] });
      default: return fail(id, -32601, `metodo sconosciuto: ${String(method)}`);
    }
  }

  return new Promise(done => {
    let buf = '';
    let queue: Promise<void> = Promise.resolve();
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let m: Json;
        try { m = JSON.parse(line); } catch { fail(null, -32700, 'JSON non valido'); continue; }
        // In ordine: una modifica non si sovrappone a quella prima
        queue = queue.then(() => onMessage(m)).then(() => undefined, e => { fail(m.id ?? null, -32603, String(e)); });
      }
    });
    process.stdin.on('end', () => { void queue.then(() => done(0)); });
  });
}

const INSTRUCTIONS = `OpenWiring è un CAD elettrico open source per schemi multifilari, quadri, morsettiere, cavi e PLC. Questi strumenti lavorano sul progetto aperto nell'app (l'utente vede le modifiche dal vivo e le può annullare) quando il controllo da agenti è acceso, altrimenti su un progetto .ecad in memoria.

Ciclo di lavoro: \`stato\` → \`guida\` (formato testo delle pagine, regole e convenzioni; leggila prima di scrivere) → \`esporta\` le pagine da cambiare → scrivi le pagine complete → \`controlla\` finché non ci sono errori né avvisi che non sai spiegare → \`applica\` → \`verifica\` → \`schermata\` per guardare il risultato. Salva con \`salva\` solo se l'utente lo chiede.

Una pagina scritta sostituisce per intero quella con lo stesso numero: riscrivi tutti i suoi elementi con tutti gli attributi esportati. Le pagine generate dal programma (panoramiche PLC, morsettiere, liste, layout, copertina) non si scrivono. Rispondi all'utente in italiano.`;
