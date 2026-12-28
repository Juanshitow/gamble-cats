/**
 * Para los gatos grandes de las mesas (la Gata Ruleta y el Crupier): dibujar por partes con volumen. Cada parte es una
 * superficie (`Surface`: hacia dónde mira la piel en cada píxel), así la luz de arriba a la izquierda la sombrea sola,
 * con los tonos de su pelo o su tela (`Ramp`). `part` le pone el contorno y la pega sobre lo que ya está.
 */
import type { PaletteName } from '../palette.ts';
import { PixelCanvas } from './canvas.ts';
import { STD_LEGEND } from './dsl.ts';
import { catMark } from './objectKit.ts';

export type P = readonly [x: number, y: number];
export type Disc = readonly [x: number, y: number, r: number];
export type Normal = readonly [x: number, y: number, z: number];
/** El rectángulo que ocupa una superficie: afuera no hay nada, así que no hace falta mirar. */
type Box = readonly [x0: number, y0: number, x1: number, y1: number];
/** Hacia dónde mira la piel en un punto, o `null` si ahí no hay nada. */
export type Surface = ((x: number, y: number) => Normal | null) & { box?: Box };
/** Luz, base, sombra y sombra profunda. */
export type Ramp = readonly [PaletteName, PaletteName, PaletteName, PaletteName];

// ---- Superficies y luz -----------------------------------------------------------------------------

/** Un tubo que pasa suave por `points`: una fila de pelotas pegadas (colas, patas y también el lomo). */
export function tube(points: readonly Disc[]): Surface {
  const at = (i: number): Disc => points[Math.max(0, Math.min(points.length - 1, i))] ?? [0, 0, 0];
  const balls = points.slice(1).flatMap((b, i) => {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), b, at(i + 2)];
    const steps = Math.max(2, Math.ceil(Math.hypot(b[0] - p1[0], b[1] - p1[1]) * 1.5));
    // Curva de Catmull-Rom: pasa por cada punto sin codos.
    const curve = (t: number, k: 0 | 1 | 2): number =>
      0.5 *
      (2 * p1[k] +
        (p2[k] - p0[k]) * t +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
        (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
    return Array.from({ length: steps + 1 }, (_, s): Disc => {
      const t = s / steps;
      return [curve(t, 0), curve(t, 1), curve(t, 2)];
    });
  });
  // El rectángulo que ocupa: afuera no hace falta mirar pelota por pelota.
  const x0 = Math.min(...balls.map(([cx, , r]) => cx - r));
  const x1 = Math.max(...balls.map(([cx, , r]) => cx + r));
  const y0 = Math.min(...balls.map(([, cy, r]) => cy - r));
  const y1 = Math.max(...balls.map(([, cy, r]) => cy + r));
  const surface: Surface = (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return null;
    let best = -1;
    let normal: Normal | null = null;
    for (const [cx, cy, r] of balls) {
      const [dx, dy] = [x - cx, y - cy];
      const h2 = r * r - dx * dx - dy * dy;
      if (h2 < 0) continue;
      const h = Math.sqrt(h2);
      if (h > best) [best, normal] = [h, [dx / r, dy / r, h / r]];
    }
    return normal;
  };
  surface.box = [x0, y0, x1, y1];
  return surface;
}

/** Un óvalo con volumen; `n` > 2 lo hace más cuadrado. */
export function dome(cx: number, cy: number, rx: number, ry: number, n = 2): Surface {
  const surface: Surface = (x, y) => {
    const [u, v] = [(x - cx) / rx, (y - cy) / ry];
    if (Math.abs(u) ** n + Math.abs(v) ** n > 1) return null;
    const len = Math.max(1, Math.hypot(u, v));
    return [u / len, v / len, Math.sqrt(Math.max(0, 1 - (u * u + v * v) / (len * len)))];
  };
  surface.box = [cx - rx, cy - ry, cx + rx, cy + ry];
  return surface;
}

