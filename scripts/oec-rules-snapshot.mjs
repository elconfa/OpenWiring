// Copia nell'app dei gruppi, sottogruppi e tipi di funzione di OpenECraft (part.rs) e dei montaggi più usati nei loro
// cataloghi, per la scheda articolo senza rete. Uso: node scripts/oec-rules-snapshot.mjs <cartella del repository OpenECraft>
// (l'app la aggiorna da sola quando legge part.rs da GitHub; questa copia serve al primo avvio e senza rete).
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const repo = process.argv[2];
if (!repo || !existsSync(join(repo, 'crates/openecraft-parts/src/part.rs'))) { console.error('uso: node scripts/oec-rules-snapshot.mjs <repository OpenECraft>'); process.exit(1); }
const rs = readFileSync(join(repo, 'crates/openecraft-parts/src/part.rs'), 'utf8');
const groups = {};
const a = rs.indexOf('PRODUCT_GROUPS'), b = rs.indexOf('pub enum FnKind');
for (const m of rs.slice(a, b).matchAll(/\(\s*"([^"]+)",\s*&\[([^\]]*)\]/g)) groups[m[1]] = [...m[2].matchAll(/"([^"]+)"/g)].map(x => x[1]);
const c = rs.indexOf('impl FnKind', b);
const kinds = [...rs.slice(b, c).matchAll(/^\s{4}([A-Z][A-Za-z0-9]+),/gm)].map(m => m[1]);
const count = new Map();
const cats = join(repo, 'crates/openecraft-parts/catalogs');
for (const cat of readdirSync(cats)) {
  const parts = join(cats, cat, 'parts');
  if (!existsSync(parts)) continue;
  for (const pre of readdirSync(parts)) for (const f of readdirSync(join(parts, pre))) {
    const m = JSON.parse(readFileSync(join(parts, pre, f), 'utf8')).item?.mounting;
    if (m) count.set(m, (count.get(m) ?? 0) + 1);
  }
}
const mountings = [...count].sort((x, y) => y[1] - x[1]).map(([m]) => m);
let commit = '';
try { commit = execFileSync('git', ['-C', repo, 'log', '-1', '--format=%H %cs'], { encoding: 'utf8' }).trim(); } catch { /* senza git */ }
const out = { source: `nilres/OpenECraft ${commit}`.trim(), groups, kinds, mountings };
writeFileSync('src/io/oecRules.snapshot.json', `${JSON.stringify(out, null, 1)}\n`);
console.log(`${Object.keys(groups).length} gruppi, ${Object.values(groups).flat().length} sottogruppi, ${kinds.length} tipi, ${mountings.length} montaggi`);
