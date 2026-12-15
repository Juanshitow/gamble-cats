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
import { EGG_AURA_MARGIN } from '../assetKeys.ts';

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

// ---- Resto de rarezas (ARTE_Y_SONIDO.md §5) ---------------------------------------------------
// Misma forma; el color dominante es el de la rareza y el adorno crece con ella.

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

/** Píxel por píxel: `pick(x, y, ch)` devuelve el carácter nuevo (o el mismo). */
function mapPixels(rows: Rows, pick: (x: number, y: number, ch: string) => string): Rows {
  return rows.map((row, y) => [...row].map((ch, x) => pick(x, y, ch)).join(''));
}

const SHELL_CHARS = new Set(['a', 'e', 'd', 'w']);

/**
 * Brillo que cruza el huevo en diagonal (de arriba-izquierda a abajo-derecha). `pos` = dónde está
 * la franja (x + y). Solo pinta cascarón, así que nunca se sale de la silueta.
 */
function shineSweep(rows: Rows, pos: number, ch = 'W'): Rows {
  return mapPixels(rows, (x, y, c) => {
    const d = x + y - pos;
    return SHELL_CHARS.has(c) && d >= 0 && d < 3 ? ch : c;
  });
}

// Poco común: cascarón crema con lunares verde neón (con su sombrita abajo a la derecha).
const uncommonLegend: Legend = {
  a: 'cream',
  e: 'rare_common',
  d: 'grey_2',
  w: 'white',
  m: 'rare_uncommon',
  M: 'felt_3',
};
const DOTS: readonly [number, number, number][] = [
  [12, 5.5, 1.7],
  [6.8, 11, 2.3],
  [17, 10.5, 2.2],
  [11.8, 16.5, 2.5],
  [4.6, 19.5, 1.9],
  [19, 19.5, 2.1],
  [8.3, 24.5, 2.2],
  [15.8, 25.2, 2],
];
const uncommon = outline(
  DOTS.reduce((acc, [cx, cy, r]) => {
    let s = recolorMask(acc, ellipse(W, H, cx, cy, r, r, '#'), 0, 0, { a: 'M', e: 'M', d: 'M' });
    s = recolorMask(s, ellipse(W, H, cx - 0.6, cy - 0.6, r - 0.3, r - 0.3, '#'), 0, 0, {
      M: 'm',
    });
    return s;
  }, shell),
);

export const eggUncommon = defineSprite({
  id: 'egg_uncommon',
  group: 'huevos',
  size: [W, H],
  legend: uncommonLegend,
  animations: {
    idle: {
      fps: 2,
      loop: true,
      frames: [hold(uncommon, 1300), hold(overlay(uncommon, art`w`, 9, 4), 250)],
    },
  },
});

// Especial: rayas diagonales cian y blancas, como un caramelo.
const specialLegend: Legend = {
  a: 'rare_special',
  e: 'night_3',
  d: 'night_2',
  w: 'white',
  A: 'white',
  E: 'rare_common',
  D: 'grey_2',
  W: 'white',
};
const special = outline(
  mapPixels(shell, (x, y, c) => {
    const band = Math.floor((y - 0.55 * x + 40) / 3.5) % 2 === 0;
    if (!band) return c;
    return ({ a: 'A', e: 'E', d: 'D' } as Record<string, string>)[c] ?? c;
  }),
);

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

// Épico: morado con dos zigzags rosa neón y un brillo que lo cruza de vez en cuando.
const epicLegend: Legend = {
  a: 'rare_epic',
  e: 'night_3',
  d: 'night_2',
  w: 'pink',
  W: 'white',
  z: 'pink',
  Z: 'rare_mythic',
};
const ZIGZAG = [0, 1, 2, 1];
function zigzag(rows: Rows, y0: number, thick: number): Rows {
  let s = rows;
  for (let x = 0; x < W; x++) {
    const y = y0 + (ZIGZAG[(x + 1) % ZIGZAG.length] as number);
    s = paint(s, x, y, 1, 1, { a: 'W', w: 'W', e: 'z', d: 'Z' });
    s = paint(s, x, y + 1, 1, thick, { a: 'z', w: 'z', e: 'Z', d: 'Z' });
  }
  return s;
}
const epic = outline(zigzag(zigzag(shell, 12, 2), 20, 1));

export const eggEpic = defineSprite({
  id: 'egg_epic',
  group: 'huevos',
  size: [W, H],
  legend: epicLegend,
  animations: {
    idle: {
      fps: 12,
      loop: true,
      frames: [
        hold(epic, 1100),
        ...[6, 12, 18, 24, 30, 36].map((pos) => shineSweep(epic, pos)),
        hold(overlay(epic, sparkle, 3, 3), 160),
      ],
    },
  },
});

