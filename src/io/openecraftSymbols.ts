// Simboli di OpenECraft nell'app: la conversione è in openecraftSymbolsCore.ts (senza dipendenze, la usa anche
// il repository della libreria); qui la funzione mancante si propone con guessFunction.
import type { SymbolDef } from '../model/types';
import { guessFunction } from '../model/symbolFunctions';
import { symbolFromOpenEcraft as convert, type OecSymbolFile } from './openecraftSymbolsCore';

export { isOpenEcraftSymbol, evalWhen, OEC_CATEGORIES, OEC_STANDARDS, type OecSymbolFile } from './openecraftSymbolsCore';

export const symbolFromOpenEcraft = (f: OecSymbolFile, source?: string): SymbolDef => convert(f, source, guessFunction);
