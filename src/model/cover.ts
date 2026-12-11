// Copertina del progetto: logo, nome e descrizione, righe dei dati scelte dall'utente (campi del
// progetto, del cartiglio, proprietà di progetto o righe libere), tabella delle revisioni e firme.
// Ogni parte si disegna da un punto d'appoggio (angolo in alto a sinistra): nella copertina di
// serie le parti stanno al loro posto fisso; con «Componi a blocchi» ogni parte è un blocco della
// pagina (BlockItem block 'cover') che si sposta, si toglie e si rimette a piacere, insieme ai
// blocchi tensioni e stato revisione fogli, testi e immagini.
import type { BlockItem, CoverPart, CoverRow, CoverStyle, Page, Project } from './types';
import { FRAME, PAGE_W } from './types';
import { translator } from './i18n';
import { tn } from '../i18n/ui';

export const COVER_DEFAULTS = {
  logo: { w: 80, h: 30, y: 24 }, titleSize: 9, titleY: 74, descSize: 4.5, labelSize: 3, valueSize: 3.6,
  rowsY: 104, rowGap: 8, revisions: 6, signatures: ['Redatto', 'Verificato', 'Approvato'],
};

/** Parti della copertina, nell'ordine in cui si disegnano, con il nome da mostrare */
export const COVER_PARTS: [CoverPart, string][] = [
  ['logo', tn('Logo')], ['title', tn('Nome e descrizione del progetto')], ['data', tn('Righe dei dati')], ['revisions', tn('Revisioni')], ['signatures', tn('Riquadri delle firme')],
];

/** Campi del progetto che possono stare in copertina, con il nome di serie */
export const COVER_INFO: [string, string][] = [
  ['customer', 'Cliente'], ['drawingNr', 'Disegno n.'], ['revision', 'Revisione'], ['date', 'Data'], ['author', 'Autore'],
  ['company', 'Ditta'], ['address', 'Indirizzo'], ['name', 'Nome progetto'], ['description', 'Descrizione'],
];
/** Righe di serie, finché l'utente non sceglie le sue */
const DEFAULT_ROWS = ['customer', 'drawingNr', 'revision', 'date', 'author'];

export const coverStyleOf = (p: Project): CoverStyle => p.settings?.cover ?? {};

export interface CoverLine { key: string; label: string; value: string; custom: boolean; free: boolean }

/**
 * Dati che possono andare in copertina. I campi del cartiglio hanno la chiave «tb:<nome>»: se si
 * cambia cartiglio, una riga scelta resta solo se il nuovo cartiglio ha un campo con lo stesso nome.
 */
function coverFields(p: Project): Map<string, { label: string; value: string }> {
  const info = p.info as unknown as Record<string, string>;
  const avail = new Map<string, { label: string; value: string }>();
  for (const [k, l] of COVER_INFO) avail.set(k, { label: l, value: k === 'address' ? p.titleBlock?.address ?? '' : info[k] ?? '' });
  for (const f of p.titleBlock?.fields ?? []) if (f.label && !avail.has(`tb:${f.label}`)) avail.set(`tb:${f.label}`, { label: f.label, value: f.value });
  for (const d of p.userProps ?? []) {
    if (d.assign === 'project' && !d.obsolete) avail.set(`up:${d.id}`, { label: d.name, value: p.userPropValues?.[d.id] ?? '' });
  }
  return avail;
}

/** Campo del cartiglio di una chiave «tb:<nome>» (o «tb:<n>», come la salvavano le versioni precedenti) */
export function coverTbField(p: Project, key: string) {
  const fields = p.titleBlock?.fields ?? [];
  const rest = key.slice(3);
  const i = fields.findIndex(f => f.label === rest);
  const k = i >= 0 ? i : /^\d+$/.test(rest) && Number(rest) < fields.length ? Number(rest) : -1;
  return k >= 0 ? { index: k, field: fields[k] } : undefined;
}

/**
 * Righe della copertina, nell'ordine scelto: solo quelle che l'utente ha messo (di serie i cinque
 * dati principali del progetto). Le righe nascoste delle versioni precedenti non ci sono più.
 */
export function coverLines(p: Project, s: CoverStyle = coverStyleOf(p)): CoverLine[] {
  const avail = coverFields(p);
  const rows: CoverRow[] = s.rows ?? DEFAULT_ROWS.map(key => ({ key }));
  const out: CoverLine[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    if (r.hidden || seen.has(r.key)) continue;
    const free = r.key.startsWith('free:');
    const tb = r.key.startsWith('tb:') ? coverTbField(p, r.key)?.field : undefined;
    const a = tb ? { label: tb.label, value: tb.value } : r.key.startsWith('tb:') ? undefined : avail.get(r.key);
    if (!a && !free) continue;
    seen.add(r.key);
    out.push({ key: r.key, label: r.label ?? a?.label ?? '', value: free ? r.value ?? '' : a!.value, custom: r.label !== undefined, free });
  }
  return out;
}

