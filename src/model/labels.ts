// Etichette di siglatura per morsetti, fili, dispositivi e cavi, esportate in Excel/CSV
// per Weidmüller M-Print PRO e Cembre GeniusPRO (entrambi importano Excel e CSV con una
// procedura guidata in cui si associa ogni colonna a un campo dell'etichetta).
import type { Project, Part } from './types';
import { computeNetlist, connections, type NetPin } from './netlist';
import { sequenceContext, netSequence } from './wiringOrder';
import { buildDevices, deviceInfo, designation, partsIndex } from './devices';
import { allStrips, stripRows, stripPanel } from './terminals';
import { cableInfos } from './cables';
import { devicePanels, busCableRows, portText, panelOfElement } from './network';
import { tn } from '../i18n/ui';
import { settingsOf } from './numbering';
import { wireShown } from './visibility';

export type LabelSet = 'terminals' | 'wires' | 'devices' | 'cables';
export type LabelProfile = 'mprint' | 'genius' | 'generic';

export const SET_NAMES: Record<LabelSet, string> = {
  terminals: tn('Morsetti'), wires: tn('Fili'), devices: tn('Dispositivi'), cables: tn('Cavi'),
};
export const PROFILE_NAMES: Record<LabelProfile, string> = {
  mprint: 'Weidmüller M-Print PRO', genius: 'Cembre GeniusPRO', generic: tn('Generico (Excel/CSV)'),
};

export interface LabelOptions {
  /** Morsetti: solo il numero ("1") o la sigla completa ("X1:1") */
  terminalText: 'number' | 'full';
  /** Morsetti: un'etichetta con la sigla della morsettiera all'inizio di ogni fila */
  stripHeader: boolean;
  /** Morsetti di riserva compresi */
  spares: boolean;
  /** Fili: solo il numero, oppure numero e destinazione (all'estremità A si legge dove va il filo) */
  wireText: 'number' | 'destination';
  /** Fili: un'etichetta per ogni estremità */
  bothEnds: boolean;
  /** Dispositivi: sigla completa con =funzione +luogo */
  fullDesignation: boolean;
  /** Cavi: seconda riga con tipo e formazione */
  cableType: boolean;
}

export const DEFAULT_LABEL_OPTIONS: LabelOptions = {
  terminalText: 'number', stripHeader: true, spares: true,
  wireText: 'number', bothEnds: true, fullDesignation: false, cableType: true,
};

export interface Label {
  /** Raggruppamento (morsettiera, pagina, cavo): diventa il campo "progetto/gruppo" */
  group: string;
  lines: string[];
}

export function makeLabels(project: Project, set: LabelSet, o: LabelOptions, library: Part[] = []): Label[] {
  const out: Label[] = [];
  if (set === 'terminals') {
    for (const s of allStrips(project)) {
      const rows = stripRows(project, s).filter(r => o.spares || !r.spare);
      if (!rows.length) continue;
      if (o.stripHeader) out.push({ group: `-${s}`, lines: [`-${s}`] });
      for (const r of rows) out.push({ group: `-${s}`, lines: [o.terminalText === 'full' ? `${s}:${r.no}` : r.no] });
    }
  } else if (set === 'wires') {
    const conns = connections(computeNetlist(project), project).filter(c => c.wireNo);
    for (const c of conns) {
      if (c.from === c.net) {
        // Linea di potenziale (L1, N, PE…): un'etichetta all'estremità verso il dispositivo
        out.push({ group: c.toLoc, lines: o.wireText === 'destination' ? [c.wireNo, c.to] : [c.wireNo] });
        continue;
      }
      // All'estremità «qui» si legge la destinazione dall'altra parte
      const ends: [string, string][] = [[c.from, c.to], [c.to, c.from]];
      for (const [, there] of o.bothEnds ? ends : ends.slice(0, 1)) {
        out.push({ group: c.fromLoc || c.toLoc, lines: o.wireText === 'destination' ? [c.wireNo, there] : [c.wireNo] });
      }
    }
  } else if (set === 'devices') {
    const parts = partsIndex(project, library);
    const devs = [...buildDevices(project).values()]
      .filter(d => !d.elements.every(e => e.sym.role === 'terminal'))
      .sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }));
    const where = devicePanels(project);
    for (const d of devs) {
      const info = deviceInfo(d.elements, d.main, parts);
      const loc = info.loc ?? where.get(d.tag)?.code;
      // Il gruppo è il luogo (quadro, pulsantiera…) così le etichette si stampano per contenitore
      out.push({ group: loc ? `+${loc}` : d.elements[0].page.name, lines: [o.fullDesignation ? designation(d.tag, info.func, loc) : `-${d.tag}`] });
    }
  } else {
    for (const ci of cableInfos(project).sort((a, b) => a.cable.tag.localeCompare(b.cable.tag, undefined, { numeric: true }))) {
      const c = ci.cable;
      const second = o.cableType ? [[c.type, c.conductors.length ? `${c.conductors.length}${c.conductors.includes('GNYE') ? 'G' : 'x'}${c.cross ?? ''}` : ''].filter(Boolean).join(' ')] : [];
      // Due etichette per cavo, una per estremità
      for (const end of [c.from, c.to]) out.push({ group: `-${c.tag}`, lines: [`-${c.tag}`, ...second.filter(Boolean), ...(end ? [`→ ${end}`] : [])].slice(0, 3) });
    }
    // Cavi di rete: all'estremità si scrive la porta di arrivo dall'altra parte
    for (const r of busCableRows(project)) {
      if (!r.tag) continue;
      const second = o.cableType ? [r.protocol] : [];
      for (const end of [portText(r.b), portText(r.a)]) out.push({ group: `-${r.tag}`, lines: [`-${r.tag}`, ...second, ...(end ? [`→ ${end}`] : [])].slice(0, 3) });
    }
  }
  return out;
}

