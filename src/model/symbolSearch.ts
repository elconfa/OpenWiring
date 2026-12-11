// Ricerca e ordine dei simboli nella libreria: il testo cercato comprende nome, cartella, lettera,
// funzione, descrizione, numero IEC 60617, parole chiave, produttore e serie, e anche gli articoli
// collegati al simbolo (codice, tipo, produttore, descrizione). Così «3RT2015» o «Siemens» trovano il
// simbolo usato da quegli articoli.
import type { Part, SymbolDef } from './types';

export interface LinkedParts { text: string; makers: string[]; count: number }

/** Articoli collegati a ogni simbolo (anche tramite gli id unificati) */
export function partsBySymbol(parts: Part[]): Map<string, LinkedParts> {
  const m = new Map<string, LinkedParts>();
  for (const p of parts) {
    if (!p.symbolId) continue;
    const cur = m.get(p.symbolId) ?? { text: '', makers: [], count: 0 };
    cur.text += ` ${p.partNr} ${p.typeNr ?? ''} ${p.manufacturer ?? ''} ${p.descr1 ?? ''}`;
    if (p.manufacturer?.trim() && !cur.makers.includes(p.manufacturer.trim())) cur.makers.push(p.manufacturer.trim());
    cur.count++;
    m.set(p.symbolId, cur);
  }
  return m;
}

const linkedOf = (s: SymbolDef, linked: Map<string, LinkedParts>): LinkedParts[] =>
  [s.id, ...(s.aliases ?? []), ...(s.replaces ? [s.replaces] : [])].map(id => linked.get(id)).filter((x): x is LinkedParts => !!x);

/** Testo in cui si cerca (minuscolo) */
export function symbolSearchText(s: SymbolDef, linked: Map<string, LinkedParts>, extra = ''): string {
  return [s.name, extra, s.letter, s.category, s.description ?? '', s.iec60617 ?? '', ...(s.keywords ?? []), s.maker ?? '', s.series ?? '',
    ...linkedOf(s, linked).map(l => l.text)].join(' ').toLowerCase();
}

/** Produttori del simbolo: quello scritto sul simbolo, altrimenti quelli degli articoli collegati */
export function symbolMakers(s: SymbolDef, linked: Map<string, LinkedParts>): string[] {
  if (s.maker?.trim()) return [s.maker.trim()];
  return [...new Set(linkedOf(s, linked).flatMap(l => l.makers))];
}

/** Articoli collegati al simbolo */
export function linkedParts(s: SymbolDef, parts: Part[]): Part[] {
  const ids = new Set([s.id, ...(s.aliases ?? []), ...(s.replaces ? [s.replaces] : [])].filter(Boolean));
  return parts.filter(p => p.symbolId && ids.has(p.symbolId));
}

export type SymbolOrder = 'tree' | 'recent' | 'used' | 'modified' | 'unused';

/**
 * Elenco in ordine (per le viste diverse dall'albero): usati di recente, più usati nel progetto aperto,
 * modificati di recente, mai usati nel progetto aperto
 */
export function orderSymbols(list: SymbolDef[], order: Exclude<SymbolOrder, 'tree'>, ctx: { recent: string[]; used: Map<string, number> }): SymbolDef[] {
  const usedOf = (s: SymbolDef) => [s.id, ...(s.replaces ? [s.replaces] : []), ...(s.aliases ?? [])].reduce((n, id) => n + (ctx.used.get(id) ?? 0), 0);
  if (order === 'recent') {
    const pos = new Map(ctx.recent.map((id, i) => [id, i]));
    const rank = (s: SymbolDef) => Math.min(pos.get(s.id) ?? Infinity, s.replaces ? pos.get(s.replaces) ?? Infinity : Infinity);
    return list.filter(s => rank(s) < Infinity).sort((a, b) => rank(a) - rank(b));
  }
  if (order === 'used') return list.filter(s => usedOf(s) > 0).sort((a, b) => usedOf(b) - usedOf(a) || a.name.localeCompare(b.name));
  if (order === 'unused') return list.filter(s => usedOf(s) === 0).sort((a, b) => a.name.localeCompare(b.name));
  return list.filter(s => s.modified).sort((a, b) => b.modified!.localeCompare(a.modified!));
}

/** Volte che il simbolo è usato nel progetto aperto */
export const usedCount = (s: SymbolDef, used: Map<string, number>) => [s.id, ...(s.replaces ? [s.replaces] : []), ...(s.aliases ?? [])].reduce((n, id) => n + (used.get(id) ?? 0), 0);
