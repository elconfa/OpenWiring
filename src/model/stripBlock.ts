// Morsettiera disegnata «grafica» con la tabella di cablaggio, come nei progetti professionali:
//  1. a sinistra i morsetti realistici (un corpo per morsetto fisico, un segmento per piano con vite e
//     numero), i ponticelli come barre, i separatori, i fermi e la piastra di chiusura, le graffe che
//     raggruppano i morsetti dello stesso dispositivo esterno, fili e destinazioni ai due lati;
//  2. a destra la tabella NumI / NumM / NumO / Tipo / Piano / Sez. (una riga per piano) con gli
//     accessori in fondo.
// Coordinate in mm dall'angolo in alto a sinistra del blocco; serve per la pagina della morsettiera
// in modo grafico e per il blocco da mettere in una pagina qualsiasi. Stesse primitive del disegno del
// connettore (ConnectorBlockSvg).
import type { Project, Part } from './types';
import type { Net } from './netlist';
import type { ConnectorBlockDrawing } from './connectorBlock';
import { terminalConnections, stripData, stripAccessories, stripPanel, type TerminalConn } from './terminals';
import { partsIndex } from './devices';
import { tn } from '../i18n/ui';

export interface StripBlockDrawing extends ConnectorBlockDrawing {
  paths: { d: string; w?: number }[];
}

export interface StripBlockOptions {
  /** Righe da disegnare (un foglio della morsettiera); assente = tutta la morsettiera */
  rows?: TerminalConn[];
  /** Tabella di cablaggio accanto al disegno (di serie sì) */
  table?: boolean;
  /** Fermi in cima e in fondo, piastra di chiusura, accessori (di serie: tutta la morsettiera) */
  endStopTop?: boolean; endStopBottom?: boolean; endPlate?: boolean;
}

/** Testi fissi della tabella (tradotti nella lingua del progetto da chi disegna) */
export const STRIP_TABLE_HEAD = [tn('NumI'), tn('NumM'), tn('NumO'), tn('Tipo'), tn('Piano'), tn('Sez.')];

const ROW = 5.2, TXT = 1.9, SEG = 21, TROW = 3.6;
const X = { brace: 2, dest: 30, wire: 46, body: 49 };
const TCOLS = [26, 11, 26, 26, 11, 11];

/** Dispositivo di una destinazione «-1M1:U1, -2K1:13» → «1M1» (per le graffe) */
const deviceOf = (dest: string) => (dest.split(',')[0] ?? '').trim().replace(/^-/, '').replace(/:[^:]*$/, '');

