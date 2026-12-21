/**
 * Piezas sueltas de la Ruleta grande (la mesa y la rueda están en art/backgrounds/rouletteTable.ts).
 *
 * - `roulette_ball`: la bola de marfil (5×5). El juego la mueve en enteros alrededor de la rueda.
 * - `roulette_chip`: la ficha que marca en el tapete a qué apostaste (11×11).
 */
import { PixelCanvas } from './canvas.ts';
import { drawn, inkOutline } from './canvasSprite.ts';
import type { SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';

const ball = drawn(5, 5, (c) => {
  c.rect(1, 1, 3, 3, 'cream');
  c.set(1, 1, 'white');
  c.set(2, 1, 'white');
  c.set(3, 3, 'grey_2');
  inkOutline(c);
});

const CHIP = 11;
const chip = drawn(CHIP, CHIP, (c) => {
  const mid = (CHIP - 1) / 2;
  const layer = new PixelCanvas(CHIP, CHIP);
  layer.forEach((x, y) => {
    const d = Math.hypot(x - mid, y - mid);
    if (d > 4.6) return;
    // Canto naranja con cuatro muescas blancas y el centro dorado.
    const a = Math.atan2(y - mid, x - mid);
    const notch = d > 3 && Math.abs(Math.sin(a * 2)) < 0.38;
    let color: 'neon_orange' | 'white' | 'gold_3' | 'gold_4' | 'gold_2' = notch
      ? 'white'
      : 'neon_orange';
    if (d < 2.4) color = x + y < mid * 2 ? 'gold_4' : 'gold_3';
    else if (d < 3) color = 'gold_2';
    layer.set(x, y, color);
  });
  inkOutline(layer);
  layer.forEach((x, y, color) => c.set(x, y, color));
});

export const ROULETTE_SPRITES: readonly SpriteDef[] = [
  canvasSprite('roulette_ball', [5, 5], { default: still(ball) }),
  canvasSprite('roulette_chip', [CHIP, CHIP], { default: still(chip) }),
];
