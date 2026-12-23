// Riparazione dei simboli di QElectroTech importati con le versioni fino alla 2.2.7, che
// riempivano di nero anche le forme con filling:white e i tratteggi. Si rilegge la collezione
// originale con l'import corretto e, per ogni simbolo della libreria con lo stesso disegno (stesse
// forme e stessi punti di connessione), si prendono i riempimenti giusti. I simboli cambiati a mano
// non combaciano e restano come sono.
import type { SymbolDef, Prim } from '../model/types';

const isQet = (s: SymbolDef) => !!s.source?.startsWith('QElectroTech');
const filled = (p: Prim) => !!(p as { fill?: boolean }).fill;

/** Simboli di QElectroTech della libreria con almeno una forma piena */
export const qetFilledSymbols = (lib: SymbolDef[]) => lib.filter(s => isQet(s) && s.prims.some(filled));

/** Disegno del simbolo senza i riempimenti: forme e punti di connessione */
export function qetShapeKey(s: Pick<SymbolDef, 'prims' | 'pins'>): string {
  return JSON.stringify([
    s.prims.map(p => { const { fill: _f, ...rest } = p as Prim & { fill?: boolean }; return rest; }),
    s.pins.map(p => [p.x, p.y]),
  ]);
}

export interface QetFillRepair {
  /** Simboli corretti (stesso id, riempimenti dell'originale) */
  fixed: SymbolDef[];
  /** Simboli con forme piene che non combaciano con nessun originale (cambiati a mano o di altre collezioni) */
  unmatched: SymbolDef[];
}

/** Confronta la libreria con la collezione originale riletta con l'import corretto */
export function repairQetFills(library: SymbolDef[], originals: SymbolDef[]): QetFillRepair {
  const byShape = new Map<string, SymbolDef>();
  for (const o of originals) byShape.set(qetShapeKey(o), o);
  const fixed: SymbolDef[] = [], unmatched: SymbolDef[] = [];
  for (const s of qetFilledSymbols(library)) {
    const o = byShape.get(qetShapeKey(s));
    if (!o) { unmatched.push(s); continue; }
    const prims = s.prims.map((p, i) => {
      const want = filled(o.prims[i]);
      if (want === filled(p)) return p;
      const { fill: _f, ...rest } = p as Prim & { fill?: boolean };
      return (want ? { ...rest, fill: true } : rest) as Prim;
    });
    if (prims.some((p, i) => p !== s.prims[i])) fixed.push({ ...s, prims });
  }
  return { fixed, unmatched };
}
