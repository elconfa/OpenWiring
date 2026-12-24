// Disegno del connettore (elenco dei pin, tabella, faccia): pagina «Connettore» e blocco nelle pagine di schema
import type { ConnectorBlockDrawing } from '../model/connectorBlock';
import { look } from './look';

export function ConnectorBlockSvg({ d, x = 0, y = 0, ink = look.ink, t = (s: string) => s }: { d: ConnectorBlockDrawing; x?: number; y?: number; ink?: string; t?: (s: string) => string }) {
  return (
    <g transform={x || y ? `translate(${x} ${y})` : undefined}>
      {d.rects.map((r, i) => <rect key={`r${i}`} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.rx} fill={r.fill ? ink : 'none'} stroke={ink} strokeWidth={0.25} />)}
      {d.lines.map((l, i) => <line key={`l${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={ink} strokeWidth={l.w ?? 0.3} />)}
      {d.circles.map((c, i) => <circle key={`c${i}`} cx={c.cx} cy={c.cy} r={c.r} fill={c.fill ? ink : 'none'} stroke={ink} strokeWidth={0.22} />)}
      {d.arcs.map((a, i) => <path key={`a${i}`} d={`M ${a.cx} ${a.cy - a.r} A ${a.r} ${a.r} 0 0 0 ${a.cx} ${a.cy + a.r}`} fill="none" stroke={ink} strokeWidth={0.3} />)}
      {d.paths?.map((p, i) => <path key={`p${i}`} d={p.d} fill="none" stroke={ink} strokeWidth={p.w ?? 0.3} />)}
      {d.texts.map((s, i) => <text key={`t${i}`} x={s.x} y={s.y} fontSize={s.size} textAnchor={s.anchor} fontWeight={s.bold ? 600 : undefined} fill={ink} stroke="none">{s.tr || ['Pin', 'Num', 'Costruttore', 'Tipo'].includes(s.s) ? t(s.s) : s.s}</text>)}
    </g>
  );
}