/** Un triángulo (orejas y mechones), con el volumen de una pelota centrada en él. */
export function triangle(a: P, b: P, c: P): Surface {
  const side = (p: P, q: P, x: number, y: number): number =>
    (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
  const mid: P = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
  const r = Math.max(...[a, b, c].map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1])));
  return (x, y) => {
    const d = [side(a, b, x, y), side(b, c, x, y), side(c, a, x, y)];
    if (d.some((v) => v < 0) && d.some((v) => v > 0)) return null;
    const [u, v] = [(x - mid[0]) / r, (y - mid[1]) / r];
    return [u, v, Math.sqrt(Math.max(0, 1 - u * u - v * v))];
  };
}

export interface Skin {
  ramp: Ramp | ((x: number, y: number) => Ramp);
  /** Tonos de más donde otra parte le hace sombra. */
  drop?: (x: number, y: number) => number;
  /** El filo de neón: qué color toma el borde a la izquierda y a la derecha, y sobre qué pelo. */
  neon?: { left: PaletteName; right: PaletteName; on: Ramp };
  /** Desde cuánta luz empiezan la base y la sombra. */
  cuts?: readonly [base: number, shade: number];
}

export function paint(
  p: PixelCanvas,
  surface: Surface,
  { ramp, drop, neon, cuts = [0.2, -0.22] }: Skin,
): void {
  const [x0, y0, x1, y1] = surface.box ?? [0, 0, p.width, p.height];
  const each = (px: number, py: number): void => {
    const [x, y] = [px + 0.5, py + 0.5];
    const n = surface(x, y);
    if (!n) return;
    const lit = -n[0] * 0.42 - n[1] * 0.66 + n[2] * 0.62;
    const tone = (lit > 0.93 ? 0 : lit > cuts[0] ? 1 : lit > cuts[1] ? 2 : 3) + (drop?.(x, y) ?? 0);
    const tones = typeof ramp === 'function' ? ramp(x, y) : ramp;
    let color = tones[Math.min(3, tone)] ?? tones[3];
    if (neon && tones === neon.on && n[0] < -0.965) color = neon.left;
    if (neon && tones === neon.on && n[0] > 0.96) color = neon.right;
    p.set(px, py, color);
  };
  const [right, bottom] = [
    Math.min(p.width, Math.ceil(x1) + 1),
    Math.min(p.height, Math.ceil(y1) + 1),
  ];
  for (let py = Math.max(0, Math.floor(y0) - 1); py < bottom; py++)
    for (let px = Math.max(0, Math.floor(x0) - 1); px < right; px++) each(px, py);
}

/**
 * Dibuja una parte en un lienzo aparte, le pone su contorno y la pega. Hacia afuera el contorno es oscuro (cálido
 * del lado de la luz, tinta del otro); sobre el propio cuerpo, con `fold`, es un pliegue más claro. `skip`: dónde
 * no lleva contorno, porque ahí la parte sale del cuerpo y se funde con él.
 */
export interface Edge {
  fold?: PaletteName;
  skip?: (x: number, y: number) => boolean;
}

export function part(
  c: PixelCanvas,
  draw: (p: PixelCanvas) => void,
  { fold, skip }: Edge = {},
): void {
  const p = new PixelCanvas(c.width, c.height);
  draw(p);
  p.forEach((x, y, color) => {
    if (color !== null) {
      c.set(x, y, color);
      return;
    }
    const lightSide = p.get(x + 1, y) ?? p.get(x, y + 1);
    const darkSide = p.get(x - 1, y) ?? p.get(x, y - 1);
    if (lightSide === null && darkSide === null) return;
    if (skip?.(x + 0.5, y + 0.5)) return;
    if (fold && c.get(x, y) !== null) c.set(x, y, fold);
    else c.set(x, y, lightSide !== null ? 'line_warm' : 'ink');
  });
}

/** El neón del salón: celeste de un lado y rosa del otro. */
const NEON = { left: 'rare_special', right: 'rare_mythic' } as const;

/**
 * El filo de neón en los bordes empinados: 1 px, celeste a la izquierda y rosa a la derecha. `cx`: el centro del gato.
 * Va dentro de `part`, antes de que le ponga el contorno.
 */
