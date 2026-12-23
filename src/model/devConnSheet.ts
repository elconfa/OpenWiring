// Schema di collegamento dei dispositivi: per ogni luogo (quadro, cassetta in campo, pulsantiera…) i
// suoi dispositivi come riquadri con i morsetti collegati e, su ogni filo che esce, la destinazione
// scritta in verticale (+luogo-sigla:morsetto del punto a cui arriva, o il nome del potenziale).
// Serve a chi cabla una cassetta o la porta del quadro senza seguire lo schema pagina per pagina.
// Pagine generate «Schemi di collegamento» (drawings.ts, tipo di pagina 'devconn').
import type { Project, Part } from './types';
import { FRAME } from './types';
import { buildDevices, deviceInfo, partsIndex, type PlacedElement } from './devices';
import { computeNetlist, type NetlistResult } from './netlist';
import { panelOfElement } from './network';

/** Misure del disegno (mm) */
export const DEVCONN = { pitch: 6, boxH: 13, wire: 5, textLen: 34, minW: 30, gapX: 8, top: FRAME.top + 26 };
const ROW_H = DEVCONN.boxH + DEVCONN.wire + DEVCONN.textLen + 6;

/** Ruoli che non sono un dispositivo da cablare (morsetti, rimandi, potenziali, PLC, rete, unifilare) */
const SKIP = new Set(['terminal', 'pin', 'potential', 'link', 'netnode', 'plc', 'oneline']);

export interface DevConnPin { label: string; dest: string; wireNo: string }
export interface DevConnDevice { tag: string; description: string; pins: DevConnPin[] }
export interface DevConnSheet {
  /** Luogo (codice senza «+»; vuoto = tutto il progetto) e suo nome */
  loc: string;
  name?: string;
  sheet: number;
  sheets: number;
  /** Righe di riquadri: ogni riga con i suoi dispositivi */
  rows: DevConnDevice[][];
}

const boxW = (d: DevConnDevice) => Math.max(DEVCONN.minW, d.pins.length * DEVCONN.pitch + 6);

/** Dispositivi di ogni luogo con i morsetti collegati e le destinazioni */
function devicesByLoc(project: Project, library: Part[], nl: NetlistResult): Map<string, DevConnDevice[]> {
  const parts = partsIndex(project, library);
  const pinNet = new Map<string, { net: NetlistResult['nets'][number]; label: string }>();
  for (const n of nl.nets) for (const x of n.pins) pinNet.set(`${x.el.inst.id}|${x.pinId}`, { net: n, label: x.label });
  const locOf = (el: PlacedElement) => panelOfElement(project, el)?.code ?? '';
  const out = new Map<string, DevConnDevice[]>();
  for (const d of buildDevices(project).values()) {
    const main = d.main ?? d.elements[0];
    if (!main || d.elements.every(e => SKIP.has(e.sym.role))) continue;
    const loc = locOf(main);
    const pins: DevConnPin[] = [];
    for (const e of d.elements) {
      if (SKIP.has(e.sym.role)) continue;
      for (const p of e.sym.pins) {
        const hit = pinNet.get(`${e.inst.id}|${p.id}`);
        if (!hit) continue;
        // Destinazione: il potenziale, se il conduttore ne ha uno; altrimenti i punti degli altri dispositivi
        const others = hit.net.pins.filter(x => x.el.inst.tag !== d.tag);
        if (!others.length && !hit.net.named) continue;
        const dest = hit.net.named ? hit.net.name : (() => {
          const refs = [...new Set(others.map(x => { const l = locOf(x.el); return `${l && l !== loc ? `+${l}` : ''}-${x.ref}`; }))];
          return refs.length > 2 ? `${refs.slice(0, 2).join(' / ')} …` : refs.join(' / ');
        })();
        pins.push({ label: hit.label || p.label || p.id, dest, wireNo: hit.net.wireNo });
      }
    }
    if (!pins.length) continue;
    const info = deviceInfo(d.elements, d.main, parts);
    const list = out.get(loc) ?? [];
    list.push({ tag: d.tag, description: info.description ?? '', pins });
    out.set(loc, list);
  }
  for (const l of out.values()) l.sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }));
  return out;
}

/** Riquadri disposti in righe e le righe in fogli */
function paginate(devs: DevConnDevice[]): DevConnDevice[][][] {
  const width = FRAME.right - FRAME.left - 20, perSheet = Math.max(1, Math.floor((FRAME.bottom - 6 - DEVCONN.top) / ROW_H));
  const rows: DevConnDevice[][] = [];
  let row: DevConnDevice[] = [], x = 0;
  for (const d of devs) {
    const w = Math.min(boxW(d), width);
    if (row.length && x + w > width) { rows.push(row); row = []; x = 0; }
    row.push(d); x += w + DEVCONN.gapX;
  }
  if (row.length) rows.push(row);
  const sheets: DevConnDevice[][][] = [];
  for (let i = 0; i < rows.length; i += perSheet) sheets.push(rows.slice(i, i + perSheet));
  return sheets;
}

const SEP = '|';
const itemOf = (loc: string, sheet: number, sheets: number) => (sheets > 1 ? `${loc}${SEP}${sheet + 1}` : loc);
const parseItem = (item: string) => { const i = item.lastIndexOf(SEP); return i >= 0 ? { loc: item.slice(0, i), sheet: Math.max(0, parseInt(item.slice(i + 1), 10) - 1 || 0) } : { loc: item, sheet: 0 }; };

/** Pagine che servono: una (o più) per luogo con dispositivi collegati */
export function devConnItems(project: Project, library: Part[] = [], nl = computeNetlist(project)): string[] {
  const by = devicesByLoc(project, library, nl);
  const locs = [...by.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return locs.flatMap(l => { const n = paginate(by.get(l)!).length; return Array.from({ length: n }, (_, i) => itemOf(l, i, n)); });
}

export function devConnTitle(project: Project, item: string): string {
  const { loc, sheet } = parseItem(item);
  const name = project.panels?.find(p => p.code === loc)?.name;
  const n = devConnItems(project).filter(i => parseItem(i).loc === loc).length;
  return `Schema di collegamento ${loc ? `+${loc}` : ''}${name ? ` ${name}` : ''}${n > 1 ? ` (${sheet + 1}/${n})` : ''}`.replace(/\s+/g, ' ').trim();
}

export function devConnSheet(project: Project, item: string, library: Part[] = [], nl = computeNetlist(project)): DevConnSheet | undefined {
  const { loc, sheet } = parseItem(item);
  const devs = devicesByLoc(project, library, nl).get(loc);
  if (!devs) return undefined;
  const sheets = paginate(devs);
  if (!sheets[sheet]) return undefined;
  return { loc, name: project.panels?.find(p => p.code === loc)?.name, sheet, sheets: sheets.length, rows: sheets[sheet] };
}

/** Larghezza del riquadro di un dispositivo (per il disegno) */
export const devConnBoxW = boxW;
export const DEVCONN_ROW_H = ROW_H;
