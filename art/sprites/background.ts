/** Piezas animadas que van encima del fondo del casino. */
import { art, blank, defineSprite, overlay, type Rows } from './dsl.ts';

// Cara y collar de cada tragamonedas (44×28, encima del fondo): los ojos encendidos y las 9 bombillas
// alternadas. De vez en cuando la máquina parpadea.
const eyeLit = art`
  .yllly.
  yllkllY
  yllkllY
  yllkllY
  .yYkYY.
`;
const eyeShut = art`
  .YYYYY.
  YYYYYYY
  YYYYYYY
  kkkkkkk
  .UUUUU.
`;

function machineFace(phase: number, shut: boolean): Rows {
  const eye = shut ? eyeShut : eyeLit;
  let r = overlay(blank(44, 28), eye, 9, 6);
  r = overlay(r, eye, 28, 6);
  for (let i = phase; i < 9; i += 2) r = overlay(r, ['wl', 'ly'], 4 + i * 4 + (i > 4 ? 1 : 0), 24);
  return r;
}

export const slotLights = defineSprite({
  id: 'bg_slot_lights',
  group: 'fondo',
  size: [44, 28],
  allowOrphans: true,
  animations: {
    blink: {
      fps: 3,
      loop: true,
      frames: Array.from({ length: 14 }, (_, i) => machineFace(i % 2, i === 11)),
    },
  },
});

export const BACKGROUND_SPRITES = [slotLights];
