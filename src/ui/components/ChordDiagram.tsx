import type { ChordShape } from '../../core/shapes/types';
import { cn } from './ui/recipes';

interface Props {
  shape: ChordShape;
  name: string;
  leftHanded?: boolean;
  className?: string;
}

const STRINGS = 6;
const LEFT = 20; // room for the "5fr" label
const GAP = 14; // between strings
const TOP = 20; // room for x / o markers
const FRET_H = 17;
const DOT_R = 5.6;
const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];

/** Fretboard diagram, low E on the left (on the right when left-handed). */
export function ChordDiagram({ shape, name, leftHanded = false, className }: Props) {
  const order = leftHanded ? [...Array(STRINGS).keys()].reverse() : [...Array(STRINGS).keys()];
  const frets = order.map((i) => shape.frets[i]);
  const fingers = order.map((i) => shape.fingers[i]);
  const rows = Math.max(4, ...frets);
  const width = LEFT + GAP * (STRINGS - 1) + 12;
  const height = TOP + rows * FRET_H + 8;
  const x = (i: number) => LEFT + i * GAP;
  const y = (fret: number) => TOP + (fret - 0.5) * FRET_H;

  const barres = shape.barres
    .map((b) => {
      const on = frets.flatMap((f, i) => (f === b ? [i] : []));
      return on.length > 1 ? { fret: b, from: Math.min(...on), to: Math.max(...on) } : null;
    })
    .filter((b) => b !== null);

  const description = frets
    .map((f, i) => `${STRING_NAMES[order[i]]} ${f < 0 ? 'muted' : f === 0 ? 'open' : `fret ${f + shape.baseFret - 1}`}`)
    .join(', ');

  return (
    <svg
      className={cn('block h-auto overflow-visible', className)}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${name}: ${description}`}
    >
      {/* frets */}
      {Array.from({ length: rows + 1 }, (_, r) => (
        <line key={`f${r}`} className="stroke-line-strong" x1={x(0)} x2={x(STRINGS - 1)} y1={TOP + r * FRET_H} y2={TOP + r * FRET_H} />
      ))}
      {shape.baseFret === 1 ? (
        <rect className="fill-fg" x={x(0) - 0.75} y={TOP - 3} width={x(STRINGS - 1) - x(0) + 1.5} height={3.5} rx={1} />
      ) : (
        <text className="fill-fg-muted font-mono text-[8px] font-semibold" x={x(0) - 6} y={y(1) + 3} textAnchor="end">
          {shape.baseFret}fr
        </text>
      )}
      {/* strings */}
      {order.map((_, i) => (
        <line key={`s${i}`} className="stroke-fg-muted" x1={x(i)} x2={x(i)} y1={TOP} y2={TOP + rows * FRET_H} />
      ))}
      {/* muted / open markers */}
      {frets.map((f, i) =>
        f < 0 ? (
          <g key={`m${i}`} className="stroke-fg-muted [stroke-width:1.3]">
            <line x1={x(i) - 3} x2={x(i) + 3} y1={8} y2={14} />
            <line x1={x(i) + 3} x2={x(i) - 3} y1={8} y2={14} />
          </g>
        ) : f === 0 ? (
          <circle key={`m${i}`} className="fill-none stroke-fg-muted [stroke-width:1.3]" cx={x(i)} cy={11} r={3.3} />
        ) : null,
      )}
      {/* barres */}
      {barres.map((b) => (
        <rect
          key={`b${b.fret}`}
          className="fill-fg"
          x={x(b.from) - DOT_R}
          y={y(b.fret) - DOT_R}
          width={x(b.to) - x(b.from) + DOT_R * 2}
          height={DOT_R * 2}
          rx={DOT_R}
        />
      ))}
      {/* finger dots */}
      {frets.map((f, i) =>
        f > 0 ? (
          <g key={`d${i}`}>
            <circle className="fill-fg" cx={x(i)} cy={y(f)} r={DOT_R} />
            {fingers[i] > 0 && (
              <text className="fill-surface font-sans text-[7.5px] font-semibold" x={x(i)} y={y(f) + 2.7} textAnchor="middle">
                {fingers[i]}
              </text>
            )}
          </g>
        ) : null,
      )}
    </svg>
  );
}
