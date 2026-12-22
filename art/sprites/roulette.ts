/**
 * Piezas sueltas de la Ruleta (la mesa y la rueda están en art/backgrounds/rouletteTable.ts).
 *
 * - `roulette_ball`: la bola de marfil (7×7). El juego la mueve en enteros alrededor de la rueda.
 * - `roulette_chip`: las fichas que se reparten por el tapete (13×13), una por valor, de la más
 *   chica a la más grande: `c0` blanca · `c1` roja · `c2` violeta · `c3` negra y dorada; y `gold`,
 *   la ficha dorada de la casa (la jugada gratis del Crupier).
 * - `roulette_dealer`: la Gata Ruleta de crupier (art/sprites/rouletteDealer.ts).
 * - `roulette_tray` (64×18): la caja de fichas de la casa, de madera. `back` (el fondo, con sus cuatro
 *   compartimentos) va detrás de las pilas y `front` (el frente con el filete dorado), delante.
 * - `roulette_stack` (11×7): una ficha vista de canto, para las pilas (la caja de la casa y las tuyas).
 *   Apiladas de a 2 px solo se ve el canto de cada una y la cara de la de arriba. Los mismos colores
 *   que las del tapete.
 * - `roulette_glint` (52×52): el brillo fijo de la rueda (arriba a la izquierda, de donde viene la
 *   luz). No gira con ella: así parece pulida.
 * - `roulette_spot`: el halo del foco, más claro, para el destello cuando cae la bola (tramado).
 */
