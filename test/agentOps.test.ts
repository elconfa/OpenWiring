// Operazioni degli agenti IA (server MCP): le stesse sull'app aperta e sul progetto in memoria.
import { describe, it, expect } from 'vitest';
import { exampleProject } from '../src/model/example';
import { applyText, checkText, exportText, verify, projectSummary, pageIdsOf, stripFence } from '../src/model/agentOps';

describe('operazioni degli agenti IA', () => {
  it('riassume il progetto con le pagine per nome', () => {
    const p = exampleProject();
    const s = projectSummary(p);
    expect(s.pages.map(x => x.name)).toEqual(p.pages.map(x => x.name));
    expect(s.devices).toBeGreaterThan(0);
    expect(s.wires).toBeGreaterThan(0);
  });
  it('rifiuta le pagine inesistenti nominandole', () => {
    expect(() => pageIdsOf(exampleProject(), ['999'])).toThrow(/pagine inesistenti: 999/);
  });
  it('il testo esportato si riapplica senza errori e controlla non modifica il progetto', () => {
    const p = exampleProject();
    const name = p.pages.find(x => x.elements.length)!.name;
    const text = exportText(p, [], { pages: [name] });
    const before = JSON.stringify(p);
    const c = checkText(p, '```text\n' + text + '```');
    expect(c.errors).toEqual([]);
    expect(c.replaced).toEqual([name]);
    expect(JSON.stringify(p)).toBe(before);
    const r = applyText(p, text);
    expect(r.errors).toEqual([]);
    expect(r.issues.every(i => i.page === undefined || i.page === name)).toBe(true);
  });
  it('con errori nel testo il progetto resta com\'era', () => {
    const p = exampleProject();
    const before = JSON.stringify(p);
    const r = applyText(p, 'pagina 1 "Prova"\nsimbolo\n');
    expect(r.ok).toBe(false);
    expect(r.errors.length).toBeGreaterThan(0);
    expect(JSON.stringify(p)).toBe(before);
  });
  it('la verifica filtra per livello e conta i problemi', () => {
    const p = exampleProject();
    const all = verify(p);
    const errs = verify(p, { level: 'error' });
    expect(errs.issues.every(i => i.level === 'error')).toBe(true);
    expect(errs.counts.error).toBe(all.counts.error);
    expect(errs.counts.warn).toBe(0);
  });
  it('toglie il blocco di codice della chat', () => {
    expect(stripFence('ecco:\n```text\npagina 1\n```\nfine')).toBe('pagina 1\n');
    expect(stripFence('pagina 1')).toBe('pagina 1');
  });
});
