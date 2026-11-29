/**
 * Huevos (16×20). Todos comparten la misma forma; cambia el cascarón según la rareza
 * (ARTE_Y_SONIDO.md §5). Más rareza = más brillo.
 */
import { art, defineSprite, hold, outline, overlay, type Legend } from './dsl.ts';

// Forma con sombreado: a = base, e = sombra, d = sombra profunda, w = luz (arriba-izquierda).
const shell = art`
  ................
  ......waaa......
  .....wwaaaa.....
  ....wwaaaaae....
  ...wwaaaaaaae...
  ...waaaaaaaae...
  ..waaaaaaaaaee..
  ..aaaaaaaaaaee..
  ..aaaaaaaaaaee..
  .aaaaaaaaaaaeee.
  .aaaaaaaaaaaeee.
  .aaaaaaaaaaaaee.
  .eaaaaaaaaaaeee.
  .eaaaaaaaaaeeed.
  .eeaaaaaaaaeeed.
  .eeeaaaaaaeeeed.
  ..eeeeeeeeeedd..
  ...deeeeeeedd...
  .....dddddd.....
  ................
`;

// ---- Común: cascarón crema con manchas grises -------------------------------------------------
const commonSpots = art`
  ................
  ................
  ................
  ................
  .........m......
  ................
  .....mm.........
  .....m..........
  ................
  .........mm.....
  .........mm.....
  ................
  ....mm..........
  ....m...........
  ..........nn....
  ...........n....
  ................
  ................
  ................
  ................
`;

const commonLegend: Legend = {
  a: 'cream',
  e: 'rare_common',
  d: 'grey_2',
  w: 'white',
  m: 'grey_2',
  n: 'grey_1',
};

const common = outline(overlay(shell, commonSpots));
const commonShine = overlay(common, art`w`, 6, 3);

export const eggCommon = defineSprite({
  id: 'egg_common',
  group: 'huevos',
  size: [16, 20],
  legend: commonLegend,
  animations: {
    idle: { fps: 2, loop: true, frames: [hold(common, 1400), hold(commonShine, 250)] },
  },
});

// ---- Legendario: cascarón dorado con un rubí engastado ----------------------------------------
const legendaryLegend: Legend = {
  a: 'gold_3',
  e: 'gold_2',
  d: 'gold_1',
  w: 'gold_4',
  W: 'white',
};

const gem = art`
  ..UU..
  .UWtU.
  UWttrU
  UtrrRU
  .UrRU.
  ..UU..
`;

const legendary = outline(overlay(shell, gem, 5, 9));
// Destello en forma de cruz que aparece y se va.
const sparkle = art`
  .W.
  WWW
  .W.
`;
const legendaryShine = overlay(overlay(legendary, sparkle, 4, 4), art`W`, 8, 11);

export const eggLegendary = defineSprite({
  id: 'egg_legendary',
  group: 'huevos',
  size: [16, 20],
  legend: legendaryLegend,
  animations: {
    idle: { fps: 3, loop: true, frames: [hold(legendary, 700), hold(legendaryShine, 220)] },
  },
});

export const EGG_SPRITES = [eggCommon, eggLegendary];
