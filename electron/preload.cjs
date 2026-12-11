// Ponte sicuro tra l'interfaccia e il sistema: dialoghi dei file e assistenti IA.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('elettro', {
  openFile: (filters, multi) => ipcRenderer.invoke('open-file', filters, multi),
  readProject: file => ipcRenderer.invoke('read-project', file),
  scanProjects: dir => ipcRenderer.invoke('scan-projects', dir),
  // Import dei simboli di una cartella con le sottocartelle
  symbolsFolder: () => ipcRenderer.invoke('symbols-folder'),
  // Export DWG con ODA File Converter
  dwgFind: () => ipcRenderer.invoke('dwg-find'),
  dwgExport: (conv, files, name, single) => ipcRenderer.invoke('dwg-export', conv, files, name, single),
  saveFile: (defaultName, data, filters, path, backupKeep) => ipcRenderer.invoke('save-file', defaultName, data, filters, path, backupKeep),
  saveFolder: (folderName, files) => ipcRenderer.invoke('save-folder', folderName, files),
  choosePaths: filters => ipcRenderer.invoke('choose-paths', filters),
  openPath: target => ipcRenderer.invoke('open-path', target),
  readDoc: file => ipcRenderer.invoke('read-doc', file),
  // Cartella delle schede tecniche degli articoli (percorsi relativi)
  partDocsDir: () => ipcRenderer.invoke('partdocs-dir'),
  partDocsOpen: () => ipcRenderer.invoke('partdocs-open'),
  partDocsChoose: () => ipcRenderer.invoke('partdocs-choose'),
  partDocsCopy: (files, subs) => ipcRenderer.invoke('partdocs-copy', files, subs),
  // Cartelle dei dialoghi: predefinite (impostazioni) e ultime usate
  foldersGet: () => ipcRenderer.invoke('folders-get'),
  foldersSet: (kind, dir) => ipcRenderer.invoke('folders-set', kind, dir),
  foldersChoose: kind => ipcRenderer.invoke('folders-choose', kind),
  // Macro EPLAN richiamata da un file di dati articolo aperto con il dialogo
  readMacro: (from, ref) => ipcRenderer.invoke('read-macro', from, ref),
  // Cartella della libreria dei simboli (un file .ecsym per simbolo)
  symlibRead: () => ipcRenderer.invoke('symlib-read'),
  symlibWrite: (files, removes) => ipcRenderer.invoke('symlib-write', files, removes),
  symlibOpen: () => ipcRenderer.invoke('symlib-open'),
  symlibChoose: () => ipcRenderer.invoke('symlib-choose'),
  // Chiusura della finestra: l'interfaccia chiede dei progetti non salvati e poi conferma o annulla
  onCloseRequest: cb => { const h = () => cb(); ipcRenderer.on('close-request', h); return () => ipcRenderer.removeListener('close-request', h); },
  confirmClose: () => ipcRenderer.send('close-confirmed'),
  cancelClose: () => ipcRenderer.send('close-cancelled'),
  // Cartella dei cartigli personali (un file .ectb per cartiglio)
  tblibRead: () => ipcRenderer.invoke('tblib-read'),
  tblibWrite: (files, removes) => ipcRenderer.invoke('tblib-write', files, removes),
  tblibOpen: () => ipcRenderer.invoke('tblib-open'),
  tblibChoose: () => ipcRenderer.invoke('tblib-choose'),
  onTblibChanged: cb => { const h = () => cb(); ipcRenderer.on('tblib-changed', h); return () => ipcRenderer.removeListener('tblib-changed', h); },
  onSymlibChanged: cb => { const h = () => cb(); ipcRenderer.on('symlib-changed', h); return () => ipcRenderer.removeListener('symlib-changed', h); },
  // EDZ grandi: estratti su disco da un processo a parte, letti a gruppi
  edzOpen: (archive, opts) => ipcRenderer.invoke('edz-open', archive, opts),
  edzRead: (id, paths) => ipcRenderer.invoke('edz-read', id, paths),
  edzClose: id => ipcRenderer.invoke('edz-close', id),
  // Libreria articoli nel database SQLite (Documenti/OpenWiring/Articoli/articoli.sqlite)
  partsList: () => ipcRenderer.invoke('parts-list'),
  partsPut: parts => ipcRenderer.invoke('parts-put', parts),
  partsRemove: partNrs => ipcRenderer.invoke('parts-remove', partNrs),
  partsGet: (partNrs, pictures) => ipcRenderer.invoke('parts-get', partNrs, pictures),
  partsSearch: (q, limit) => ipcRenderer.invoke('parts-search', q, limit),
  partsOpen: () => ipcRenderer.invoke('parts-open'),
  partsExport: (partNrs, name) => ipcRenderer.invoke('parts-export', partNrs, name),
  partsImport: () => ipcRenderer.invoke('parts-import'),
  // Assistenti IA: richieste HTTP alle API (senza limiti CORS), CLI degli account, chiavi cifrate
  aiHttp: req => ipcRenderer.invoke('ai-http', req),
  aiCli: req => ipcRenderer.invoke('ai-cli', req),
  aiCliCheck: provider => ipcRenderer.invoke('ai-cli-check', provider),
  aiCancel: id => ipcRenderer.invoke('ai-cancel', id),
  communityHttp: req => ipcRenderer.invoke('community-http', req),
  encrypt: text => ipcRenderer.invoke('secret-encrypt', text),
  decrypt: data => ipcRenderer.invoke('secret-decrypt', data),
  // Ponte di controllo per gli agenti IA (server MCP): disattivato finché l'utente non lo accende
  onAgentRequest: cb => { const h = (e, id, method, params) => cb(id, method, params); ipcRenderer.on('agent-request', h); return () => ipcRenderer.removeListener('agent-request', h); },
  agentReply: (id, reply) => ipcRenderer.send('agent-reply', id, reply),
  agentGet: () => ipcRenderer.invoke('agent-get'),
  agentSet: on => ipcRenderer.invoke('agent-set', on),
  // Colori dei pulsanti di sistema nella barra del titolo integrata (Windows)
  titleBar: colors => ipcRenderer.send('title-bar', colors),
});
