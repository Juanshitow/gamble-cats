/**
 * Piezas sueltas de la Ruleta (la mesa y la rueda están en art/backgrounds/rouletteTable.ts).
 *
 * - `roulette_ball`: la bola de marfil (7×7). El juego la mueve en enteros alrededor de la rueda.
 * - `roulette_chip`: las fichas que se reparten por el tapete (13×13), una por valor, de la más
 *   chica a la más grande: `c0` blanca · `c1` roja · `c2` violeta · `c3` negra y dorada; y `gold`,
 *   la ficha dorada de la casa (la jugada gratis del Crupier).
 */
import type { PaletteName } from '../palette.ts';
import { PixelCanvas } from './canvas.ts';
import { drawn, inkOutline } from './canvasSprite.ts';
import type { Rows, SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';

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

export const ROULETTE_SPRITES: readonly SpriteDef[] = [
  canvasSprite('roulette_ball', [BALL, BALL], { default: still(ball) }),
  canvasSprite(
    'roulette_chip',
    [CHIP, CHIP],
    Object.fromEntries(
      Object.entries(CHIPS).map(([state, colors]) => [state, still(chip(colors))]),
    ),
  ),
];
