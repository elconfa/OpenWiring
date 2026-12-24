// Disegno del connettore come nei progetti professionali (tre parti affiancate):
//  1. elenco dei pin con il segnale (numero filo o potenziale) e il simbolo maschio/femmina;
//  2. tabella Pin / Num / Costruttore / Tipo con l'inserto in alto e custodia e coperchio in fondo;
//  3. faccia dei connettori industriali rettangolari (ILME CK, CNE, CSE, CQE, CDD): custodia con le
//     viti e i ganci, inserto con i pin su due colonne (speculari tra maschio e femmina) e il PE.
// Coordinate in mm dall'angolo in alto a sinistra del blocco; serve per la pagina «Connettore» e
// per il blocco da mettere in una pagina qualsiasi.
import type { Project, Part } from './types';
import type { Net } from './netlist';
import type { ConnectorSheet } from './drawings';
import { connectorData, connectorRows, connectorTypeOf, connectorPart } from './connectors';
import { panelOfElement } from './network';
import { tn } from '../i18n/ui';

export interface ConnectorBlockDrawing {
  rects: { x: number; y: number; w: number; h: number; rx?: number; fill?: boolean }[];
  lines: { x1: number; y1: number; x2: number; y2: number; w?: number }[];
  circles: { cx: number; cy: number; r: number; fill?: boolean }[];
  /** Archi «(» dei pin femmina: centro a destra dell'apertura */
  arcs: { cx: number; cy: number; r: number }[];
  /** tr: testo fisso da tradurre nella lingua del progetto */
  texts: { x: number; y: number; s: string; size: number; anchor?: 'start' | 'middle' | 'end'; bold?: boolean; tr?: boolean }[];
  /** Graffe e altri tratti curvi (percorsi SVG), se ci sono */
  paths?: { d: string; w?: number }[];
  w: number;
  h: number;
}

const ROW = 4.4, TXT = 2;
const COLS = [18, 26, 24, 30];