/** Dati che si possono aggiungere come riga (quelli non già in copertina) */
export function coverAvailable(p: Project, s: CoverStyle = coverStyleOf(p)): CoverLine[] {
  const have = coverLines(p, s);
  const keys = new Set(have.map(l => l.key));
  const tbUsed = new Set(have.filter(l => l.key.startsWith('tb:')).map(l => coverTbField(p, l.key)?.field.label));
  return [...coverFields(p)].filter(([k]) => !keys.has(k) && !(k.startsWith('tb:') && tbUsed.has(k.slice(3))))
    .map(([key, a]) => ({ key, label: a.label, value: a.value, custom: false, free: false }));
}

/** Righe da salvare nello stile dopo una modifica (tutte, nell'ordine attuale) */
export const coverRowsOf = (lines: CoverLine[]): CoverRow[] =>
  lines.map(l => ({ key: l.key, ...(l.custom || l.free ? { label: l.label } : {}), ...(l.free ? { value: l.value } : {}) }));

/** Disegno di una parte della copertina (mm, coordinate della pagina) */
export interface CoverDrawing {
  rects: { x: number; y: number; w: number; h: number }[];
  texts: { x: number; y: number; s: string; size: number; anchor?: 'start' | 'middle'; bold?: boolean; muted?: boolean }[];
  image?: { x: number; y: number; w: number; h: number; href: string };
  box: { x0: number; y0: number; x1: number; y1: number };
}

const textW = (s: string, size: number) => s.length * size * 0.55;

/** Copertina composta a blocchi (ogni parte si sposta) invece delle parti al posto fisso */
export const coverUsesBlocks = (p: Project) => !!coverStyleOf(p).blocks;

/** La parte compare nella copertina di serie */
export function coverPartShown(p: Project, part: CoverPart): boolean {
  const s = coverStyleOf(p), D = COVER_DEFAULTS;
  if (part === 'logo') return !!p.titleBlock?.logo && !s.logo?.hidden;
  if (part === 'revisions') return (s.revisions ?? D.revisions) > 0;
  if (part === 'signatures') return (s.signatures ?? D.signatures).length > 0;
  return true;
}

/** Punto d'appoggio di serie di una parte (dove sta nella copertina di serie) */
export function coverPartHome(p: Project, part: CoverPart): { x: number; y: number } {
  const s = coverStyleOf(p), D = COVER_DEFAULTS, cx = PAGE_W / 2;
  if (part === 'logo') { const l = { ...D.logo, ...s.logo }; return { x: cx - l.w / 2, y: l.y }; }
  if (part === 'title') {
    const w = coverPartDrawing(p, part, { x: 0, y: 0 }).box.x1;
    return { x: cx - w / 2, y: (s.titleY ?? D.titleY) - (s.titleSize ?? D.titleSize) };
  }
  if (part === 'data') return { x: cx - 70, y: (s.rowsY ?? D.rowsY) - (s.valueSize ?? D.valueSize) };
  if (part === 'revisions') return { x: FRAME.left + 10, y: 187 };
  const n = (s.signatures ?? D.signatures).length;
  return { x: FRAME.right - n * 50, y: 190 };
}

