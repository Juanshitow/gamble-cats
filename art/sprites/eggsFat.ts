/**
 * Huevos gordos (38×40): el que pone Mamá cada 10. Mismo cascarón por rareza que los normales
 * (eggs.ts), pero panzones y con las patitas apoyadas en la panza: se reconocen por la silueta.
 */
import {
  art,
  blobStarts,
  defineSprite,
  ellipse,
  halfShape,
  hold,
  mirror,
  outline,
  overlay,
  polygon,
  recolor,
  recolorMask,
  stroke,
  symmetric,
  type FrameDef,
  type Legend,
  type Rows,
} from './dsl.ts';
import {
  BAND_COLORS,
  BAND_WAVE,
  SHELL_CHARS,
  SHELL_RAMP,
  ZIGZAG,
  auraFrames,
  commonLegend,
  cosmicLegend,
  decorate,
  epicLegend,
  gem,
  legendaryLegend,
  mapPixels,
  mythicLegend,
  paint,
  pawMark,
  shineSweep,
  sparkle,
  specialLegend,
  uncommonLegend,
} from './eggs.ts';
import { rimLight, volume } from './volume.ts';
import { EGG_AURA_MARGIN } from '../assetKeys.ts';
import { FAT_EGG_SIZE } from '../backgrounds/casinoLayout.ts';

const { w: W, h: H } = FAT_EGG_SIZE;
const CX = W / 2;

const EAR: readonly [number, number][] = [
  [7.4, 1.4],
  [5.4, 14],
  [15, 7],
];
const shell = (() => {
  const half = overlay(
    halfShape(CX, blobStarts(CX, H, 5, H - 2, 1.75, 2.6), 'a'),
    polygon(CX, H, EAR, 'a'),
  );
  let s = volume(
    symmetric(half),
    { cx: CX - 1, cy: 22.5, rx: 18.8, ry: 17.5 },
    SHELL_RAMP,
    undefined,
    { light: 0.985, base: 0.26, shade: -0.1 },
  );
  s = recolorMask(s, ellipse(W, H, 10.5, 16.5, 2.4, 4, '#'), 0, 0, { a: 'w' });
  return recolorMask(s, ellipse(W, H, 13, 10.5, 1.4, 1.2, '#'), 0, 0, { a: 'w' });
})();

/** Patita apoyada en la panza: dedos arriba, del color del cascarón. */
const PAW = outline(art`
  .........
  ..aaaaa..
  .waaaaae.
  .waaaaae.
  .aakakee.
  ..akaked.
  .........
`);

/** Orejas por dentro (7), patitas, contorno y el reflejo del neón (8) abajo a la derecha. */
function finish(rows: Rows): Rows {
  const inner = art`
    7...
    77..
    777.
    7777
    .777
  `;
  let s = overlay(rows, inner, 8, 5);
  s = overlay(s, mirror(inner), W - 12, 5);
  s = rimLight(outline(s), { side: 'right', ch: '8', lines: 'k', y0: 17, y1: 33 });
  s = overlay(s, PAW, 8, H - 9);
  return overlay(s, PAW, W - 17, H - 9);
}

function fatEgg(rarity: string, legend: Legend, fps: number, frames: readonly FrameDef[]) {
  return defineSprite({
    id: `egg_fat_${rarity}`,
    group: 'huevos',
    size: [W, H],
    legend,
    animations: { idle: { fps, loop: true, frames: [...frames] } },
  });
}

// ---- Común: atigrado ---------------------------------------------------------------------------
const TABBY: readonly [number, number][][] = [
  [
    [14, 8],
    [14.6, 13],
  ],
  [
    [19, 7.5],
    [19, 14.5],
  ],
  [
    [24, 8],
    [23.4, 13],
  ],
  [
    [0, 18],
    [7, 20],
  ],
  [
    [0, 24],
    [8.5, 26],
  ],
  [
    [1, 30],
    [7, 31],
  ],
  [
    [38, 18],
    [31, 20],
  ],
  [
    [38, 24],
    [29.5, 26],
  ],
  [
    [37, 30],
    [31, 31],
  ],
];
const common = finish(
  TABBY.reduce((acc, line) => decorate(acc, stroke(W, H, line, 1.2, '#'), 0, 0, 'm', 'n'), shell),
);
const eggFatCommon = fatEgg('common', commonLegend, 2, [
  hold(common, 1400),
  hold(overlay(common, ['ww', 'ww'], 9, 12), 250),
]);