/** Righe del foglio per il profilo scelto (intestazione + un'etichetta per riga) */
export function labelRows(labels: Label[], profile: LabelProfile): string[][] {
  const n = Math.max(1, ...labels.map(l => l.lines.length));
  const texts = Array.from({ length: n }, (_, i) => (profile === 'genius' ? `Riga ${i + 1}` : profile === 'mprint' ? `Text ${i + 1}` : `Testo ${i + 1}`));
  // M-Print PRO: il gruppo va nel campo «PROJECT» delle MultiCard; GeniusPRO: colonna in coda
  if (profile === 'mprint') return [['Project', ...texts], ...labels.map(l => [l.group, ...pad(l.lines, n)])];
  if (profile === 'genius') return [[...texts, 'Gruppo'], ...labels.map(l => [...pad(l.lines, n), l.group])];
  return [['Gruppo', ...texts], ...labels.map(l => [l.group, ...pad(l.lines, n)])];
}

const pad = (a: string[], n: number) => [...a, ...Array(Math.max(0, n - a.length)).fill('')];

/** CSV con separatore ";" e BOM UTF-8 (apribile da Excel e dai due programmi) */
export function rowsToCsv(rows: string[][]): string {
  const esc = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return '﻿' + rows.map(r => r.map(esc).join(';')).join('\r\n');
}

export interface WireMarkOptions {
  /** Quadro di un capo: quello del foglio dove è disegnato (di serie) o quello del dispositivo (+luogo, poi la pagina della bobina) */
  by?: 'sheet' | 'device';
  /** Anche i capi dei conduttori dei cavi con il numero nascosto (di serie solo quelli con il numero visibile) */
  cables?: boolean;
}

/** Una riga della lista dei numeri filo da stampare: testo, quante etichette, sezione e fogli */
export interface WireMarkRow { panel: string; text: string; qty: number; cross: string; pages: string[] }

/**
 * Numeri filo da stampare, contati come OpenECraft (crates/openecraft-core/src/marking.rs, `markers`): **due
 * etichette per ogni collegamento da–a**, una per capo, cioè due per ogni filo che il cablatore tira davvero.
 * I collegamenti sono quelli della lista collegamenti (sequenza di cablaggio: ordine scelto a mano, nodi a T con
 * verso, ripartitori, posizione), quindi un filo disegnato che finisce a T su un altro non fa sparire etichette:
 * A, B e C sullo stesso conduttore sono due fili e quattro etichette (decisione del 30/12/2026: meglio
 * qualche etichetta in più che una che manca). Una linea di potenziale (L1, N, 0V…) conta due etichette per
 * ogni dispositivo che vi è collegato. Non contano i rimandi e i punti di potenziale (non sono capi di filo),
 * i conduttori dei cavi con il numero filo nascosto sullo schema (hanno colore o numero del cavo) e i
 * collegamenti di rete. Ogni etichetta conta nel quadro del dispositivo del suo capo (per i morsetti quello
 * della morsettiera), anche quando il conduttore va da un quadro all'altro.
 * Raggruppate per quadro, numero filo e sezione, con i fogli del quadro dove sono i capi.
 */
