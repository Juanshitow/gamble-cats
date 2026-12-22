/**
 * Volumen y luz para sprites grandes (Mamá, los gatos). Complementa al DSL: en vez de oscurecer una
 * franja pegada al borde (`shade`), calcula cómo le da la luz a una forma redonda y elige el tono de
 * la rampa. Las sombras salen curvas y limpias, sin tramado.
 */
import { TRANSPARENT, type Rows } from './dsl.ts';

/** Tonos de un material, de más iluminado a más oscuro. La clave es el carácter base. */
export type Ramps = Readonly<
  Record<string, readonly [light: string, base: string, shade: string, deep: string]>
>;

export interface Ball {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** La luz viene de arriba, un poco de la izquierda y de frente. */
const LIGHT = { x: -0.42, y: -0.66, z: 0.62 } as const;
/** Desde cuánta luz empieza cada tono. */
const CUTS = { light: 0.95, base: 0.3, shade: -0.02 } as const;
export type Cuts = Readonly<Record<keyof typeof CUTS, number>>;

/** Sombrea como si la forma fuera una pelota (elipse). `drop(x, y)`: tonos de más (sombra proyectada). */
export function volume(
  rows: Rows,
  ball: Ball,
  ramps: Ramps,
  drop: (x: number, y: number) => number = () => 0,
  cuts: Cuts = CUTS,
): Rows {
  return rows.map((row, y) =>
    [...row]
      .map((ch, x) => {
        const ramp = ramps[ch];
        if (!ramp) return ch;
        const nx = (x + 0.5 - ball.cx) / ball.rx;
        const ny = (y + 0.5 - ball.cy) / ball.ry;
        const len = Math.hypot(nx, ny);
        const k = len > 1 ? 1 / len : 1;
        const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, len * len)));
        const lit = nx * k * LIGHT.x + ny * k * LIGHT.y + nz * LIGHT.z;
        const tone = lit > cuts.light ? 0 : lit > cuts.base ? 1 : lit > cuts.shade ? 2 : 3;
        return ramp[Math.min(3, tone + drop(x, y))] ?? ch;
      })
      .join(''),
  );
}

export interface RimOptions {
  /** De qué lado viene la luz de color. */
  side: 'left' | 'right';
  /** Carácter de la luz. */
  ch: string;
  /** Los que son contorno (no se tiñen). */
  lines: string;
  /** Solo entre estas filas. */
  y0?: number;
  y1?: number;
}

/**
 * Luz de contra: el primer píxel de relleno junto al contorno, del lado del neón, toma su color.
 * Solo donde el borde es empinado (un par de filas seguidas), para que no quede una línea dentada.
 */
export function rimLight(
  rows: Rows,
  { side, ch, lines, y0 = 0, y1 = rows.length }: RimOptions,
): Rows {
  const edge = rows.map((row, y) => {
    if (y < y0 || y >= y1) return -1;
    const n = row.length;
    for (let i = 0; i < n; i++) {
      const x = side === 'left' ? i : n - 1 - i;
      const c = row[x] ?? TRANSPARENT;
      if (c === TRANSPARENT || lines.includes(c)) continue;
      return x;
    }
    return -1;
  });
  return rows.map((row, y) => {
    const x = edge[y] ?? -1;
    if (x < 0) return row;
    const near = [edge[y - 1] ?? -1, edge[y + 1] ?? -1].filter((v) => v >= 0);
    if (!near.some((v) => Math.abs(v - x) <= 1)) return row;
    return row.slice(0, x) + ch + row.slice(x + 1);
  });
}

/**
 * Contorno selectivo: el borde de afuera que mira a la luz (arriba e izquierda) usa un tono oscuro
 * cálido en vez de tinta; abajo y a la derecha queda en tinta y le da peso al dibujo.
 */
export function softOutline(rows: Rows, ink: string, soft: string): Rows {
  const empty = (x: number, y: number) => (rows[y]?.[x] ?? TRANSPARENT) === TRANSPARENT;
  return rows.map((row, y) =>
    [...row]
      .map((ch, x) => (ch === ink && (empty(x, y - 1) || empty(x - 1, y)) ? soft : ch))
      .join(''),
  );
}
