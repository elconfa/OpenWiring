// Testi dell'interfaccia ancora da tradurre in una lingua: node scripts/i18n-missing.mjs pt [--json]
// Con --json scrive un file da completare (testo italiano → traduzione inglese come aiuto).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const lang = process.argv[2];
if (!lang) { console.error('Uso: node scripts/i18n-missing.mjs <lingua> [--json]'); process.exit(1); }
execFileSync('node', [join(ROOT, 'scripts/i18n-extract.mjs')], { cwd: ROOT });
const catalog = JSON.parse(readFileSync(join(ROOT, 'src/i18n/catalog.json'), 'utf8'));
const dict = JSON.parse(readFileSync(join(ROOT, `src/i18n/ui.${lang}.json`), 'utf8'));
const en = JSON.parse(readFileSync(join(ROOT, 'src/i18n/ui.en.json'), 'utf8'));
const miss = catalog.filter(k => !dict[k]);
if (process.argv.includes('--json')) {
  const out = `ui.${lang}.missing.json`;
  writeFileSync(join(ROOT, out), JSON.stringify(Object.fromEntries(miss.map(k => [k, en[k] ?? ''])), null, 2) + '\n');
  console.log(`${miss.length} testi da tradurre in ${out} (valore = inglese, da sostituire)`);
} else {
  for (const k of miss) console.log(k);
  console.error(`${miss.length} testi da tradurre su ${catalog.length}`);
}