// ---- Poco común: huellitas ---------------------------------------------------------------------
const PAWS: readonly [number, number][] = [
  [16, 8],
  [6, 15],
  [26, 15],
  [16, 18],
  [1, 24],
  [9, 25],
  [24, 25],
  [32, 24],
];
const uncommon = finish(
  PAWS.reduce((acc, [x, y]) => decorate(acc, pawMark, x, y, 'm', 'M'), shell),
);
const eggFatUncommon = fatEgg('uncommon', uncommonLegend, 2, [
  hold(uncommon, 1300),
  hold(overlay(uncommon, ['ww', 'ww'], 9, 12), 250),
]);

// ---- Especial: caramelo ------------------------------------------------------------------------
const special = finish(
  mapPixels(shell, (x, y, c) => {
    const band = Math.floor((y - 0.55 * x + 40) / 4.6) % 2 === 0;
    if (!band) return c;
    return ({ a: 'A', e: 'E', d: 'D' } as Record<string, string>)[c] ?? c;
  }),
);
const eggFatSpecial = fatEgg('special', specialLegend, 3, [
  hold(special, 900),
  hold(overlay(special, sparkle, 7, 8), 220),
]);

// ---- Épico: zigzags ----------------------------------------------------------------------------
function zigzag(rows: Rows, y0: number, thick: number): Rows {
  let s = rows;
  for (let x = 0; x < W; x++) {
    const y = y0 + (ZIGZAG[(x + 1) % ZIGZAG.length] as number);
    s = paint(s, x, y, 1, 1, { a: 'W', w: 'W', e: 'z', d: 'Z' });
    s = paint(s, x, y + 1, 1, thick, { a: 'z', w: 'z', e: 'Z', d: 'Z' });
  }
  return s;
}
const epic = finish(zigzag(zigzag(shell, 16, 3), 25, 2));
const eggFatEpic = fatEgg('epic', epicLegend, 12, [
  hold(epic, 1100),
  ...[8, 17, 26, 35, 44, 53].map((pos) => shineSweep(epic, pos)),
  hold(overlay(epic, sparkle, 6, 7), 160),
]);

// ---- Legendario: oro grabado y rubí ------------------------------------------------------------
const legendary = (() => {
  const gy = 21;
  let s = mapPixels(shell, (x, y, c) => {
    if (y < 14 || y > 31) return c;
    const dx = x + 0.5 - CX;
    const dy = y + 0.5 - gy;
    const a = (Math.atan2(dy, dx) / Math.PI) * 9;
    const near = Math.abs(a - Math.round(a)) * Math.hypot(dx, dy) * 0.35 < 0.5;
    return near ? (({ a: 'e', w: 'a', e: 'd' } as Record<string, string>)[c] ?? c) : c;
  });
  for (const y of [12, 32]) {
    s = recolor(s, { a: 'w', e: 'a', d: 'e' }, { x: 0, y, w: W, h: 1 });
    s = recolor(s, { a: 'd', w: 'd', e: 'd' }, { x: 0, y: y + 1, w: W, h: 1 });
  }
  return finish(overlay(s, gem, CX - 4, gy - 4));
})();
const legendaryShine = overlay(overlay(legendary, sparkle, 7, 7), art`W`, CX - 2, 19);
const eggFatLegendary = fatEgg('legendary', legendaryLegend, 3, [
  hold(legendary, 700),
  hold(legendaryShine, 220),
  ...[12, 20, 28, 36, 44, 52].map((p) => hold(shineSweep(legendary, p), 80)),
]);

// ---- Mítico: cordones de oro y corazón ---------------------------------------------------------
const heart = art`
  ..yyy...yyy..
  .ylyyy.yyyyY.
  yllyyyyyyyyyY
  ylyyyyyyyyyyY
  yyyyyyyyyyyyY
  .yyyyyyyyyyY.
  ..yyyyyyyyY..
  ...yyyyyyY...
  ....yyyyY....
  .....yyY.....
  ......Y......
`;
const mythic = (() => {
  let s = shell;
  for (const y of [12, 31]) {
    s = paint(s, 0, y, W, 1, { a: 'y', w: 'l', e: 'Y', d: 'U' });
    s = mapPixels(s, (x, yy, c) => (yy === y + 1 && x % 3 === 1 && SHELL_CHARS.has(c) ? 'y' : c));
  }
  return finish(overlay(s, heart, Math.floor(CX - 6.5), 17));
})();
const eggFatMythic = fatEgg('mythic', mythicLegend, 4, [
  hold(mythic, 600),
  hold(overlay(mythic, sparkle, 6, 7), 180),
  hold(mythic, 300),
  hold(overlay(mythic, sparkle, 27, 23), 180),
]);

