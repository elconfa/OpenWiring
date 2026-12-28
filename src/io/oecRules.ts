// Regole di OpenECraft per la scheda articolo: gruppi, sottogruppi e tipi di funzione. Si leggono da part.rs su
// GitHub (loadRules) quando si può e si ricordano; senza rete vale l'ultima copia letta, o quella inclusa nell'app
// (oecRules.snapshot.json, rigenerata con scripts/oec-rules-snapshot.mjs).
import snapshot from './oecRules.snapshot.json';
import type { OecRules } from './openecraftContrib';

const KEY = 'elettrocad.oecRules';
const DAY = 24 * 3600 * 1000;

/** Gruppi principali (TopGroup) */
export const TOP_GROUPS = ['Electrical', 'Fluid', 'Mechanics', 'Process'];
/** Lati di montaggio di un accessorio (AccessoryMount; vuoto = automatico) */
export const ACCESSORY_MOUNTS = ['Left', 'Right', 'Front'];
/** Montaggi più usati nei loro cataloghi */
export const MOUNTINGS: string[] = snapshot.mountings;

interface Stored { at: number; groups: Record<string, string[]>; kinds: string[] }

const toRules = (s: { groups: Record<string, string[]>; kinds: string[] }): OecRules => ({ groups: s.groups, kinds: new Set(s.kinds) });

let current: OecRules | undefined;

/** Regole da usare subito: l'ultima copia letta da GitHub o quella inclusa nell'app */
export function oecRules(): OecRules {
  if (current) return current;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Stored | null;
    if (s && Object.keys(s.groups).length && s.kinds.length) return (current = toRules(s));
  } catch { /* copia non leggibile */ }
  return (current = toRules(snapshot));
}

/** Aggiorna le regole da GitHub al massimo una volta al giorno (in silenzio se non risponde) */
export async function refreshOecRules(load: () => Promise<OecRules>): Promise<OecRules> {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Stored | null;
    if (s && Date.now() - s.at < DAY) return oecRules();
  } catch { /* si rilegge */ }
  try {
    const r = await load();
    current = r;
    try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), groups: r.groups, kinds: [...r.kinds] } satisfies Stored)); } catch { /* non salvabile */ }
    return r;
  } catch { return oecRules(); }
}

/** Gruppo di OpenECraft di un sottogruppo */
export const groupOf = (rules: OecRules, subgroup: string) => Object.entries(rules.groups).find(([, subs]) => subs.includes(subgroup))?.[0] ?? '';
