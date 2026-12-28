// Schede tecniche e documenti degli articoli (punto 87 b): documenti scelti dall'utente (file PDF sul
// disco o indirizzi web) e quelli che arrivano con i dati EPLAN (indirizzi negli attributi). Il loro
// elenco è una lista del progetto; i PDF sul disco si possono allegare in fondo al PDF dello schema.
import type { DocKind, Part, PartDoc, Project } from './types';
import { bomReport, type Table } from './reports';
import { partsIndex } from './devices';
import { isDocLink } from '../io/commercialCsv';

export const DOCS_TITLE = 'Elenco documenti allegati';

export * from './partDocKind';
import { isWebDoc, isAbsPath, fileName, docKind, docKindInfo, DOC_KINDS } from './partDocKind';

/** Documenti dei dati EPLAN dell'articolo (indirizzo sulla prima riga dell'attributo) */
export function edzDocs(part: Part): PartDoc[] {
  const links = [...new Set(Object.entries(part.attrs ?? {}).filter(([k, v]) => (isDocLink(k) || /^P_ARTICLE_EXTERNAL_DOCUMENT/i.test(k)) && v)
    .map(([, v]) => v.split(/\r?\n/)[0].trim()).filter(Boolean))];
  return links.map(path => ({ name: isWebDoc(path) ? 'Documento del costruttore' : fileName(path), path }));
}

/** Tutti i documenti dell'articolo: prima quelli scelti, poi quelli dei dati EPLAN non già presenti */
export function partDocuments(part: Part): PartDoc[] {
  const own = part.docs ?? [];
  return [...own, ...edzDocs(part).filter(d => !own.some(o => o.path === d.path))];
}

export interface UsedDoc { partNr: string; descr: string; tags: string; doc: PartDoc; kind: DocKind }

const kindRank = (k: DocKind) => DOC_KINDS.findIndex(d => d.kind === k);

/**
 * Documenti degli articoli usati nel progetto: per tipo (schede tecniche, dichiarazioni CE, UL, altre,
 * manuali, altri) e dentro ogni tipo nell'ordine della distinta; kinds limita ai tipi scelti
 */
export function usedDocuments(project: Project, library: Part[] = [], kinds?: DocKind[]): UsedDoc[] {
  const parts = partsIndex(project, library);
  const out: UsedDoc[] = [];
  for (const r of bomReport(project, library).rows) {
    const part = parts.get(r[2]);
    if (!part) continue;
    for (const doc of partDocuments(part)) {
      const kind = docKind(doc);
      if (!kinds || kinds.includes(kind)) out.push({ partNr: part.partNr, descr: part.descr1 ?? r[4] ?? '', tags: r[7] ?? '', doc, kind });
    }
  }
  return out.map((u, i) => [u, i] as const).sort((a, b) => kindRank(a[0].kind) - kindRank(b[0].kind) || a[1] - b[1]).map(([u]) => u);
}

/** Lista «Elenco documenti allegati»: tipo, articolo, descrizione, documento, file o indirizzo, sigle */
export function documentsReport(project: Project, library: Part[] = []): Table {
  const rows = usedDocuments(project, library).map(u => [docKindInfo(u.kind).label, u.partNr, u.descr, u.doc.name, isWebDoc(u.doc.path) ? u.doc.path : fileName(u.doc.path), u.tags]);
  return { title: DOCS_TITLE, columns: ['Tipo', 'Articolo', 'Descrizione', 'Documento', 'File o indirizzo', 'Sigle'], rows };
}