// Mítico: rosa neón con franjas doradas y un corazón de oro. Detrás lleva un aura que late
// (`egg_aura`, teñida de rosa en el juego).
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

// Cósmico: negro estrellado con una franja de arcoíris ondulada que corre. También lleva aura.
const BAND_COLORS = ['A', 'B', 'D', 'E', 'F', 'H'] as const;
const cosmicLegend: Legend = {
  a: 'night_1',
  e: 'ink',
  d: 'ink',
  w: 'night_3',
  v: 'white',
  j: 'rare_special',
  i: 'gold_4',
  n: 'night_2',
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
  [16, 8, 'j'],
  [10, 9, 'v'],
  [19, 13, 'v'],
  [4, 15, 'i'],
  [6, 23, 'j'],
  [12, 25, 'v'],
  [17, 22, 'i'],
  [14, 27, 'j'],
  [3, 19, 'v'],
];
const BAND_Y = 13;
const BAND_WAVE = [0, 0, 1, 1, 1, 0, 0, -1, -1, -1];

// Nebulosa: manchas tramadas un poco más claras que el fondo.
const nebula = mapPixels(shell, (x, y, c) =>
  c === 'a' && (x + y) % 2 === 0 && ellipse(W, H, 9, 21, 5, 3, '#')[y]?.[x] === '#' ? 'n' : c,
);

function cosmicFrame(step: number): Rows {
  let s = nebula;
  for (let x = 0; x < W; x++) {
    const dy = BAND_WAVE[(x + step) % BAND_WAVE.length] as number;
    BAND_COLORS.forEach((_, i) => {
      const c = BAND_COLORS[(i + step) % BAND_COLORS.length] as string;
      s = paint(s, x, BAND_Y + dy + i, 1, 1, { a: c, w: c, e: c, d: c, n: c });
    });
  }
  STARS.forEach(([x, y, ch], i) => {
    // Las estrellas titilan: en cada paso se apaga una de cada tres.
    if ((i + step) % 3 !== 0) s = paint(s, x, y, 1, 1, { a: ch, e: ch, d: ch, w: ch, n: ch });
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

// ---- Aura de los huevos más raros -------------------------------------------------------------
// Blanca (el juego la tiñe del color de la rareza) y tramada: nada de transparencias parciales.
// Late creciendo y achicándose alrededor del huevo. Va detrás del huevo, centrada con él.
const AURA_MARGIN = EGG_AURA_MARGIN;
const AURA_W = W + AURA_MARGIN * 2;
const AURA_H = H + AURA_MARGIN * 2;

/** Distancia (en píxeles, tipo ajedrez) de cada punto del lienzo del aura al cascarón. */
const shellDistance: number[][] = (() => {
  const inShell = (x: number, y: number): boolean =>
    shell[y - AURA_MARGIN]?.[x - AURA_MARGIN] !== undefined &&
    shell[y - AURA_MARGIN]?.[x - AURA_MARGIN] !== '.';
  return Array.from({ length: AURA_H }, (_, y) =>
    Array.from({ length: AURA_W }, (_, x) => {
      let best = Infinity;
      for (let yy = 0; yy < AURA_H; yy++)
        for (let xx = 0; xx < AURA_W; xx++) {
          if (!inShell(xx, yy)) continue;
          best = Math.min(best, Math.hypot(xx - x, yy - y));
        }
      return best;
    }),
  );
})();

/** Un frame del aura de radio `r`: pegada al huevo es densa (tramado 1 de 2), lejos más rala. */
function auraFrame(r: number): Rows {
  return shellDistance.map((row, y) =>
    row
      .map((d, x) => {
        if (d < 1.5 || d > r) return '.';
        if (d <= 2.6) return (x + y) % 2 === 0 ? 'w' : '.';
        if (d <= 3.8) return (x + y) % 2 === 0 && y % 2 === 0 ? 'w' : '.';
        return (x + 2 * y) % 8 === 0 ? 'w' : '.';
      })
      .join(''),
  );
}

export const eggAura = defineSprite({
  id: 'egg_aura',
  group: 'efectos',
  size: [AURA_W, AURA_H],
  allowOrphans: true,
  animations: {
    pulse: {
      fps: 6,
      loop: true,
      frames: [2.6, 3.8, 5, 6.2, 5, 3.8].map((r) => auraFrame(r)),
    },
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
  eggAura,
];
