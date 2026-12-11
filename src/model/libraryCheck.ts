// Controllo della libreria personale dei simboli: quelli senza funzione, senza punti di connessione,
// senza descrizione o doppi (stesso disegno). Utile quando i simboli diventano tanti e prima di condividerli.
import type { SymbolDef } from './types';
import { guessFunction } from './symbolFunctions';
import { duplicateGroups, isDeletedSymbol } from './symbolSync';

export type LibraryIssue = 'nofunc' | 'nopins' | 'nodesc' | 'duplicate';
export interface LibraryCheckRow { sym: SymbolDef; issues: LibraryIssue[]; proposedFunc?: string }

export function checkLibrary(library: SymbolDef[]): LibraryCheckRow[] {
  const dup = new Set(duplicateGroups(library).filter(g => g.identical).flatMap(g => g.symbols.map(s => s.id)));
  const out: LibraryCheckRow[] = [];
  for (const sym of library) {
    if (isDeletedSymbol(sym) || sym.hidden) continue;
    const issues: LibraryIssue[] = [];
    let proposedFunc: string | undefined;
    if (!sym.func || sym.func === 'altro') {
      issues.push('nofunc');
      const g = guessFunction(sym);
      if (g !== 'altro' && g !== sym.func) proposedFunc = g;
    }
    if (!sym.pins.length) issues.push('nopins');
    if (!sym.description?.trim()) issues.push('nodesc');
    if (dup.has(sym.id)) issues.push('duplicate');
    if (issues.length) out.push({ sym, issues, ...(proposedFunc ? { proposedFunc } : {}) });
  }
  return out.sort((a, b) => b.issues.length - a.issues.length || a.sym.name.localeCompare(b.sym.name));
}
