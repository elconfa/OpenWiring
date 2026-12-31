// Lingue dell'interfaccia: ogni testo del catalogo è tradotto in tutte le lingue, con gli stessi segnaposto.
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
// I testi dai sorgenti, senza riscrivere src/i18n/catalog.json (che è sotto git: OW-B02)
const extracted = execFileSync('node', [join(ROOT, 'scripts/i18n-extract.mjs'), '--print'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const catalog: string[] = JSON.parse(extracted);
const ph = (s: string) => (s.match(/\{\d+\}/g) ?? []).sort().join();

describe('lingue dell\'interfaccia', () => {
  for (const lang of ['en', 'fr', 'de', 'es', 'ru', 'pt', 'zh']) {
    it(`${lang}: tutti i testi tradotti con gli stessi segnaposto`, () => {
      const dict: Record<string, string> = JSON.parse(readFileSync(join(ROOT, `src/i18n/ui.${lang}.json`), 'utf8'));
      expect(catalog.filter(k => !dict[k])).toEqual([]);
      expect(catalog.filter(k => dict[k] && ph(dict[k]) !== ph(k))).toEqual([]);
    });
  }
  it('src/i18n/catalog.json è aggiornato (se no: node scripts/i18n-extract.mjs)', () => {
    expect(readFileSync(join(ROOT, 'src/i18n/catalog.json'), 'utf8')).toBe(extracted);
  });
  it('pt: un testo che manca ancora si mostra in inglese, non in italiano', async () => {
    const ui = await import('../src/i18n/ui');
    ui.setUiLang('pt');
    expect(ui.tx('Salva')).toBe('Salvar');
    ui.setUiLang('it');
  });
  it('tx traduce e sostituisce i segnaposto', async () => {
    const ui = await import('../src/i18n/ui');
    ui.setUiLang('en');
    expect(ui.tx('Salva')).toBe('Save');
    expect(ui.tx('{0} risultati', 3)).toBe('3 results');
    expect(ui.tx('Testo inesistente {0}', 'x')).toBe('Testo inesistente x');
    ui.setUiLang('it');
    expect(ui.tx('Salva')).toBe('Salva');
  });
});