export function wireMarkers(project: Project, o: WireMarkOptions = {}): WireMarkRow[] {
  const by = o.by ?? 'sheet';
  const settings = settingsOf(project);
  const nl = computeNetlist(project);
  const ctx = sequenceContext(project);
  const inCable = new Set(!o.cables ? cableInfos(project, nl).flatMap(i => i.conductors.map(c => c.wire.id)) : []);
  const devPanel = devicePanels(project);
  const stripPanels = new Map(allStrips(project).map(s => [s, stripPanel(project, s)?.code ?? '']));
  type El = NetPin['el'];
  const panelOf = (el: El) => (el.sym.role === 'terminal' && el.inst.tag.includes(':')
    ? stripPanels.get(el.inst.tag.slice(0, el.inst.tag.indexOf(':'))) ?? ''
    : by === 'device' ? devPanel.get(el.inst.tag)?.code ?? panelOfElement(project, el)?.code ?? '' : panelOfElement(project, { ...el, inst: { ...el.inst, loc: undefined } })?.code ?? '');
  const pagePanel = new Map(project.pages.map(pg => [pg.id, (project.panels ?? []).find(x => x.id === pg.panelId)?.code ?? '']));
  const gCross = new Map<string, string>();
  for (const n of nl.nets) for (const { wire } of n.wires) if (wire.cross && !gCross.has(n.group)) gCross.set(n.group, wire.cross);
  const agg = new Map<string, WireMarkRow>();
  const add = (el: El, wireNo: string, cross: string, qty = 1) => {
    const panel = panelOf(el);
    const k = `${panel}|${wireNo}|${cross}`;
    const r = agg.get(k) ?? { panel, text: wireNo, qty: 0, cross, pages: [] };
    r.qty += qty;
    const pg = el.page;
    if ((!pagePanel.get(pg.id) || pagePanel.get(pg.id) === panel) && !r.pages.includes(pg.name)) r.pages.push(pg.name);
    agg.set(k, r);
  };
  for (const n of nl.nets) {
    if (!n.wireNo || n.spare) continue;
    // Collegamenti di rete, fili di bus e conduttori dei cavi con il numero nascosto: niente etichette
    const real = n.wires.filter(({ wire: w }) => !w.bus && w.points.length >= 2 && !(inCable.has(w.id) && !wireShown(w, 'number', settings)));
    if (!real.length) continue;
    const pins = n.pins.filter(p => p.el.page.type === 'multiline' && !NOT_AN_END.has(p.el.sym.role))
      .sort((a, b) => a.el.pageIndex - b.el.pageIndex || a.pos.y - b.pos.y || a.pos.x - b.pos.x);
    if (!pins.length) continue;
    const cross = real.find(x => x.wire.cross)?.wire.cross ?? gCross.get(n.group) ?? '';
    if (n.named) { for (const p of pins) add(p.el, n.wireNo, cross, 2); continue; }
    const pairs = netSequence(ctx, { ...n, pins }).pairs;
    for (const [a, b] of pairs) { add(a.el, n.wireNo, cross); add(b.el, n.wireNo, cross); }
  }
  const num = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
  for (const r of agg.values()) r.pages.sort(num);
  return [...agg.values()].sort((a, b) => num(a.panel, b.panel) || num(a.text, b.text) || num(a.cross, b.cross));
}

/** Ruoli dei simboli che non sono un capo di filo vero (rimandi, potenziali, nodi di rete, unifilare) */
const NOT_AN_END = new Set(['link', 'potential', 'netnode', 'oneline']);

/** Righe del CSV come quello richiesto per la stampa (Testo; Quantità; Sezione; Fogli), con o senza la colonna del quadro */
export function wireMarkerTable(rows: WireMarkRow[], withPanel: boolean): string[][] {
  const head = ['Testo', 'Quantità', 'Sezione', 'Fogli'];
  const body = rows.map(r => [r.text, String(r.qty), r.cross.replace('.', ','), r.pages.join(' ')]);
  return withPanel ? [['Quadro', ...head], ...rows.map((r, i) => [r.panel ? `+${r.panel}` : '', ...body[i]])] : [head, ...body];
}

