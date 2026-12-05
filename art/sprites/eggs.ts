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

// ---- Borradores del Hito 2 para el resto de rarezas -------------------------------------------
// Misma forma, cascarón del color de su rareza y un adorno que crece con ella. Los definitivos
// llegan en el Hito 4.

/** Recolorea los píxeles del cascarón (a/e/d/w) dentro de una región, respetando su sombra. */
function paint(
  rows: Rows,
  x: number,
  y: number,
  w: number,
  h: number,
  map: Record<string, string>,
) {
  return recolor(rows, map, { x, y, w, h });
}

// Poco común: las mismas manchas del común, en verde neón.
const uncommonLegend: Legend = {
  a: 'felt_3',
  e: 'felt_2',
  d: 'felt_1',
  w: 'rare_uncommon',
  m: 'rare_uncommon',
  n: 'felt_3',
};

export const eggUncommon = defineSprite({
  id: 'egg_uncommon',
  group: 'huevos',
  size: [W, H],
  legend: uncommonLegend,
  animations: {
    idle: { fps: 2, loop: true, frames: [hold(common, 1300), hold(commonShine, 250)] },
  },
});

// Especial: cian con un zigzag blanco alrededor.
const specialLegend: Legend = {
  a: 'rare_special',
  e: 'night_3',
  d: 'night_2',
  w: 'white',
  W: 'white',
};
const ZIGZAG = [0, 1, 2, 1];
const special = (() => {
  let s = shell;
  for (let x = 0; x < W; x++) {
    const y = 13 + (ZIGZAG[x % ZIGZAG.length] as number);
    s = paint(s, x, y, 1, 2, { a: 'w', w: 'w', e: 's', d: 'S' });
  }
  return outline(s);
})();

export const eggSpecial = defineSprite({
  id: 'egg_special',
  group: 'huevos',
  size: [W, H],
  legend: specialLegend,
  animations: {
    idle: {
      fps: 3,
      loop: true,
      frames: [hold(special, 900), hold(overlay(special, sparkle, 4, 4), 220)],
    },
  },
});

// Épico: morado con un diamante cian engastado en oro.
const epicLegend: Legend = {
  a: 'rare_epic',
  e: 'night_3',
  d: 'night_2',
  w: 'pink',
  W: 'white',
  j: 'rare_special',
  J: 'night_3',
};
const diamond = art`
  ...U...
  ..UWU..
  .UWjjU.
  UWjjjJU
  .UjjJU.
  ..UJU..
  ...U...
`;
const epic = outline(overlay(shell, diamond, 8, 12));

export const eggEpic = defineSprite({
  id: 'egg_epic',
  group: 'huevos',
  size: [W, H],
  legend: epicLegend,
  animations: {
    idle: {
      fps: 3,
      loop: true,
      frames: [hold(epic, 800), hold(overlay(overlay(epic, sparkle, 3, 3), art`W`, 10, 14), 220)],
    },
  },
});

// Mítico: rosa neón con franjas doradas y un corazón de oro.
const mythicLegend: Legend = {
  a: 'rare_mythic',
  e: 'velvet_3',
  d: 'velvet_2',
  w: 'pink',
  W: 'white',
};
const heart = art`
  .yy.yy.
  ylyyyyY
  yyyyyyY
  .yyyyY.
  ..yyY..
  ...Y...
`;
const mythic = (() => {
  let s = shell;
  for (const y of [9, 23]) s = paint(s, 0, y, W, 1, { a: 'y', w: 'y', e: 'Y', d: 'U' });
  s = overlay(s, heart, 8, 13);
  return outline(s);
})();

export const eggMythic = defineSprite({
  id: 'egg_mythic',
  group: 'huevos',
  size: [W, H],
  legend: mythicLegend,
  animations: {
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(mythic, 600),
        hold(overlay(mythic, sparkle, 3, 3), 180),
        hold(mythic, 300),
        hold(overlay(mythic, sparkle, 15, 18), 180),
      ],
    },
  },
});

// Cósmico: noche estrellada con una franja de arcoíris que corre.
const BAND_COLORS = ['A', 'B', 'D', 'E', 'F', 'H'] as const;
const cosmicLegend: Legend = {
  a: 'night_2',
  e: 'night_1',
  d: 'ink',
  w: 'night_3',
  v: 'white',
  j: 'rare_special',
  i: 'gold_4',
  A: 'rare_mythic',
  B: 'neon_orange',
  D: 'gold_3',
  E: 'rare_uncommon',
  F: 'rare_special',
  H: 'rare_epic',
};
const STARS: readonly [number, number, string][] = [
  [7, 6, 'v'],
  [14, 4, 'i'],
  [16, 9, 'j'],
  [9, 10, 'v'],
  [6, 22, 'j'],
  [12, 25, 'v'],
  [17, 21, 'i'],
  [14, 27, 'j'],
];
const BAND_Y = 13;

function cosmicFrame(step: number): Rows {
  let s = shell;
  BAND_COLORS.forEach((_, i) => {
    const c = BAND_COLORS[(i + step) % BAND_COLORS.length] as string;
    s = paint(s, 0, BAND_Y + i, W, 1, { a: c, w: c, e: c, d: c });
  });
  STARS.forEach(([x, y, ch], i) => {
    // Las estrellas titilan: en cada paso se apaga una de cada tres.
    if ((i + step) % 3 !== 0) s = paint(s, x, y, 1, 1, { a: ch, e: ch, d: ch, w: ch });
  });
  return outline(s);
}

export const eggCosmic = defineSprite({
  id: 'egg_cosmic',
  group: 'huevos',
  size: [W, H],
  legend: cosmicLegend,
  animations: {
    idle: {
      fps: 6,
      loop: true,
      frames: BAND_COLORS.map((_, step) => cosmicFrame(step)),
    },
  },
});

// ---- Grietas: se superponen al huevo en cada toque que no lo abre ----------------------------
// Sirven para cualquier rareza (todos los huevos tienen la misma forma).
const CRACK_1: readonly [number, number][] = [
  [13, 5],
  [12, 6],
  [12, 7],
  [13, 8],
  [14, 9],
  [13, 10],
  [12, 11],
  [12, 12],
];
const CRACK_2: readonly [number, number][] = [
  ...CRACK_1,
  [11, 13],
  [10, 13],
  [9, 14],
  [8, 15],
  [8, 16],
  [15, 10],
  [16, 10],
  [17, 11],
  [17, 12],
  [12, 13],
  [13, 14],
  [13, 15],
  [12, 16],
];

function crackRows(points: readonly [number, number][]): Rows {
  const grid = Array.from({ length: H }, () => Array.from({ length: W }, () => '.'));
  for (const [x, y] of points) (grid[y] as string[])[x] = 'k';
  return grid.map((row) => row.join(''));
}

export const eggCrack = defineSprite({
  id: 'egg_crack',
  group: 'efectos',
  size: [W, H],
  animations: {
    default: { fps: 1, loop: false, frames: [crackRows(CRACK_1), crackRows(CRACK_2)] },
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

export const EGG_SPRITES = [
  eggCommon,
  eggUncommon,
  eggSpecial,
  eggEpic,
  eggLegendary,
  eggMythic,
  eggCosmic,
  eggCrack,
  eggShadow,
];