import type { PaletteName } from '../palette.ts';
import { PixelCanvas } from './canvas.ts';
import { drawn, inkOutline } from './canvasSprite.ts';
import type { Rows, SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';
import { rouletteDealer } from './rouletteDealer.ts';
import { ROULETTE_GEOM, ROULETTE_SPOT, ROULETTE_TRAY } from '../backgrounds/rouletteLayout.ts';

const BALL = 7;
const ball = drawn(BALL, BALL, (c) => {
  const mid = (BALL - 1) / 2;
  c.forEach((x, y) => {
    const d = Math.hypot(x - mid, y - mid);
    if (d > 2.9) return;
    // Marfil con brillo arriba a la izquierda (de donde viene la luz) y sombra abajo.
    const light = -(x - mid + (y - mid)) / 2;
    c.set(x, y, d < 1.3 && light > 0.2 ? 'white' : light < -1.2 ? 'grey_2' : 'cream');
  });
  inkOutline(c);
});

interface ChipColors {
  body: PaletteName;
  /** Las cuatro muescas del canto. */
  notch: PaletteName;
  /** El centro, con su brillo. */
  center: PaletteName;
  shine: PaletteName;
}

const CHIPS: Readonly<Record<string, ChipColors>> = {
  c0: { body: 'rare_common', notch: 'pastel_blue', center: 'white', shine: 'white' },
  c1: { body: 'velvet_3', notch: 'white', center: 'velvet_2', shine: 'pink' },
  c2: { body: 'rare_epic', notch: 'pastel_lilac', center: 'night_3', shine: 'pastel_lilac' },
  c3: { body: 'night_2', notch: 'gold_3', center: 'gold_2', shine: 'gold_4' },
  gold: { body: 'gold_3', notch: 'white', center: 'gold_2', shine: 'gold_4' },
};

const CHIP = 13;
function chip(colors: ChipColors): Rows {
  return drawn(CHIP, CHIP, (c) => {
    const mid = (CHIP - 1) / 2;
    const layer = new PixelCanvas(CHIP, CHIP);
    layer.forEach((x, y) => {
      const d = Math.hypot(x - mid, y - mid);
      if (d > 5.6) return;
      // Canto con cuatro muescas, un filete y el centro (con brillo del lado de la luz).
      const a = Math.atan2(y - mid, x - mid);
      const notch = d > 3.8 && Math.abs(Math.sin(a * 2)) < 0.36;
      let color: PaletteName = notch ? colors.notch : colors.body;
      if (d < 3) color = x + y < mid * 2 - 1 ? colors.shine : colors.center;
      else if (d < 3.8) color = colors.notch;
      layer.set(x, y, color);
    });
    inkOutline(layer);
    layer.forEach((x, y, color) => c.set(x, y, color));
  });
}

// ---- La caja de fichas de la casa ------------------------------------------------------------------

const { w: TRAY_W, h: TRAY_H, wall: TRAY_WALL } = ROULETTE_TRAY;

/** El fondo de la caja: el borde de atrás y los compartimentos oscuros, con sus divisiones. */
const trayBack = drawn(TRAY_W, TRAY_H, (c) => {
  const layer = new PixelCanvas(TRAY_W, TRAY_H);
  layer.rect(1, 0, TRAY_W - 2, TRAY_WALL + 2, 'gold_1');
  layer.hline(2, 0, TRAY_W - 4, 'fur_orange_1');
  layer.rect(3, 2, TRAY_W - 6, TRAY_WALL, 'night_1');
  layer.hline(3, 2, TRAY_W - 6, 'ink');
  for (let i = 1; i < ROULETTE_TRAY.slots.length; i++) {
    const x = Math.round(((ROULETTE_TRAY.slots[i - 1] ?? 0) + (ROULETTE_TRAY.slots[i] ?? 0)) / 2);
    layer.rect(x - 1, 2, 2, TRAY_WALL, 'gold_1');
    layer.set(x - 1, 2, 'fur_orange_1');
  }
  inkOutline(layer);
  layer.forEach((x, y, color) => c.set(x, y, color));
});

/** El frente: madera con el filete dorado arriba, una plaquita al medio y sombra abajo. */
const trayFront = drawn(TRAY_W, TRAY_H, (c) => {
  const layer = new PixelCanvas(TRAY_W, TRAY_H);
  const top = TRAY_WALL;
  const h = TRAY_H - top - 1;
  layer.rect(1, top, TRAY_W - 2, h, 'fur_orange_1');
  // Una veta suave a lo largo (tramada, no a cuadros).
  for (let x = 3; x < TRAY_W - 3; x++) if (x % 3 !== 0) layer.set(x, top + 5, 'gold_1');
  layer.hline(1, top, TRAY_W - 2, 'gold_3');
  layer.hline(1, top + 1, TRAY_W - 2, 'gold_2');
  layer.hline(2, top, 8, 'gold_4');
  layer.hline(1, top + h - 2, TRAY_W - 2, 'gold_1');
  layer.hline(1, top + h - 1, TRAY_W - 2, 'velvet_1');
  // La plaquita dorada del medio.
  const px = Math.floor(TRAY_W / 2) - 4;
  layer.rect(px, top + 3, 8, 4, 'gold_2');
  layer.hline(px, top + 3, 8, 'gold_3');
  layer.set(px + 1, top + 3, 'gold_4');
  layer.hline(px, top + 6, 8, 'gold_1');
  for (const [x, y] of [
    [1, top],
    [TRAY_W - 2, top],
    [1, top + h - 1],
    [TRAY_W - 2, top + h - 1],
  ] as const)
    layer.set(x, y, null);
  inkOutline(layer);
  layer.forEach((x, y, color) => c.set(x, y, color));
});

/** Una ficha de canto: la cara (elipse aplastada) y el canto con sus muescas. */
const STACK = { w: 11, h: 7 };
function stackChip(colors: ChipColors): Rows {
  return drawn(STACK.w, STACK.h, (c) => {
    const layer = new PixelCanvas(STACK.w, STACK.h);
    for (let x = 1; x < STACK.w - 1; x++) {
      for (let y = 1; y < STACK.h - 1; y++) {
        const nx = (x + 0.5 - STACK.w / 2) / 4.6;
        const face = nx * nx + ((y + 0.5 - 2.4) / 1.5) ** 2 <= 1;
        const side = y >= 3 && Math.abs(nx) <= 1;
        if (!face && !side) continue;
        if (face && y < 3) layer.set(x, y, x < 4 ? colors.shine : colors.center);
        else layer.set(x, y, x % 3 === 1 ? colors.notch : colors.body);
      }
    }
    inkOutline(layer);
    layer.forEach((x, y, color) => c.set(x, y, color));
  });
}

// ---- El brillo de la rueda ---------------------------------------------------------------------------

const GLINT = 52;
const glint = drawn(GLINT, GLINT, (c) => {
  const C = ROULETTE_GEOM.spin + 1;
  const { ringInner, spin, cone } = ROULETTE_GEOM;
  c.forEach((x, y) => {
    const dx = x + 0.5 - C;
    const dy = y + 0.5 - C;
    const d = Math.hypot(dx, dy);
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    // Un reflejo en el anillo de colores, más fuerte en el medio del arco.
    const t = 1 - Math.abs(a + 137) / 24;
    if (d > ringInner + 1.5 && d < spin - 1.5 && t > 0) {
      if (t > 0.55) c.set(x, y, (x + y) % 2 === 0 ? 'white' : 'gold_4');
      else if ((x + y) % 2 === 0 && (t > 0.25 || (x * 3 + y) % 4 === 0)) c.set(x, y, 'gold_4');
    }
    // Y otro en el cono de madera.
    const h = Math.hypot(dx + cone * 0.42, dy + cone * 0.42);
    if (h < 2.2) c.set(x, y, 'gold_4');
    else if (h < 4.5 && (x + y) % 2 === 0) c.set(x, y, 'fur_orange_2');
  });
});

const SPOT = (ROULETTE_SPOT.r + 1) * 2;
const spot = drawn(SPOT, SPOT, (c) => {
  const C = SPOT / 2;
  c.forEach((x, y) => {
    const d = Math.hypot(x + 0.5 - C, y + 0.5 - C);
    if (d < ROULETTE_GEOM.bowl + 1 || d > ROULETTE_SPOT.r) return;
    // Más denso cerca de la rueda y nada en el borde de afuera.
    const t = (ROULETTE_SPOT.r - d) / (ROULETTE_SPOT.r - ROULETTE_GEOM.bowl);
    if ((x + y) % 2 === 0 && (t > 0.5 || (x * 3 + y * 5) % 4 === 0)) c.set(x, y, 'felt_3');
  });
});

export const ROULETTE_SPRITES: readonly SpriteDef[] = [
  canvasSprite('roulette_spot', [SPOT, SPOT], { default: still(spot) }),
  rouletteDealer,
  canvasSprite('roulette_tray', [TRAY_W, TRAY_H], {
    back: still(trayBack),
    front: still(trayFront),
  }),
  canvasSprite(
    'roulette_stack',
    [STACK.w, STACK.h],
    Object.fromEntries(
      Object.entries(CHIPS).map(([state, colors]) => [state, still(stackChip(colors))]),
    ),
  ),
  canvasSprite('roulette_glint', [GLINT, GLINT], { default: still(glint) }),
  canvasSprite('roulette_ball', [BALL, BALL], { default: still(ball) }),
  canvasSprite(
    'roulette_chip',
    [CHIP, CHIP],
    Object.fromEntries(
      Object.entries(CHIPS).map(([state, colors]) => [state, still(chip(colors))]),
    ),
  ),
];
