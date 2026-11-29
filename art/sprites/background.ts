/** Piezas animadas que van encima del fondo del casino. */
import { art, defineSprite } from './dsl.ts';

// Tira de 7 bombillas de la marquesina de cada tragamonedas. Se encienden alternadas (efecto
// "persecución"); donde la tira es transparente se ven las bombillas apagadas del fondo.
const lightsA = art`
  ............................
  ..wl......wl......wl......wl
  ..ll......ll......ll......ll
  ............................
`;
const lightsB = art`
  ............................
  ......wl......wl......wl....
  ......ll......ll......ll....
  ............................
`;

export const slotLights = defineSprite({
  id: 'bg_slot_lights',
  group: 'fondo',
  size: [28, 4],
  allowOrphans: true,
  animations: { blink: { fps: 3, loop: true, frames: [lightsA, lightsB] } },
});

export const BACKGROUND_SPRITES = [slotLights];
