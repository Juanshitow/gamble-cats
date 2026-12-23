/** Objetos pequeños: monedas y partículas. */
import { art, defineSprite } from './dsl.ts';

// Moneda de 8×8 girando: cara → de lado → canto → de lado. En el centro, la pupila rasgada de un
// ojo de gato. Como las dos caras son iguales, repetir "de lado" da un giro continuo con 3 dibujos.
const face = art`
  ..KKKK..
  .KllyyK.
  KllyyyYk
  KlyUlyYk
  KyyUlyYk
  KyyUlYUk
  .KYYUUk.
  ..kkkk..
`;

const side = art`
  ..KKKK..
  .KllyUk.
  .KlyyUk.
  .KyUlUk.
  .KyUlUk.
  .KyyYUk.
  .KyYYUk.
  ..kkkk..
`;

const edge = art`
  ...KK...
  ..KlUk..
  ..KyUk..
  ..KyUk..
  ..KyUk..
  ..KYUk..
  ..KYUk..
  ...kk...
`;

export const coin = defineSprite({
  id: 'coin',
  group: 'objetos',
  size: [8, 8],
  legend: { K: 'line_warm' },
  animations: {
    spin: { fps: 10, loop: true, frames: [face, side, edge, side] },
  },
});

export const ITEM_SPRITES = [coin];
