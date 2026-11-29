// Operazioni degli agenti IA su un progetto (server MCP): le stesse sull'app aperta (ponte di controllo)
// e su un file .ecad (riga di comando, senza app). Funzioni pure: il progetto si passa e si restituisce.
import type { Project, SymbolDef } from './types';
import { pagesToText, importPagesText, symbolCatalog, type TextImportResult } from './textFormat';
import { checkProject, type Issue } from './checks';
import { agentGuide } from './agentGuide';
import { isGenerated } from './pageOrder';

/** Problema della verifica in forma compatta, con il nome della pagina invece dell'id */
export interface AgentIssue { level: Issue['level']; kind: string; msg: string; page?: string; loc?: string }

export interface AgentPage { name: string; title: string; type: string; elements: number; generated: boolean }

export interface ProjectSummary {
  name: string;
  pages: AgentPage[];
  devices: number;
  wires: number;
}

export interface CheckResult extends TextImportResult {
  /** Problemi della verifica sulle pagine toccate (e gli errori di progetto) */
  issues: AgentIssue[];
  ok: boolean;
}

const compact = (p: Project, list: Issue[]): AgentIssue[] => {
  const names = new Map(p.pages.map(x => [x.id, x.name]));
  return list.map(i => ({ level: i.level, kind: i.kind, msg: i.msg, ...(i.pageId ? { page: names.get(i.pageId) } : {}), ...(i.loc ? { loc: i.loc } : {}) }));
};

/** Il testo incollato da una chat può arrivare dentro un blocco di codice ``` */
export const stripFence = (text: string) => { const m = /```[a-z]*\n([\s\S]*?)```/.exec(text); return m ? m[1] : text; };

export function projectSummary(p: Project): ProjectSummary {
  let devices = 0, wires = 0;
  for (const pg of p.pages) for (const e of pg.elements) {
    if (e.kind === 'wire') wires++;
    else if (e.kind === 'symbol') devices++;
  }
  return {
    name: p.info.name,
    pages: p.pages.map(pg => ({ name: pg.name, title: pg.title, type: pg.type, elements: pg.elements.length, generated: isGenerated(pg) })),
    devices, wires,
  };
}

/** Nomi delle pagine → id; i nomi sconosciuti sono un errore */
export function pageIdsOf(p: Project, names?: string[]): string[] | undefined {
  if (!names?.length) return undefined;
  const missing = names.filter(n => !p.pages.some(x => x.name === n));
  if (missing.length) throw new Error(`pagine inesistenti: ${missing.join(', ')} (pagine del progetto: ${p.pages.map(x => x.name).join(', ')})`);
  return p.pages.filter(x => names.includes(x.name)).map(x => x.id);
}

export function exportText(p: Project, lib: SymbolDef[], opts: { pages?: string[]; catalog?: boolean; projectData?: boolean } = {}): string {
  return pagesToText(p, { pageIds: pageIdsOf(p, opts.pages), catalog: !!opts.catalog, librarySymbols: lib, projectData: opts.projectData });
}

/**
 * Applica il testo a `p` (modificandolo) e verifica le pagine toccate. Con errori nel testo il
 * progetto resta com'era. Per un controllo senza modifiche passa una copia.
 */
export function applyText(p: Project, text: string): CheckResult {
  const trial = importPagesText(structuredClone(p), stripFence(text));
  if (trial.errors.length) return { ...trial, issues: [], ok: false };
  const r = importPagesText(p, stripFence(text));
  return { ...r, ...withIssues(p, [...r.replaced, ...r.added]) };
}

/** Controlla il testo su una copia del progetto, senza modificarlo */
export const checkText = (p: Project, text: string): CheckResult => applyText(structuredClone(p), text);

function withIssues(p: Project, touchedNames: string[]): { issues: AgentIssue[]; ok: boolean } {
  const ids = new Set(p.pages.filter(x => touchedNames.includes(x.name)).map(x => x.id));
  const list = checkProject(p).filter(i => (i.pageId && ids.has(i.pageId)) || (!i.pageId && i.level === 'error'));
  return { issues: compact(p, list), ok: !list.some(i => i.level === 'error') };
}

/** Verifica di tutto il progetto (o di alcune pagine); `level` scarta i livelli più bassi */
export function verify(p: Project, opts: { pages?: string[]; level?: Issue['level'] } = {}): { issues: AgentIssue[]; counts: Record<Issue['level'], number> } {
  const ids = pageIdsOf(p, opts.pages);
  const rank = { error: 0, warn: 1, info: 2 } as const;
  const max = rank[opts.level ?? 'info'];
  const list = checkProject(p).filter(i => rank[i.level] <= max && (!ids || (i.pageId && ids.includes(i.pageId))));
  const counts = { error: 0, warn: 0, info: 0 };
  for (const i of list) counts[i.level]++;
  return { issues: compact(p, list), counts };
}

export const catalog = (p: Project, lib: SymbolDef[], all = false) => symbolCatalog(p, lib, all);
export const guide = (p: Project | undefined, lib: SymbolDef[]) => agentGuide(p, lib);