export function connectorBlockDrawing(project: Project, sheet: ConnectorSheet, library: Part[] = [], nets?: Net[]): ConnectorBlockDrawing {
  const conn = sheet.conn;
  const t = connectorTypeOf(project, conn, library);
  const d = connectorData(project, conn);
  const first = connectorRows(project, conn, nets)[0]?.els[0];
  const panel = first ? panelOfElement(project, first) : undefined;
  const loc = panel?.code ? `+${panel.code}` : '';
  const female = d.gender === 'F';
  const out: ConnectorBlockDrawing = { rects: [], lines: [], circles: [], arcs: [], texts: [], w: 0, h: 0 };
  const txt = (x: number, y: number, s: string, size = TXT, anchor: 'start' | 'middle' | 'end' = 'start', bold = false) => { if (s) out.texts.push({ x, y, s, size, anchor, bold }); };
  // Segnale di ogni pin: numero filo (o potenziale) del lato verso il quadro, altrimenti dell'altro
  const signal = new Map(sheet.rows.map(r => [r.no, r.wires.split(', ')[0] ?? '']));
  const names = sheet.names.length ? sheet.names : sheet.rows.map(r => r.no);

  // 1. Elenco dei pin
  const listW = 40, lx = 22;
  txt(lx, 4, [loc, `-${conn}`].filter(Boolean).join(' '), 2.6, 'middle');
  txt(lx, 8.2, d.description ?? '', TXT, 'middle');
  out.circles.push({ cx: lx, cy: 11.8, r: 0.9 });
  names.forEach((n, i) => {
    const y = 16.5 + i * ROW;
    txt(lx - 4.5, y + 0.7, signal.get(n) ?? '', TXT, 'end');
    out.lines.push({ x1: lx - 3.5, y1: y, x2: lx + 1, y2: y });
    if (female) out.arcs.push({ cx: lx + 2.4, cy: y, r: 1.2 });
    else out.rects.push({ x: lx + 1, y: y - 0.6, w: 1.8, h: 1.2, fill: true });
    txt(lx + 4.2, y - 0.8, n, TXT);
  });
  const listH = 16.5 + names.length * ROW;

  // 2. Tabella
  const tx0 = listW + 8, tw = COLS.reduce((a, b) => a + b, 0);
  const head = [loc, `-${conn}`, d.description ?? ''].filter(Boolean);
  const insert = t
    ? { maker: t.maker, type: d.gender === 'MF' ? `${t.male} / ${t.female}` : female ? t.female : t.male }
    : (() => { const p = connectorPart(project, conn, library); return p ? { maker: p.manufacturer ?? '', type: p.typeNr ?? p.partNr } : undefined; })();
  const housing = d.housing ?? (t?.housing ? (t.shape ? t.housing : `custodia ${t.housing}`) : '');
  const body: string[][] = [
    ['', '', insert?.maker ?? '', insert?.type ?? ''],
    ...names.map(n => [n, signal.get(n) ?? '', '', '']),
    ...(housing ? [['', '', t?.maker ?? '', housing]] : []),
    ...(d.cover ? [['', '', t?.maker ?? '', d.cover]] : []),
  ];
  let y = 0;
  const headH = head.length * 4.6 + 1;
  out.rects.push({ x: tx0, y, w: tw, h: headH });
  head.forEach((s, i) => txt(tx0 + 1.2, y + 4 + i * 4.6, s, i < 2 ? 2.6 : 2.4));
  y += headH;
  const hdr = [tn('Pin'), tn('Num'), tn('Costruttore'), tn('Tipo')];
  const rowsAll = [hdr, ...body];
  rowsAll.forEach((r, i) => {
    const ry = y + i * ROW;
    let x = tx0;
    r.forEach((s, j) => {
      out.rects.push({ x, y: ry, w: COLS[j], h: ROW });
      // Testo troppo lungo per la cella: tagliato
      const max = Math.floor((COLS[j] - 1.6) / ((i ? TXT : 2.4) * 0.55));
      txt(x + 0.9, ry + ROW / 2 + 0.75, s.length > max ? `${s.slice(0, max - 1)}…` : s, i ? TXT : 2.4);
      x += COLS[j];
    });
  });
  const tableH = y + rowsAll.length * ROW;

  // 3. Faccia dei connettori industriali rettangolari
  let faceW = 0, faceH = 0;
  if (t && !t.shape) {
    const fx = tx0 + tw + 14;
    const poles = t.poles, perCol = Math.ceil(poles / 2);
    const pitch = poles > 24 ? 3.6 : 5;
    const insH = perCol * pitch + 6, insW = poles > 24 ? 14 : 15;
    const W = insW + 12, H = insH + 22, cx = fx + W / 2, top = 8;
    txt(cx, top - 2, d.gender === 'MF' ? 'M / F' : female ? 'F' : 'M', 2.6, 'middle');
    if (panel?.name) txt(cx, top - 6.5, panel.name.toUpperCase(), 2.2, 'middle');
    out.rects.push({ x: fx, y: top, w: W, h: H, rx: 1.2 });
    // Viti agli angoli e ganci in alto e in basso
    for (const [sx, sy] of [[fx + 3, top + 3], [fx + W - 3, top + 3], [fx + 3, top + H - 3], [fx + W - 3, top + H - 3]]) {
      out.circles.push({ cx: sx, cy: sy, r: 1.7 });
      out.lines.push({ x1: sx - 1.1, y1: sy, x2: sx + 1.1, y2: sy, w: 0.2 }, { x1: sx, y1: sy - 1.1, x2: sx, y2: sy + 1.1, w: 0.2 });
    }
    out.rects.push({ x: cx - 4.5, y: top + 1, w: 9, h: 3.2 }, { x: cx - 4.5, y: top + H - 4.2, w: 9, h: 3.2 });
    const iy = top + 12;
    out.rects.push({ x: cx - insW / 2, y: iy - 2, w: insW, h: insH, rx: 2 });
    // Chiave dell'inserto (per non montarlo girato) sul lato sinistro
    out.rects.push({ x: cx - insW / 2 - 1.4, y: iy + insH / 2 - 4, w: 1.4, h: 5 });
    // PE in alto al centro
    if (t.pe) {
      out.circles.push({ cx, cy: iy - 4, r: 1 });
      out.lines.push({ x1: cx - 0.7, y1: iy - 4, x2: cx + 0.7, y2: iy - 4, w: 0.15 }, { x1: cx, y1: iy - 4.7, x2: cx, y2: iy - 3.3, w: 0.15 });
    }
    // Maschio visto dal lato contatti: 1… a sinistra, gli altri a destra; femmina speculare
    for (let k = 0; k < poles; k++) {
      const col = k < perCol ? 0 : 1;
      const side = female ? 1 - col : col;
      const px = cx + (side ? 3 : -3), py = iy + 2 + (k % perCol) * pitch;
      out.circles.push({ cx: px, cy: py, r: 1.5 }, { cx: px, cy: py, r: 0.8 });
      txt(side ? cx + 5.6 : cx - 5.6, py + 0.7, String(k + 1), 1.6, side ? 'start' : 'end');
    }
    faceW = W + 14; faceH = top + H;
  }
  out.w = tx0 + tw + faceW;
  out.h = Math.max(listH, tableH, faceH);
  return out;
}
