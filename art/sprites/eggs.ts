/**
 * Huevos (24×30). Todos comparten la misma forma; cambia el cascarón según la rareza
 * (ARTE_Y_SONIDO.md §5). Más rareza = más brillo.
 */
import {
  art,
  blobStarts,
  defineSprite,
  ellipse,
  halfShape,
  hold,
  outline,
  overlay,
  recolor,
  recolorMask,
  shade,
  symmetric,
  type Legend,
  type Rows,
} from './dsl.ts';

const W = 24;
const H = 30;

// Forma con sombreado: a = base, e = sombra, d = sombra profunda, w = luz (arriba-izquierda).
const shell = (() => {
  let s = symmetric(halfShape(W / 2, blobStarts(W / 2, H, 1, 28, 1.45, 2.5), 'a'));
  s = shade(s, { side: 'right', depth: 4, from: 'a', to: 'e' });
  s = shade(s, { side: 'right', depth: 1, from: 'e', to: 'd' });
  s = shade(s, { side: 'bottom', depth: 3, from: 'a', to: 'e' });
  s = shade(s, { side: 'bottom', depth: 1, from: 'e', to: 'd' });
  s = recolorMask(s, ellipse(W, H, 8, 10, 2.6, 4.4, '#'), 0, 0, { a: 'w' });
  s = recolorMask(s, ellipse(W, H, 10.5, 5, 1, 1, '#'), 0, 0, { a: 'w' });
  return s;
})();

// ---- Común: cascarón crema con manchas grises -------------------------------------------------
const SPOTS: readonly [number, number, number, number][] = [
  [15, 8, 2.2, 1.7],
  [9, 17, 2.6, 2.1],
  [17, 19, 2, 1.7],
  [6.5, 24, 1.7, 1.4],
  [14, 25, 2.2, 1.5],
  [12, 12, 1.2, 1],
];

const commonLegend: Legend = {
  a: 'cream',
  e: 'rare_common',
  d: 'grey_2',
  w: 'white',
  m: 'grey_2',
  n: 'grey_1',
};

const common = outline(
  SPOTS.reduce(
    (acc, [cx, cy, rx, ry]) =>
      recolorMask(acc, ellipse(W, H, cx, cy, rx, ry, '#'), 0, 0, { a: 'm', w: 'm', e: 'n' }),
    shell,
  ),
);
const commonShine = overlay(common, art`w`, 9, 4);

export const eggCommon = defineSprite({
  id: 'egg_common',
  group: 'huevos',
  size: [W, H],
  legend: commonLegend,
  animations: {
    idle: { fps: 2, loop: true, frames: [hold(common, 1400), hold(commonShine, 250)] },
  },
});

// ---- Legendario: cascarón dorado con franjas grabadas y un rubí engastado ---------------------
const legendaryLegend: Legend = {
  a: 'gold_3',
  e: 'gold_2',
  d: 'gold_1',
  w: 'gold_4',
  W: 'white',
};

const gem = art`
  ..UUUU..
  .UWttrU.
  UWtttrrU
  UttrrrRU
  UtrrrRRU
  .UrrRRU.
  ..URRU..
  ...UU...
`;

const legendary = (() => {
  let s = shell;
  // Franjas grabadas arriba y abajo del rubí.
  for (const y of [11, 22]) s = recolor(s, { a: 'e', w: 'e', e: 'd' }, { x: 0, y, w: W, h: 1 });
  s = overlay(s, gem, 8, 13);
  return outline(s);
})();

const sparkle = art`
  ..W..
  ..W..
  WWWWW
  ..W..
  ..W..
`;

const legendaryShine: Rows = overlay(overlay(legendary, sparkle, 4, 4), art`W`, 10, 15);

export const eggLegendary = defineSprite({
  id: 'egg_legendary',
  group: 'huevos',
  size: [W, H],
  legend: legendaryLegend,
  animations: {
    idle: { fps: 3, loop: true, frames: [hold(legendary, 700), hold(legendaryShine, 220)] },
  },
});

// ---- Sombra tramada bajo los huevos (1 de cada 2 píxeles: deja ver el fieltro) ---------------
const shadowRows = ellipse(22, 6, 11, 3, 10.5, 2.6, 'k').map((row, y) =>
  [...row].map((ch, x) => ((x + y) % 2 === 0 ? ch : '.')).join(''),
);

export const eggShadow = defineSprite({
  id: 'egg_shadow',
  group: 'efectos',
  size: [22, 6],
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [shadowRows] } },
});

export const EGG_SPRITES = [eggCommon, eggLegendary, eggShadow];
