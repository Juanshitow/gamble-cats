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
 *   luz). No gira con ella: así parece pulida. Va sobre los aros de oro, sin tapar los colores.
 * - `roulette_spot`: el destello del foco cuando cae la bola: se enciende el paño entre los rayos. Solo pinta sobre
 *   el fieltro de la mesa, así no tapa las orejas de la rueda, su base ni la baranda.
 */
import type { PaletteName } from '../palette.ts';
import { PixelCanvas } from './canvas.ts';
import { drawn, inkOutline } from './canvasSprite.ts';
import { STD_LEGEND, type Rows, type SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';
import { catMark } from './objectKit.ts';
import { rouletteDealer } from './rouletteDealer.ts';
import { GREEN_LIGHT } from '../backgrounds/light.ts';
import {
  ROULETTE_FELT,
  ROULETTE_GEOM,
  ROULETTE_SPOT,
  ROULETTE_TABLE,
  ROULETTE_TRAY,
} from '../backgrounds/rouletteLayout.ts';
import { rouletteTableBackground } from '../backgrounds/rouletteTable.ts';

const BALL = 7;
const ball = drawn(BALL, BALL, (c) => {
  const mid = (BALL - 1) / 2;
  c.forEach((x, y) => {
    const d = Math.hypot(x - mid, y - mid);
    if (d > 2.9) return;
    // Marfil con brillo arriba a la izquierda (de donde viene la luz) y sombra abajo.
    const light = -(x - mid + (y - mid)) / 2;
    c.set(x, y, d < 1.3 && light > 0.2 ? 'white' : light < -1.2 ? 'fur_cream_0' : 'cream');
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
  /** La sombra del canto y la cabeza de gato del medio. */
  dark: PaletteName;
  mark: PaletteName;
}

const CHIPS: Readonly<Record<string, ChipColors>> = {
  c0: {
    body: 'rare_common',
    notch: 'pastel_blue',
    center: 'white',
    shine: 'white',
    dark: 'grey_2',
    mark: 'teal_2',
  },
  c1: {
    body: 'velvet_3',
    notch: 'white',
    center: 'velvet_2',
    shine: 'pink',
    dark: 'velvet_1',
    mark: 'white',
  },
  c2: {
    body: 'rare_epic',
    notch: 'pastel_lilac',
    center: 'night_3',
    shine: 'pastel_lilac',
    dark: 'plum_2',
    mark: 'white',
  },
  c3: {
    body: 'night_2',
    notch: 'gold_3',
    center: 'night_1',
    shine: 'gold_4',
    dark: 'ink',
    mark: 'gold_3',
  },
  gold: {
    body: 'gold_3',
    notch: 'white',
    center: 'gold_2',
    shine: 'gold_4',
    dark: 'gold_1',
    mark: 'gold_4',
  },
};

const CHIP = 13;
function chip(colors: ChipColors): Rows {
  return drawn(CHIP, CHIP, (c) => {
    const mid = (CHIP - 1) / 2;
    const layer = new PixelCanvas(CHIP, CHIP);
    layer.forEach((x, y) => {
      const d = Math.hypot(x - mid, y - mid);
      if (d > 5.6) return;
      // Canto con cuatro muescas, en sombra abajo a la derecha, y el centro con su cabeza de gato.
      const a = Math.atan2(y - mid, x - mid);
      const notch = d > 3.8 && Math.abs(Math.sin(a * 2)) < 0.36;
      const shaded = x + y > mid * 2 + 5;
      let color: PaletteName = notch ? colors.notch : shaded ? colors.dark : colors.body;
      if (d < 3.9) color = colors.center;
      layer.set(x, y, color);
    });
    layer.stamp(catMark(5, 'm'), { '.': null, m: colors.mark }, 4, 4);
    inkOutline(layer);
    layer.forEach((x, y, color) => c.set(x, y, color));
  });
}

// ---- La caja de fichas de la casa ------------------------------------------------------------------

const { w: TRAY_W, h: TRAY_H, wall: TRAY_WALL } = ROULETTE_TRAY;

/** El fondo de la caja: el borde de atrás y los compartimentos oscuros, con sus divisiones. */
const trayBack = drawn(TRAY_W, TRAY_H, (c) => {
  const layer = new PixelCanvas(TRAY_W, TRAY_H);
  layer.rect(1, 0, TRAY_W - 2, TRAY_WALL + 2, 'fur_orange_0');
  layer.hline(2, 0, TRAY_W - 4, 'fur_orange_1');
  layer.rect(3, 2, TRAY_W - 6, TRAY_WALL, 'velvet_0');
  layer.hline(3, 2, TRAY_W - 6, 'ink');
  for (let i = 1; i < ROULETTE_TRAY.slots.length; i++) {
    const x = Math.round(((ROULETTE_TRAY.slots[i - 1] ?? 0) + (ROULETTE_TRAY.slots[i] ?? 0)) / 2);
    layer.rect(x - 1, 2, 2, TRAY_WALL, 'fur_orange_0');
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
  layer.hline(1, top + 2, TRAY_W - 2, 'fur_orange_2');
  layer.rect(1, top + 5, TRAY_W - 2, 3, 'fur_orange_0');
  layer.hline(1, top, TRAY_W - 2, 'gold_3');
  layer.hline(1, top + 1, TRAY_W - 2, 'gold_2');
  layer.hline(2, top, 8, 'gold_4');
  layer.hline(1, top + h - 2, TRAY_W - 2, 'gold_1');
  layer.hline(1, top + h - 1, TRAY_W - 2, 'velvet_1');
  // La plaquita del medio: una cabeza de gato de oro.
  layer.stamp(catMark(6, 'U'), STD_LEGEND, TRAY_W / 2 - 2, top + 3);
  layer.stamp(catMark(6, 'l'), STD_LEGEND, TRAY_W / 2 - 3, top + 2);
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
        else layer.set(x, y, x % 3 === 1 ? colors.notch : nx > 0.45 ? colors.dark : colors.body);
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
  const { ringInner, spin, floorInner } = ROULETTE_GEOM;
  c.forEach((x, y) => {
    const dx = x + 0.5 - C;
    const dy = y + 0.5 - C;
    const d = Math.hypot(dx, dy);
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    // Reflejos finos que siguen los aros: el de afuera, el del anillo de colores y el del cono.
    const t = 1 - Math.abs(a + 137) / 30;
    if (t < 0) return;
    if (d > spin - 1.6 && d < spin - 0.4) c.set(x, y, t > 0.4 ? 'white' : 'gold_4');
    else if (d > ringInner - 1.5 && d < ringInner - 0.2 && t > 0.2) c.set(x, y, 'white');
    else if (d > floorInner - 2.6 && d < floorInner - 1.2 && t > 0.3) c.set(x, y, 'gold_4');
  });
});

const SPOT = (ROULETTE_SPOT.r + 1) * 2;
const spot = drawn(SPOT, SPOT, (c) => {
  const C = SPOT / 2;
  const table = new PixelCanvas(ROULETTE_TABLE.w, ROULETTE_TABLE.h);
  rouletteTableBackground.draw(table);
  c.forEach((x, y) => {
    if (Math.hypot(x + 0.5 - C, y + 0.5 - C) > ROULETTE_SPOT.r) return;
    const ty = ROULETTE_GEOM.cy - C + y;
    if (ty >= ROULETTE_FELT.y - 1) return;
    const under = table.get(ROULETTE_GEOM.cx - C + x, ty);
    // Un escalón más de luz; los rayos ya encendidos y las sombras quedan como están.
    if (under === 'felt_2' || under === 'felt_lit') c.set(x, y, GREEN_LIGHT[under] ?? under);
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
