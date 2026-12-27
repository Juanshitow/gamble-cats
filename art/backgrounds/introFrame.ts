/**
 * El marco de las páginas de la intro (`bg_intro_frame`): listón de oro alrededor, un abanico en cada esquina y la franja
 * de abajo, donde se escribe el texto. Va encima de la ilustración y de lo que se mueve en ella (la lluvia no lo moja).
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND } from '../sprites/dsl.ts';
import { catMark } from '../sprites/objectKit.ts';
import { dome, paint, part } from '../sprites/sculpt.ts';
import { SCREEN } from './casinoLayout.ts';
import { INTRO_ART } from './introLayout.ts';

const { width: W, height: H } = SCREEN;
/** Donde la franja del texto se encuentra con la ilustración. */
const BAND = INTRO_ART.h;

const LINES: readonly PaletteName[] = ['ink', 'gold_1', 'gold_3', 'gold_2', 'gold_1', 'ink'];

/** Un cuarto de abanico déco metido en una esquina; `dx` y `dy` dicen hacia dónde se abre. */
function cornerFan(
  c: PixelCanvas,
  x0: number,
  y0: number,
  dx: 1 | -1,
  dy: 1 | -1,
  r: number,
): void {
  const rings: readonly PaletteName[] = ['gold_3', 'velvet_2', 'gold_2', 'velvet_1', 'gold_1'];
  for (let j = 0; j <= r; j++)
    for (let i = 0; i <= r; i++) {
      const d = Math.hypot(i + 0.5, j + 0.5);
      if (d > r) continue;
      const color = d > r - 1.2 ? 'ink' : d > r - 2.6 ? 'gold_3' : rings[Math.floor(d / 3.2)];
      c.set(x0 + dx * i, y0 + dy * j, color ?? 'velvet_1');
    }
}

function drawBand(c: PixelCanvas): void {
  c.rect(6, BAND, W - 12, H - BAND - 6, 'night_1');
  // Papel tapiz apenas marcado: rombos.
  for (let y = BAND + 6; y < H - 6; y++)
    for (let x = 6; x < W - 6; x++) {
      const [u, v] = [(((x - W / 2) % 16) + 16) % 16, (y - BAND) % 16];
      if (Math.abs(u - 8) + Math.abs(v - 8) === 8) c.set(x, y, 'night_2');
    }
  // El centro liso, para que el texto se lea.
  c.rect(60, BAND + 6, W - 120, H - BAND - 12, 'night_1');
  LINES.forEach((color, i) => c.hline(i, BAND - 1 + i, W - i * 2, color));
}

export const introFrame = defineBackground({
  id: 'bg_intro_frame',
  size: [W, H],
  transparent: true,
  draw(c) {
    drawBand(c);
    for (const [x, y, dx, dy, r] of [
      [6, 6, 1, 1, 17],
      [W - 7, 6, -1, 1, 17],
      [6, H - 7, 1, -1, 17],
      [W - 7, H - 7, -1, -1, 17],
    ] as const)
      cornerFan(c, x, y, dx, dy, r);
    LINES.forEach((color, i) => {
      c.hline(i, i, W - i * 2, color);
      c.hline(i, H - 1 - i, W - i * 2, color);
      c.vline(i, i, H - i * 2, color);
      c.vline(W - 1 - i, i, H - i * 2, color);
    });
    // El medallón de la casa, montado sobre el listón.
    const [cx, cy] = [W / 2, BAND + 2];
    part(c, (p) =>
      paint(p, dome(cx, cy, 10, 10), { ramp: ['gold_4', 'gold_3', 'gold_2', 'gold_1'] }),
    );
    c.ellipse(cx, cy, 7, 7, 'gold_1');
    c.ellipse(cx, cy, 6.2, 6.2, 'velvet_1');
    c.stamp(catMark(6, 'y'), STD_LEGEND, cx - 3, cy - 3);
  },
});
