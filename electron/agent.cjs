// Ponte di controllo per gli agenti IA: un server HTTP solo su 127.0.0.1, spento finché l'utente non
// lo accende (Assistenti IA ▸ Controllo da agenti esterni). Il server MCP della riga di comando
// (`openwiring mcp`) legge porta e chiave da agent-bridge.json nella cartella dei dati dell'app e
// manda le richieste qui; si eseguono nell'interfaccia (src/ui/agentBridge.ts) sul progetto aperto.
//
// Sicurezza: ascolta solo sull'interfaccia locale; ogni richiesta porta la chiave casuale scritta nel
// file (leggibile solo dall'utente); si rifiutano le richieste dei browser (Origin) e con un Host
// diverso da 127.0.0.1/localhost (DNS rebinding). Il file sparisce quando il ponte si spegne.
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const PORT = 27880;
const MAX_BODY = 32 * 1024 * 1024;
const TIMEOUT_MS = 180_000;

function register(ipcMain, app, getWindow) {
  const settingsFile = () => path.join(app.getPath('userData'), 'agent-control.json');
  const bridgeFile = () => path.join(app.getPath('userData'), 'agent-bridge.json');
  let server = null, port = null, token = null, lastError;
  let nextId = 1;
  const pending = new Map();

  const readSettings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } };
  const state = () => ({ enabled: !!readSettings().enabled, listening: !!server, port, file: bridgeFile(), ...(lastError ? { error: lastError } : {}) });

  ipcMain.on('agent-reply', (ev, id, reply) => {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    clearTimeout(p.timer);
    p.resolve(reply);
  });

  /** Passa la richiesta all'interfaccia della finestra principale e aspetta la risposta */
  function toRenderer(method, params) {
    const win = getWindow();
    if (!win || win.isDestroyed()) return Promise.resolve({ ok: false, error: 'nessuna finestra di OpenWiring aperta' });
    const id = nextId++;
    return new Promise(resolve => {
      const timer = setTimeout(() => { pending.delete(id); resolve({ ok: false, error: `nessuna risposta dall'interfaccia entro ${TIMEOUT_MS / 1000} s (un dialogo aperto aspetta l'utente?)` }); }, TIMEOUT_MS);
      pending.set(id, { resolve, timer });
      win.webContents.send('agent-request', id, method, params);
    });
  }

  async function screenshot(params) {
    const win = getWindow();
    if (!win || win.isDestroyed()) return { ok: false, error: 'nessuna finestra di OpenWiring aperta' };
    if (params?.page) {
      const r = await toRenderer('goto', { page: params.page });
      if (!r.ok) return r;
      await new Promise(res => setTimeout(res, 400)); // lascia ridisegnare lo schema
    }
    const img = await win.webContents.capturePage();
    const size = img.getSize();
    const maxW = Number(params?.width) || 1600;
    const out = size.width > maxW ? img.resize({ width: maxW, quality: 'good' }) : img;
    return { ok: true, result: { png: out.toPNG().toString('base64'), width: out.getSize().width, height: out.getSize().height } };
  }

  async function handle(method, params) {
    switch (method) {
      case 'ping': return { ok: true, result: { app: 'OpenWiring', version: app.getVersion(), pid: process.pid } };
      case 'screenshot': return screenshot(params);
      default: return toRenderer(method, params ?? {});
    }
  }

  function onRequest(req, res) {
    const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
    const host = String(req.headers.host ?? '').replace(/:\d+$/, '');
    if (req.headers.origin || !['127.0.0.1', 'localhost'].includes(host)) return send(403, { ok: false, error: 'richiesta rifiutata' });
    const auth = String(req.headers.authorization ?? '');
    const given = Buffer.from(auth.replace(/^Bearer /, ''));
    const want = Buffer.from(token ?? '');
    if (!token || given.length !== want.length || !crypto.timingSafeEqual(given, want)) return send(401, { ok: false, error: 'chiave mancante o sbagliata' });
    if (req.method !== 'POST' || req.url !== '/rpc') return send(404, { ok: false, error: 'usa POST /rpc' });
    let size = 0;
    const chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) req.destroy(); else chunks.push(c); });
    req.on('end', async () => {
      let msg;
      try { msg = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(400, { ok: false, error: 'JSON non valido' }); }
      try { send(200, await handle(String(msg.method ?? ''), msg.params)); }
      catch (e) { send(200, { ok: false, error: e instanceof Error ? e.message : String(e) }); }
    });
  }

  function writeBridge() {
    const f = bridgeFile();
    fs.writeFileSync(f, JSON.stringify({ port, token, pid: process.pid, version: app.getVersion() }), { mode: 0o600 });
    try { fs.chmodSync(f, 0o600); } catch { /* Windows */ }
  }
  const removeBridge = () => { try { fs.unlinkSync(bridgeFile()); } catch { /* già tolto */ } };

  function listen(p) {
    return new Promise((resolve, reject) => {
      const s = http.createServer(onRequest);
      s.once('error', reject);
      s.listen(p, '127.0.0.1', () => { s.removeListener('error', reject); resolve(s); });
    });
  }

  async function start() {
    if (server) return;
    lastError = undefined;
    token = crypto.randomBytes(32).toString('hex');
    try { server = await listen(PORT); }
    catch { // porta occupata (un'altra istanza?): una porta libera qualsiasi, il file dice quale
      try { server = await listen(0); } catch (e) { lastError = String(e?.message ?? e); token = null; return; }
    }
    port = server.address().port;
    writeBridge();
  }
  function stop() {
    removeBridge();
    if (server) server.close();
    server = null; port = null; token = null;
    for (const [id, p] of pending) { clearTimeout(p.timer); p.resolve({ ok: false, error: 'ponte spento' }); pending.delete(id); }
  }

  ipcMain.handle('agent-get', () => state());
  ipcMain.handle('agent-set', async (ev, on) => {
    fs.writeFileSync(settingsFile(), JSON.stringify({ ...readSettings(), enabled: !!on }));
    if (on) await start(); else stop();
    return state();
  });

  app.on('will-quit', stop);
  if (readSettings().enabled) void start();
}

module.exports = { register };