export function stripBlockDrawing(project: Project, strip: string, library: Part[] = [], nets?: Net[], o: StripBlockOptions = {}): StripBlockDrawing {
  const out: StripBlockDrawing = { rects: [], lines: [], circles: [], arcs: [], texts: [], paths: [], w: 0, h: 0 };
  const txt = (x: number, y: number, s: string | undefined, size = TXT, anchor: 'start' | 'middle' | 'end' = 'start', bold = false) => { if (s) out.texts.push({ x, y, s, size, anchor, bold }); };
  const line = (x1: number, y1: number, x2: number, y2: number, w?: number) => out.lines.push({ x1, y1, x2, y2, w });
  const all = o.rows ?? terminalConnections(project, strip, nets);
  const whole = !o.rows;
  const d = stripData(project, strip);
  const parts = partsIndex(project, library);
  const panel = stripPanel(project, strip);
  const acc = stripAccessories(d);

  // Morsetti fisici: i piani dello stesso morsetto vanno nello stesso corpo
  const phys: TerminalConn[][] = [];
  for (const r of all) {
    if (r.sameAs && phys.length && phys[phys.length - 1].some(x => x.row.no === r.sameAs)) phys[phys.length - 1].push(r);
    else phys.push([r]);
  }
  const levels = Math.max(1, ...phys.map(g => g.length));
  const bodyW = SEG * levels;
  const xIn = X.body + bodyW + 3, xInDest = xIn + 16;
  const gw = xInDest + 26;

  // Titolo: quadro e morsettiera, articolo dei morsetti
  const top = 16;
  txt(gw / 2, 4, `${panel?.code ? `+${panel.code} - ` : ''}${strip}`, 3, 'middle', true);
  const part = d.partNr ? parts.get(d.partNr) : undefined;
  if (part) txt(gw / 2, 8, [part.manufacturer, part.typeNr || part.partNr].filter(Boolean).join(' '), TXT, 'middle');
  out.rects.push({ x: X.body + bodyW / 2 - 12, y: 9.5, w: 24, h: 5 });
  txt(X.body + bodyW / 2, 13, strip, 2.6, 'middle', true);
  line(X.body + bodyW / 2, 14.5, X.body + bodyW / 2, top - 0.6, 0.2);

  const yOf = (i: number) => top + i * ROW;
  const bottom = yOf(phys.length);
  // Fermo terminale in cima e in fondo, piastra di chiusura dopo l'ultimo morsetto
  const stopTop = o.endStopTop ?? (whole && acc.some(a => a.kind === 'endStop'));
  const plate = o.endPlate ?? (whole && acc.some(a => a.kind === 'endPlate'));
  const stopBottom = o.endStopBottom ?? (whole && acc.some(a => a.kind === 'endStop' && a.qty > 1));
  if (stopTop) out.rects.push({ x: X.body - 1, y: top - 1.8, w: bodyW + 2, h: 1.4, fill: true });

  const rowOf = new Map<string, number>();
  phys.forEach((g, i) => {
    const y = yOf(i), cy = y + ROW / 2, ty = cy + TXT / 3;
    const first = g[0];
    out.rects.push({ x: X.body, y: y + 0.3, w: bodyW, h: ROW - 0.6, rx: 0.4 });
    g.forEach((r, k) => {
      rowOf.set(r.row.no, i);
      const sx = X.body + k * SEG;
      if (k) line(sx, y + 0.3, sx, y + ROW - 0.3, 0.2);
      // Vite d'ingresso, molla, vite d'uscita e numero nel cerchio
      out.circles.push({ cx: sx + 3, cy, r: 1.5 });
      out.rects.push({ x: sx + 5.6, y: cy - 0.9, w: 1.8, h: 1.8 });
      out.rects.push({ x: sx + 9, y: cy - 1.2, w: 2.4, h: 2.4 });
      out.rects.push({ x: sx + 12.6, y: cy - 0.9, w: 1.8, h: 1.8 });
      out.circles.push({ cx: sx + SEG - 3.6, cy, r: 1.9 });
      txt(sx + SEG - 3.6, cy + 0.55, r.row.no, r.row.no.length > 2 ? 1.2 : 1.5, 'middle');
    });
    for (let k = g.length; k < levels; k++) out.rects.push({ x: X.body + k * SEG + 0.8, y: y + 1.2, w: SEG - 1.6, h: ROW - 2.4 });
    // Separatore dopo il morsetto
    if (g.some(r => r.separator)) line(X.body - 1.5, y + ROW, X.body + bodyW + 1.5, y + ROW, 0.9);
    // Fili e destinazioni: lato esterno a sinistra, interno a destra (i piani uniti con «/»)
    const join = (f: (r: TerminalConn) => string) => [...new Set(g.map(f).filter(Boolean))].join(' / ');
    txt(X.wire, ty, join(r => r.extWire), TXT, 'end');
    txt(X.dest, ty, cut(join(r => r.ext), 14), TXT, 'end');
    txt(xIn, ty, join(r => r.intWire));
    txt(xInDest, ty, cut(join(r => r.int), 14));
    if (first.row.spare) txt(X.body - 1, ty, 'R', 1.5, 'end');
  });
  if (plate) line(X.body - 1, bottom + 0.6, X.body + bodyW + 1, bottom + 0.6, 1);
  if (stopBottom) out.rects.push({ x: X.body - 1, y: bottom + (plate ? 1.6 : 0.4), w: bodyW + 2, h: 1.4, fill: true });

  // Ponticelli: barre sopra le viti d'ingresso, affiancate quando si sovrappongono
  const bars: { col: number; a: number; b: number }[] = [];
  for (const j of d.jumpers) {
    const idx = j.terminals.map(t => rowOf.get(t)).filter((i): i is number => i !== undefined);
    if (idx.length < 1) continue;
    const a = Math.min(...idx), b = Math.max(...idx);
    let col = 0;
    while (bars.some(x => x.col === col && x.b >= a && x.a <= b)) col++;
    bars.push({ col, a, b });
    const level = all.find(r => j.terminals.includes(r.row.no))?.row.level ?? '';
    const lvl = Math.max(0, level ? 'ABC'.indexOf(level) : 0);
    const x = X.body + lvl * SEG + 3 + col * 1.6;
    line(x, yOf(a) + ROW / 2, x, yOf(b) + ROW / 2, j.kind === 'comb' ? 1 : 0.6);
    for (const i of idx) out.rects.push({ x: x - 0.8, y: yOf(i) + ROW / 2 - 0.8, w: 1.6, h: 1.6, fill: true });
  }

  // Graffe: morsetti consecutivi verso lo stesso dispositivo esterno, subito a sinistra delle destinazioni
  let s = 0;
  const brace = (a: number, b: number) => {
    const long = Math.max(...phys.slice(a, b + 1).map(g => cut([...new Set(g.map(r => r.ext).filter(Boolean))].join(' / '), 14).length));
    const xb = Math.max(X.brace, X.dest - long * TXT * 0.55 - 6);
    const y0 = yOf(a) + 0.8, y1 = yOf(b) + ROW - 0.8, ym = (y0 + y1) / 2, x0 = xb + 4, x1 = xb + 2;
    out.paths.push({ d: `M ${x0} ${y0} Q ${x1} ${y0} ${x1} ${y0 + 1.5} L ${x1} ${ym - 1.2} Q ${x1} ${ym} ${xb} ${ym} Q ${x1} ${ym} ${x1} ${ym + 1.2} L ${x1} ${y1 - 1.5} Q ${x1} ${y1} ${x0} ${y1}`, w: 0.25 });
  };
  const key = (g: TerminalConn[]) => deviceOf(g[0].ext);
  for (let i = 1; i <= phys.length; i++) {
    if (i < phys.length && key(phys[i]) && key(phys[i]) === key(phys[s])) continue;
    if (i - s > 1 && key(phys[s])) brace(s, i - 1);
    s = i;
  }
  const gh = Math.max(bottom + 4, 24);

  // Tabella di cablaggio
  let w = gw, h = gh;
  if (o.table !== false) {
    const tx0 = gw + 10;
    const tw = TCOLS.reduce((a, b) => a + b, 0);
    const head = top - TROW;
    out.rects.push({ x: tx0, y: head - TROW, w: tw, h: TROW });
    txt(tx0 + 1, head - 1, `${panel?.code ? `+${panel.code}  ` : ''}${strip}`, TXT, 'start', true);
    const cell = (cells: string[], yy: number, bold = false, tr = false) => {
      let x = tx0;
      cells.forEach((c, k) => {
        if (c) out.texts.push({ x: x + 1, y: yy + TROW - 1, s: cut(c, Math.floor(TCOLS[k] / (TXT * 0.55))), size: TXT, anchor: 'start', bold, ...(tr ? { tr: true } : {}) });
        x += TCOLS[k];
      });
    };
    const grid = (y0: number, n: number) => {
      let x = tx0;
      for (const c of TCOLS) { line(x, y0, x, y0 + n * TROW, 0.2); x += c; }
      line(x, y0, x, y0 + n * TROW, 0.2);
      for (let k = 0; k <= n; k++) line(tx0, y0 + k * TROW, tx0 + tw, y0 + k * TROW, k === 0 || k === n ? 0.3 : 0.15);
    };
    const rows: string[][] = [];
    for (const g of phys) {
      const p = g[0].partNr ? parts.get(g[0].partNr) : undefined;
      const type = p?.typeNr || p?.orderNr || g[0].partNr || '';
      g.forEach((r, k) => {
        rows.push([[r.intWire, r.int].filter(Boolean).join(' '), k ? '' : r.row.base || r.row.no, [r.extWire, r.ext].filter(Boolean).join(' '),
          k ? '' : type, g.length > 1 ? `${k + 1}/${g.length}` : '', [...new Set([r.intCross, r.extCross].filter(Boolean))].join(' / ')]);
      });
      if (g.some(r => r.separator)) rows.push(['', '', '', d.separatorPartNr ? (parts.get(d.separatorPartNr)?.typeNr || d.separatorPartNr) : '—', '', '']);
    }
    if (whole) for (const a of acc) rows.push(['', '', '', `${a.qty} × ${parts.get(a.partNr)?.typeNr || a.partNr}`, '', '']);
    cell(STRIP_TABLE_HEAD, head, true, true);
    grid(head, rows.length + 1);
    rows.forEach((r, k) => cell(r, head + TROW * (k + 1)));
    w = tx0 + tw;
    h = Math.max(gh, head + TROW * (rows.length + 1) + 2);
  }
  out.w = w; out.h = h;
  return out;
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, Math.max(1, n - 1))}…` : s);
