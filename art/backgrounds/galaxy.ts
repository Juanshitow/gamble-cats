/**
 * Galaxia (640×360): el fondo en que se convierte el casino durante una revelación Cósmica
 * (GDD §9.2). Cielo negro con nebulosas tramadas, galaxias espirales y estrellas.
 *
 * Nada de transparencias parciales: para que "aparezca" de a poco, el juego le hace al cargar dos
 * copias tramadas (1 de cada 4 píxeles y 1 de cada 2) y las muestra antes de la completa.
 */
import { createRng, type Rng } from '../../src/core/rng.ts';
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { SCREEN } from './casinoLayout.ts';

const W = SCREEN.width;
const H = SCREEN.height;
/** Semilla fija: el fondo sale igual en cada `npm run art`. */
const SEED = 0x6a1a;

function drawSky(c: PixelCanvas): void {
  c.fill('ink');
  // Franja central un poco más clara (la "vía láctea"), en diagonal.
  for (let i = 0; i < 6; i++) {
    for (let y = 0; y < H; y++) {
      const cx = W * 0.15 + y * 1.1 + i * 30;
      c.dither(Math.round(cx), y, 30, 1, 'ink', 'night_1', 8 - Math.abs(i - 2.5) * 2);
    }
  }
}

interface Cloud {
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: PaletteName;
}

/** Nebulosas: capas de elipses tramadas, más densas en el centro. */
function drawNebulas(c: PixelCanvas, rng: Rng): void {
  const clouds: Cloud[] = [
    { x: 110, y: 80, rx: 120, ry: 60, color: 'night_2' },
    { x: 540, y: 290, rx: 140, ry: 70, color: 'night_2' },
    { x: 90, y: 90, rx: 70, ry: 34, color: 'rare_epic' },
    { x: 150, y: 60, rx: 40, ry: 22, color: 'rare_mythic' },
    { x: 560, y: 280, rx: 80, ry: 40, color: 'rare_epic' },
    { x: 500, y: 300, rx: 40, ry: 20, color: 'rare_special' },
    { x: 330, y: 330, rx: 90, ry: 26, color: 'night_3' },
    { x: 470, y: 60, rx: 60, ry: 26, color: 'night_3' },
  ];
  // Cada nube son muchos "copos" tramados que se superponen: más densa donde se juntan.
  for (const cl of clouds) {
    for (let k = 0; k < 14; k++) {
      const a = rng.next() * Math.PI * 2;
      const d = Math.sqrt(rng.next());
      const x = cl.x + Math.cos(a) * d * cl.rx * 0.8;
      const y = cl.y + Math.sin(a) * d * cl.ry * 0.8;
      const r = (0.25 + rng.next() * 0.35) * cl.rx;
      c.ditherEllipse(x, y, r, r * (cl.ry / cl.rx), cl.color, 1 + rng.int(0, 2));
    }
  }
}

/** Galaxia espiral chiquita: núcleo brillante y dos brazos tramados. */
function drawSpiral(c: PixelCanvas, cx: number, cy: number, r: number, tint: PaletteName): void {
  for (let arm = 0; arm < 2; arm++) {
    for (let t = 0; t < 1; t += 0.004) {
      const a = arm * Math.PI + t * Math.PI * 2.4;
      const rr = r * t;
      const x = Math.round(cx + Math.cos(a) * rr * 1.6);
      const y = Math.round(cy + Math.sin(a) * rr * 0.7);
      if ((x + y) % 2 === 0) c.set(x, y, t < 0.45 ? 'cream' : tint);
      if (t < 0.6 && (x + y + 1) % 4 === 0) c.set(x + 1, y, tint);
    }
  }
  c.ellipse(cx, cy, 3, 2, 'white');
  c.ellipse(cx, cy, 5, 3, 'gold_4');
  c.ellipse(cx, cy, 2, 1, 'white');
}

/** Estrella grande de 4 puntas. */
function drawBigStar(c: PixelCanvas, x: number, y: number, color: PaletteName): void {
  c.set(x, y, 'white');
  for (let d = 1; d <= 2; d++) {
    c.set(x - d, y, color);
    c.set(x + d, y, color);
    c.set(x, y - d, color);
    c.set(x, y + d, color);
  }
}

function drawStars(c: PixelCanvas, rng: Rng): void {
  const small: readonly PaletteName[] = ['white', 'cream', 'gold_4', 'rare_special', 'rare_common'];
  for (let i = 0; i < 420; i++) c.set(rng.int(0, W - 1), rng.int(0, H - 1), rng.pick(small));
  const big: readonly PaletteName[] = ['gold_4', 'rare_special', 'pink', 'rare_common'];
  for (let i = 0; i < 26; i++) drawBigStar(c, rng.int(4, W - 5), rng.int(4, H - 5), rng.pick(big));
}

function drawGalaxy(c: PixelCanvas): void {
  const rng = createRng(SEED);
  drawSky(c);
  drawNebulas(c, rng);
  drawSpiral(c, 520, 70, 34, 'rare_special');
  drawSpiral(c, 96, 290, 28, 'rare_mythic');
  drawSpiral(c, 600, 200, 14, 'rare_epic');
  drawStars(c, rng);
}

export const galaxyBackground = defineBackground({
  id: 'bg_galaxy',
  size: [W, H],
  draw: drawGalaxy,
});
