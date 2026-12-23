import { describe, it, expect } from 'vitest';
import { importPagesText, pagesToText } from '../src/model/textFormat';
import { emptyProject } from '../src/model/project';
import { connectorSheet } from '../src/model/drawings';
import { connectorBlockDrawing } from '../src/model/connectorBlock';

const TEXT = `luogo +BMC "Bordo macchina caricatore" tipo="Bordo macchina"
connettore -X10 tipo=ilme-cne-06 genere=M descr="Interfaccia linea" custodia="CHO 06 L16"
connettore -X11 tipo=ilme-cne-16 genere=F coperchio="CHI 16 L"
pagina 1 "Prova"
  simbolo potential R @28,24
  filo 28,24 400,24
  simbolo conn_male -X10:1 @100,80 luogo=BMC
  filo 100,24 100,80
  simbolo conn_female -X11:1 @200,80
  filo 200,24 200,80
  blocco connettore @40,120 -X10
`;

describe('disegno del connettore', () => {
  const p = emptyProject();
  const r = importPagesText(p, TEXT);
  it('formato testo: coperchio e blocco si scrivono e si rileggono', () => {
    expect(r.errors).toEqual([]);
    expect(p.connectors?.X11?.cover).toBe('CHI 16 L');
    const out = pagesToText(p);
    expect(out).toContain('coperchio="CHI 16 L"');
    expect(out).toContain('blocco connettore @40,120 -X10');
  });
  it('tabella con inserto, pin con il segnale, custodia; luogo in testa', () => {
    const d = connectorBlockDrawing(p, connectorSheet(p, 'X10'));
    const s = d.texts.map(t => t.s);
    expect(s).toContain('+BMC');
    expect(s).toContain('CNEM 06 T');
    expect(s).toContain('CHO 06 L16');
    expect(s.filter(x => x === 'R').length).toBeGreaterThanOrEqual(2); // elenco e tabella
    expect(s).toContain('BORDO MACCHINA CARICATORE');
  });
  it('femmina: inserto femmina, coperchio in fondo, pin 1 nella colonna di destra', () => {
    const d = connectorBlockDrawing(p, connectorSheet(p, 'X11'));
    const s = d.texts.map(t => t.s);
    expect(s).toContain('CNEF 16 T');
    expect(s).toContain('CHI 16 L');
    const one = d.texts.find(t => t.s === '1' && t.size === 1.6)!, nine = d.texts.find(t => t.s === '9' && t.size === 1.6)!;
    expect(one.x).toBeGreaterThan(nine.x);
  });
});
