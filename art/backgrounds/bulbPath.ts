/** Por dónde van las bombitas de las mesas grandes del casino. */
import type { Point } from './casinoLayout.ts';

/**
 * Las bombitas alrededor de la baranda de una mesa de `w`×`h` con esquinas de radio `r` (la esquina
 * de cada una), en orden: así "corren". Las usan la mesa de Dados y la de Ruleta.
 */
export function bulbsAround(w0: number, h0: number, r0: number, count: number): Point[] {
  const inset = 6;
  const w = w0 - inset * 2;
  const h = h0 - inset * 2;
  const r = r0 - inset + 2;
  const arc = (Math.PI / 2) * r;
  const sides = [w - r * 2, h - r * 2, w - r * 2, h - r * 2];
  const total = sides.reduce((a, b) => a + b, 0) + arc * 4;
  // Recorre el borde (recto, esquina, recto…) y deja una bombita cada total / count.
  const at = (d: number): Point => {
    let left = d;
    const corners: [number, number, number][] = [
      [w - r, r, -90],
      [w - r, h - r, 0],
      [r, h - r, 90],
      [r, r, 180],
    ];
    const starts: Point[] = [
      { x: r, y: 0 },
      { x: w, y: r },
      { x: w - r, y: h },
      { x: 0, y: h - r },
    ];
    const dirs: [number, number][] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ];
    for (let i = 0; i < 4; i++) {
      const side = sides[i] ?? 0;
      const [dx, dy] = dirs[i] ?? [0, 0];
      const from = starts[i] ?? { x: 0, y: 0 };
      if (left < side) return { x: from.x + dx * left, y: from.y + dy * left };
      left -= side;
      const [cx, cy, deg] = corners[i] ?? [0, 0, 0];
      if (left < arc) {
        const a = ((deg + (left / arc) * 90) * Math.PI) / 180;
        return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
      }
      left -= arc;
    }
    return starts[0] ?? { x: 0, y: 0 };
  };
  return Array.from({ length: count }, (_, i) => {
    const p = at((i * total) / count);
    return { x: Math.round(inset + p.x - 2), y: Math.round(inset + p.y - 2) };
  });
}
