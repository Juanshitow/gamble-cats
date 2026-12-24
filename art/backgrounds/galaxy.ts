/**
 * Galaxia (640×360): el fondo en que se convierte el casino durante una revelación Cósmica (GDD §9.2). El mismo cielo déco
 * del Árbol Cósmico (`sky.ts`), más grande y más loco: una galaxia espiral de fondo con rayos, cuatro constelaciones de
 * gatos, la luna, el planeta con orejas y un mar de nubes en abanico.
 *
 * Nada de transparencias parciales: para que "aparezca" de a poco, el juego le hace al cargar dos
 * copias tramadas (1 de cada 4 píxeles y 1 de cada 2) y las muestra antes de la completa.
 */
import { createRng } from '../../src/core/rng.ts';
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { SCREEN } from './casinoLayout.ts';
import {
  brighten,
  cloudBank,
  constellation,
  drawRays,
  drawStars,
  moonCat,
  planetCat,
  star,
} from './sky.ts';

const W = SCREEN.width;
const H = SCREEN.height;
/** Semilla fija: el fondo sale igual en cada `npm run art`. */
const SEED = 0x6a1a;
/** El centro de la galaxia: donde se revela el gato. */
const CENTER = { x: W / 2, y: H / 2 - 8 };

/** Los brazos de la galaxia: dos espirales anchas que se afinan hacia afuera, llenas de estrellas. */
function drawArms(c: PixelCanvas): void {
  const { x: cx, y: cy } = CENTER;
  brighten(c, [0, 0, W, H], (x, y) => {
    const [dx, dy] = [(x - cx) / 1.7, y - cy];
    const d = Math.hypot(dx, dy);
    // El corazón, bien brillante.
    if (d < 34) return 3.4 * (1 - d / 46);
    if (d > 175) return 0;
    // Una espiral logarítmica: el ángulo del brazo gira con la distancia.
    const phase = (Math.atan2(dy, dx) - Math.log(d / 20) * 1.9) / Math.PI;
    const off = Math.abs((((phase % 1) + 1.5) % 1) - 0.5) * 2;
    const arm = 1 - off / (0.62 - d / 420);
    return Math.max(0, arm) * 2.2 * (1 - d / 190);
  });
}

function drawGalaxy(c: PixelCanvas): void {
  const { x: cx, y: cy } = CENTER;
  drawRays(c, W, H, CENTER, 52, (d) => 0.2 + 2.9 * Math.max(0, 1 - d / 260) ** 1.4);
  drawArms(c);
  constellation(c, 'sitting', 92, 200, { scale: 1.35 });
  constellation(c, 'stretching', 500, 66, { scale: 1.35 });
  constellation(c, 'loaf', 214, 62, { scale: 1.2 });
  constellation(c, 'lucky', 548, 214, { scale: 1.35, flip: true });
  moonCat(c, 74, 78, 34);
  planetCat(c, 590, 118, 22);
  // Cometas: una cabeza brillante y su estela.
  const tail: readonly PaletteName[] = ['white', 'pastel_blue', 'rare_special', 'teal_2', 'teal_1'];
  for (const [x, y] of [
    [386, 40],
    [168, 268],
    [452, 292],
  ] as const) {
    for (let i = 34; i > 0; i--) {
      const color = tail[Math.floor(i / 7)] ?? 'teal_1';
      c.rect(x + i, y - Math.round(i * 0.5), 1, i < 12 ? 2 : 1, color);
    }
    star(c, x, y, 3);
  }
  drawStars(c, createRng(SEED), 210, W, H, (x, y) => Math.hypot(x - cx, y - cy) > 60);
  cloudBank(c, W, H, (x) => H - 26 - 62 * (Math.abs(x - cx) / cx) ** 2.4, 30);
}

export const galaxyBackground = defineBackground({
  id: 'bg_galaxy',
  size: [W, H],
  draw: drawGalaxy,
});