// ---- Cósmico: noche con arcoíris ---------------------------------------------------------------
const STARS: readonly [number, number, string][] = [
  [12, 9, 'v'],
  [19, 8, 'i'],
  [25, 10, 'j'],
  [16, 12, 'v'],
  [30, 17, 'v'],
  [6, 19, 'i'],
  [4, 28, 'v'],
  [9, 29, 'j'],
  [18, 30, 'v'],
  [27, 28, 'i'],
  [33, 26, 'v'],
  [21, 34, 'j'],
];
const NEBULA = overlay(ellipse(W, H, 12, 30, 8, 3.4, '#'), ellipse(W, H, 24, 12.5, 6, 2.4, '#'));
const nebula = mapPixels(shell, (x, y, c) =>
  'ae'.includes(c) && (NEBULA[y]?.[x] ?? '.') === '#' ? 'n' : c,
);
function cosmicFrame(step: number): Rows {
  let s = nebula;
  for (let x = 0; x < W; x++) {
    const dy = BAND_WAVE[(x + step) % BAND_WAVE.length] as number;
    for (let i = 0; i < BAND_COLORS.length; i++) {
      const c = BAND_COLORS[(i + step) % BAND_COLORS.length] as string;
      s = paint(s, x, 18 + dy + i, 1, 1, { a: c, w: c, e: c, d: c, n: c });
    }
  }
  STARS.forEach(([x, y, ch], i) => {
    if ((i + step) % 3 !== 0) s = paint(s, x, y, 1, 1, { a: ch, e: ch, d: ch, w: ch, n: ch });
  });
  return finish(s);
}
const eggFatCosmic = fatEgg(
  'cosmic',
  cosmicLegend,
  6,
  BAND_COLORS.map((_, step) => cosmicFrame(step)),
);

// ---- Grietas, aura, sombra e ícono del contador ------------------------------------------------
const CRACK_1: readonly [number, number][] = [
  [20, 7],
  [18.5, 9.5],
  [21, 13],
  [18.5, 17],
];
const CRACK_2: readonly [number, number][][] = [
  CRACK_1 as [number, number][],
  [
    [18.5, 17],
    [14, 20],
    [12.5, 23],
  ],
  [
    [21, 13],
    [26, 15.5],
    [26.5, 18],
  ],
  [
    [18.5, 17],
    [21, 21],
    [19, 24],
  ],
];
const eggFatCrack = defineSprite({
  id: 'egg_fat_crack',
  group: 'efectos',
  size: [W, H],
  animations: {
    default: {
      fps: 1,
      loop: false,
      frames: [
        stroke(W, H, CRACK_1, 0.75, 'k'),
        CRACK_2.map((line) => stroke(W, H, line, 0.75, 'k')).reduce((a, b) => overlay(a, b)),
      ],
    },
  },
});

const eggFatAura = defineSprite({
  id: 'egg_fat_aura',
  group: 'efectos',
  size: [W + EGG_AURA_MARGIN * 2, H + EGG_AURA_MARGIN * 2],
  allowOrphans: true,
  animations: { pulse: { fps: 6, loop: true, frames: auraFrames(shell) } },
});

const eggFatShadow = defineSprite({
  id: 'egg_fat_shadow',
  group: 'efectos',
  size: [36, 8],
  allowOrphans: true,
  animations: {
    default: {
      fps: 1,
      loop: false,
      frames: [
        ellipse(36, 8, 18, 4, 17.5, 3.6, 'k').map((row, y) =>
          [...row].map((ch, x) => ((x + y) % 2 === 0 ? ch : '.')).join(''),
        ),
      ],
    },
  },
});

/** Ícono del contador "7/10", junto a la barra: el huevo gordo en chiquito, dorado. */
const eggFatIcon = defineSprite({
  id: 'egg_fat_icon',
  group: 'interfaz',
  size: [16, 14],
  legend: { a: 'gold_3', e: 'gold_2', d: 'gold_1', w: 'gold_4', '7': 'velvet_2' },
  animations: {
    default: {
      fps: 1,
      loop: false,
      frames: [
        art`
          ..kk........kk..
          .kwak......kaek.
          .kw7akkkkkka7ek.
          .kaaaaaaaaaaaek.
          .kwwaaaaaaaaaek.
          kwwwaaaaaaaaaeek
          kwwaaaaaaaaaaeek
          kwaaaaaaaaaaaeek
          kaaaaaaaaaaaeeek
          kaaaaaaaaaaeeedk
          kaaaaaaaaaeeeddk
          .keeeeeeeeeeddk.
          ..kkddddddddkk..
          ....kkkkkkkk....
        `,
      ],
    },
  },
});

export const FAT_EGG_SPRITES = [
  eggFatCommon,
  eggFatUncommon,
  eggFatSpecial,
  eggFatEpic,
  eggFatLegendary,
  eggFatMythic,
  eggFatCosmic,
  eggFatCrack,
  eggFatAura,
  eggFatShadow,
  eggFatIcon,
];