/** Disegno di una parte con l'angolo in alto a sinistra in «at» */
export function coverPartDrawing(p: Project, part: CoverPart, at: { x: number; y: number }): CoverDrawing {
  const s = coverStyleOf(p), D = COVER_DEFAULTS;
  const { t } = translator(p);
  const out: CoverDrawing = { rects: [], texts: [], box: { x0: at.x, y0: at.y, x1: at.x, y1: at.y } };
  const grow = (w: number, h: number) => { out.box.x1 = Math.max(out.box.x1, at.x + w); out.box.y1 = Math.max(out.box.y1, at.y + h); };
  if (part === 'logo') {
    const l = { ...D.logo, ...s.logo };
    if (p.titleBlock?.logo) out.image = { x: at.x, y: at.y, w: l.w, h: l.h, href: p.titleBlock.logo };
    else {
      out.rects.push({ x: at.x, y: at.y, w: l.w, h: l.h });
      out.texts.push({ x: at.x + l.w / 2, y: at.y + l.h / 2 + 1, s: t('Logo (dal cartiglio)'), size: 3, anchor: 'middle', muted: true });
    }
    grow(l.w, l.h);
  } else if (part === 'title') {
    const ts = s.titleSize ?? D.titleSize, ds = s.descSize ?? D.descSize;
    const name = t(p.info.name), desc = p.info.description ? t(p.info.description) : '';
    const w = Math.max(40, textW(name, ts), desc ? textW(desc, ds) : 0);
    out.texts.push({ x: at.x + w / 2, y: at.y + ts, s: name, size: ts, anchor: 'middle', bold: true });
    if (desc) out.texts.push({ x: at.x + w / 2, y: at.y + ts + 10, s: desc, size: ds, anchor: 'middle' });
    grow(w, ts + (desc ? 10 + ds * 0.3 : 2));
  } else if (part === 'data') {
    const ls = s.labelSize ?? D.labelSize, vs = s.valueSize ?? D.valueSize, gap = s.rowGap ?? D.rowGap;
    const lines = coverLines(p, s);
    let w = 60;
    lines.forEach((l, k) => {
      const y = at.y + vs + k * gap, v = (l.free ? l.value : t(l.value)) || '—';
      out.texts.push({ x: at.x, y, s: t(l.label), size: ls, muted: true });
      out.texts.push({ x: at.x + 50, y, s: v, size: vs });
      w = Math.max(w, 50 + textW(v, vs), textW(t(l.label), ls));
    });
    if (!lines.length) out.texts.push({ x: at.x, y: at.y + vs, s: t('Nessuna riga dei dati'), size: ls, muted: true });
    grow(w, vs + Math.max(0, lines.length - 1) * gap + 1.5);
  } else if (part === 'revisions') {
    const revs = (p.revisions ?? []).slice(-Math.max(1, s.revisions ?? D.revisions));
    out.texts.push({ x: at.x, y: at.y + 3, s: t('Revisioni'), size: 3, bold: true });
    revs.forEach((r, k) => {
      const y = at.y + 10 + k * 5;
      out.texts.push({ x: at.x, y, s: r.index, size: 2.6 }, { x: at.x + 12, y, s: r.date, size: 2.6 }, { x: at.x + 38, y, s: r.author ?? '', size: 2.6 },
        { x: at.x + 60, y, s: r.description.slice(0, 70), size: 2.6 });
    });
    if (!revs.length) out.texts.push({ x: at.x, y: at.y + 10, s: t('Nessuna revisione congelata'), size: 2.6, muted: true });
    grow(160, 11 + Math.max(0, revs.length - 1) * 5);
  } else {
    const signs = s.signatures ?? D.signatures;
    signs.forEach((l, k) => {
      const x = at.x + k * 50;
      out.rects.push({ x, y: at.y, w: 46, h: 26 });
      out.texts.push({ x: x + 2, y: at.y + 5, s: t(l), size: 2.6, muted: true });
      const who = p.coverSigners?.[k];
      if (who?.name) out.texts.push({ x: x + 2, y: at.y + 10, s: who.name, size: 3 });
      if (who?.date) out.texts.push({ x: x + 2, y: at.y + 24, s: who.date, size: 2.6 });
    });
    if (!signs.length) out.texts.push({ x: at.x, y: at.y + 3, s: t('Nessun riquadro delle firme'), size: 2.6, muted: true });
    grow(Math.max(40, signs.length * 50 - 4), signs.length ? 26 : 4);
  }
  return out;
}

/** Parti della copertina di serie, ognuna al suo posto (quando la copertina non è a blocchi) */
export function coverFixedDrawings(p: Project): CoverDrawing[] {
  return COVER_PARTS.map(([part]) => part).filter(part => coverPartShown(p, part)).map(part => coverPartDrawing(p, part, coverPartHome(p, part)));
}

/** Blocchi delle parti della copertina di serie, ognuno dove stava (per «Componi a blocchi») */
export function coverBlocksFromFixed(p: Project, newId: () => string): BlockItem[] {
  return COVER_PARTS.map(([part]) => part).filter(part => coverPartShown(p, part))
    .map(part => ({ kind: 'block' as const, id: newId(), ...coverPartHome(p, part), block: 'cover' as const, part }));
}

/** Parti già presenti come blocco sulla pagina */
export const coverPartsOn = (pg: Page | undefined) =>
  new Set((pg?.elements ?? []).flatMap(e => (e.kind === 'block' && e.block === 'cover' && e.part ? [e.part] : [])));
