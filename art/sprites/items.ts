/** Objetos pequeños: monedas y partículas. */
import { art, defineSprite } from './dsl.ts';

// Moneda de 8×8 girando: cara → de lado → canto → de lado. Como las dos caras son iguales,
// repetir el frame "de lado" da un giro continuo con solo 3 dibujos.
const face = art`
  ..kkkk..
  .klllyk.
  klyyyyYk
  klyYYyYk
  kyyYYyYk
  kyyyyYUk
  .kYYYUk.
  ..kkkk..
`;

const side = art`
  ..kkkk..
  .kllyYk.
  .klyyYk.
  .klyYYk.
  .kyyYYk.
  .kyyYUk.
  .kYYYUk.
  ..kkkk..
`;

const edge = art`
  ...kk...
  ..klYk..
  ..kyYk..
  ..kyYk..
  ..kyYk..
  ..kyUk..
  ..kYUk..
  ...kk...
`;

export const coin = defineSprite({
  id: 'coin',
  group: 'objetos',
  size: [8, 8],
  animations: {
    spin: { fps: 10, loop: true, frames: [face, side, edge, side] },
  },
});

export const ITEM_SPRITES = [coin];