export function neonEdge(p: PixelCanvas, cx: number): void {
  const edges: [number, number, PaletteName][] = [];
  p.forEach((x, y, color) => {
    if (color === null) return;
    const side = x < cx ? -1 : 1;
    if (p.get(x + side, y) !== null) return;
    // Empinado: arriba y abajo el borde sigue en la misma columna o, a lo sumo, un escalón más adentro.
    const goes = (dy: number): boolean => {
      const inner = p.get(x - side, y + dy) !== null && p.get(x - side, y + dy * 2) !== null;
      return p.get(x, y + dy) !== null || inner;
    };
    if (goes(-1) && goes(1)) edges.push([x, y, side < 0 ? NEON.left : NEON.right]);
  });
  for (const [x, y, color] of edges) p.set(x, y, color);
}

/** Cuánto baja cada pelo sobre la sombra (px), columna por columna. */
const HAIRS = [0, 1, 3, 2, 0, 2, 1] as const;

/** Borde de pelo entre la luz y la sombra: en vez de una línea lisa, puntitas que bajan. */
export function furEdge(p: PixelCanvas, ramp: Ramp): void {
  const tips: [number, number, PaletteName][] = [];
  p.forEach((x, y, color) => {
    if (color === null) return;
    const [here, below] = [ramp.lastIndexOf(color), p.get(x, y + 1)];
    if (here < 0 || below === null || ramp.lastIndexOf(below) <= here) return;
    const len = HAIRS[((x % HAIRS.length) + HAIRS.length) % HAIRS.length] ?? 0;
    for (let k = 1; k <= len; k++) if (p.get(x, y + k) === below) tips.push([x, y + k, color]);
  });
  for (const [x, y, color] of tips) p.set(x, y, color);
}

/** Una línea de 1 px. `under`: el color sobre el pelo, si la línea sale de la gata. */
export function line(c: PixelCanvas, a: P, b: P, color: PaletteName, under = color): void {
  const steps = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const [x, y] = [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t)];
    c.set(x, y, c.get(x, y) === null ? color : under);
  }
}

/** Un moño de gala (`tones`: brillo, luz, base y sombra); el nudo es una cabecita de gato de oro. */
export function bowTie(
  c: PixelCanvas,
  cx: number,
  cy: number,
  [shine, light, base, deep]: Ramp = ['pink', 'velvet_3', 'velvet_2', 'velvet_1'],
  wing = 17,
): void {
  part(c, (p) => {
    for (const side of [-1, 1] as const) {
      for (let i = 0; i < wing; i++) {
        const half = Math.round(4 + i * 0.42 - (i > wing - 3 ? (i - wing + 3) * 1.5 : 0));
        const x = side < 0 ? cx - 4 - i : cx + 3 + i;
        for (let dy = -half; dy <= half; dy++) {
          const fold = Math.abs(dy) < 2 && i < 9;
          const dark = dy > half * 0.35 || (side > 0 && i > 12);
          p.set(x, cy + dy, fold ? deep : dark ? base : light);
        }
        if (i > 3 && i < wing - 4) p.set(x, cy - half + 1, shine);
      }
    }
  });
  part(c, (p) => p.stamp(catMark(6, 'y'), STD_LEGEND, cx - 3, cy - 3));
  part(c, (p) => {
    p.ellipse(cx, cy + 0.5, 5.5, 4.5, 'gold_3');
    p.hline(cx - 3, cy - 3, 5, 'gold_4');
    p.hline(cx - 4, cy + 3, 8, 'gold_2');
    p.hline(cx - 3, cy + 4, 6, 'gold_1');
    for (const k of [-5, 3]) p.rect(cx + k, cy - 5, 2, 3, 'gold_4');
  });
  c.rect(cx - 3, cy, 1, 2, 'gold_0');
  c.rect(cx + 2, cy, 1, 2, 'gold_0');
  c.set(cx - 1, cy + 2, 'velvet_3');
  c.set(cx, cy + 2, 'velvet_3');
}
