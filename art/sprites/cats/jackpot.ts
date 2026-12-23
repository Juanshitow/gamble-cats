/**
 * Jackpot (Legendario): gato de pelaje dorado sobre una montaña de monedas, con collar rojo y la medalla
 * del 7. Llueven monedas: estira la patita, atrapa una y la suma a su montaña.
 * "Donde pisa, suena una campanita."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  outline,
  overlay,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  FUR,
  GLINT,
  cheek,
  eyeHappy,
  eyeIris,
  eyeSleepy,
  finish,
  iconEyeIris,
  iconFace,
  litHead,
  litIcon,
  muzzle,
  pair,
  pawFront,
  stripes,
  tube,
} from './deco.ts';

// ---- Cabeza (36×26): cachetona, con mechones a los costados -----------------------------------------------------
const headBase = litHead({
  ch: 'y',
  ramps: FUR.gold,
  half: 18,
  h: 26,
  inset: 2,
  top: 5,
  bottom: 24,
  nTop: 2.2,
  nBottom: 2.6,
  ear: [
    [4.5, 0.5],
    [3.4, 11],
    [13.5, 7],
  ],
  inner: [
    [5.6, 3.8],
    [5.6, 9.8],
    [10.4, 7.6],
  ],
  tufts: [
    [
      [4, 13],
      [0.6, 15.5],
      [4, 18],
    ],
    [
      [4, 17],
      [0.8, 20.5],
      [7, 22],
    ],
  ],
  drop: stripes(
    36,
    26,
    [
      [
        [15, 5],
        [15.5, 9],
      ],
      [
        [21, 5],
        [20.5, 9],
      ],
      [
        [18, 4],
        [18, 10],
      ],
    ],
    0.8,
  ),
  cuts: { light: 0.93, base: 0.12, shade: -0.28 },
});

const EYES = { open: eyeIris('h', 'G'), happy: eyeHappy, shut: eyeSleepy } as const;
function head(eyes: keyof typeof EYES): Rows {
  let h = pair(headBase, EYES[eyes], 6, 11);
  h = overlay(h, ['.CCCC.', 'CCCCCC', 'CCCCCC', '.CCCC.'], 15, 18);
  h = overlay(h, muzzle, 14, 18);
  h = pair(h, cheek, 5, 19);
  return finish(h, { y0: 9, y1: 23 });
}

// ---- Cuerpo, collar y medalla del 7 -----------------------------------------------------------------------------
const body = finish(
  volume(
    overlay(ellipse(30, 20, 15, 12, 13, 11.5, 'y'), ellipse(12, 12, 6, 6, 5, 6, 'l'), 9, 5),
    { cx: 14, cy: 10, rx: 14, ry: 13 },
    FUR.gold,
  ),
  { y0: 3, y1: 16 },
);
const collar = finish(
  art`
    ......................
    .tttttttttttrrrrrrRRR.
    ..rrrrrrrrrrrrrRRRRR..
    ......................
  `,
  { left: null, right: null },
);
const medal = outline(art`
  ...........
  ...lyyyY...
  ..ltttrrY..
  .ltwwwwrrY.
  .yttttwrrY.
  .yrrrwrrRY.
  .yrrwrrrRU.
  ..YrwrrRU..
  ...YYYUU...
  ...........
`);
const paw = pawFront('y', 'Y');

/** Brazo corto que se estira a la derecha para atrapar la moneda; `dy` cede con el peso. */
function arm(dy: number): Rows {
  const a = tube(
    48,
    48,
    [
      [31, 35, 4],
      [36, 32, 3.8],
      [39, 28 + dy, 3.6],
      [39.5, 25 + dy, 4],
    ],
    'y',
  ).map((row, y) =>
    [...row].map((c, x) => (c === 'y' && (x > 40 || y - x > -4) ? 'Y' : c)).join(''),
  );
  return finish(overlay(a, ['p.p.p', '.ppp.'], 37, 23 + dy), { left: null });
}

// ---- Monedas ----------------------------------------------------------------------------------------------------
const COIN = [
  outline(art`
    ..........
    ...llyy...
    ..lyyyyY..
    .lyYyYyYY.
    .lyyyyyYY.
    .yyyYYyYU.
    .yyYYYYYU.
    ..yyyyYU..
    ...YYUU...
    ..........
  `),
  outline(art`
    ........
    ..lyY...
    .lyyyY..
    .lyYyYU.
    .lyyyYU.
    .lyYYYU.
    .yyYYYU.
    .yyyYU..
    ..YYU...
    ........
  `),
  outline(art`
    .....
    ..l..
    .lyY.
    .lyY.
    .lyY.
    .lyY.
    .yyU.
    .yYU.
    ..Y..
    .....
  `),
] as const;
const SPIN = [0, 1, 2, 1] as const;
function coin(turn: number, cx: number, y: number): Layer {
  const rows = COIN[SPIN[((turn % 4) + 4) % 4] ?? 0] ?? COIN[0];
  return { rows, x: cx - Math.floor((rows[0]?.length ?? 0) / 2), y };
}

// ---- La montaña: monedas acostadas en ladrillo, con luz de la izquierda ------------------------------------------
const pile = (() => {
  const W = 48;
  const H = 15;
  const flat = art`
    .lyyyY.
    lyyyyYY
    .YYYYU.
  `;
  let f: Rows = Array.from({ length: H }, () => 'A'.repeat(W));
  for (let y = 0; y < H; y += 3)
    for (let x = (y / 3) % 2 ? -4 : 0; x < W; x += 7) f = overlay(f, flat, x, y);
  const shape = ellipse(W, H, 24, 14, 23, 11.5, '#');
  const dim: Readonly<Record<string, string>> = { l: 'y', y: 'Y', Y: 'U', U: 'A' };
  f = f.map((row, y) =>
    [...row]
      .map((c, x) => (shape[y]?.[x] !== '#' ? '.' : x > 33 + (y % 3) || y > 12 ? (dim[c] ?? c) : c))
      .join(''),
  );
  return finish(f, { left: null, right: null });
})();
/** La moneda grande de la suerte, clavada en la montaña, con su huellita. */
const bigCoin = finish(
  art`
    ...............
    .....lllyy.....
    ...llyyyyyYY...
    ..llyYYYYYyYY..
    ..lyYyyyyyYyY..
    .lyYyYyyYyyYYU.
    .lyYYyYYyYyYYU.
    .lyYyyYYyyyYYU.
    .yyYyYYYYyyYYU.
    .yyYyYYYYyyYYU.
    ..yyYyyyyyYYU..
    ..yYyYYYYYYUU..
    ...YYYYYYUUU...
    ...............
  `,
  { left: null, right: null },
);

// ---- Fotogramas -------------------------------------------------------------------------------------------------
const FRAMES = 12;
/** Monedas de fondo: centro, altura de salida. Caen 7 px por fotograma y repiten cada 6. */
const RAIN: readonly [cx: number, y0: number][] = [
  [5, -8],
  [24, -29],
  [10, -29],
];
interface Pose {
  eyes?: keyof typeof EYES;
  dy?: number;
  /** Brazo estirado (y cuánto cede). */
  reach?: number;
  /** Altura de la moneda que atrapa y cuánto giró. */
  prize?: readonly [y: number, turn: number, cx?: number];
  glint?: keyof typeof GLINT;
}
const POSES: readonly Pose[] = [
  { prize: [-8, 0] },
  { prize: [-3, 1], reach: 1 },
  { prize: [4, 2], reach: 0 },
  { prize: [10, 3], reach: 0 },
  { prize: [14, 0], reach: 1, eyes: 'happy', dy: 1 },
  { prize: [13, 0], reach: 0, eyes: 'happy', glint: 'small' },
  { prize: [13, 0], reach: 0, eyes: 'happy', glint: 'big' },
  { prize: [13, 0], reach: 0, eyes: 'happy', glint: 'small', dy: 1 },
  { prize: [6, 1], reach: 0 },
  { prize: [12, 2, 43], reach: 1 },
  { prize: [24, 3, 44] },
  { eyes: 'shut', dy: 1 },
];
function frame(t: number): Rows {
  const { eyes = 'open', dy = 0, reach, prize, glint } = POSES[t] ?? {};
  const layers: Layer[] = RAIN.flatMap(([cx, y0], i) => {
    const y = y0 + ((t + i * 3) % 6) * 7;
    return y > 30 ? [] : [coin(t + i, cx, y)];
  });
  if (prize && prize[0] > 20) layers.push(coin(prize[1], prize[2] ?? 40, prize[0]));
  if (reach !== undefined) layers.push({ rows: arm(reach), x: 0, y: 0 });
  layers.push(
    { rows: body, x: 6, y: 24 },
    { rows: head(eyes), x: 3, y: 4 + dy },
    { rows: collar, x: 10, y: 27 + dy },
    { rows: pile, x: 0, y: 33 },
    { rows: paw, x: 10, y: 33 },
    ...(reach === undefined ? [{ rows: paw, x: 24, y: 33 }] : []),
    { rows: medal, x: 16, y: 28 + dy },
    { rows: bigCoin, x: 29, y: 34 },
  );
  if (prize && prize[0] <= 20) layers.push(coin(prize[1], prize[2] ?? 40, prize[0]));
  if (glint) layers.push({ rows: GLINT[glint], x: 41, y: 11 });
  return compose(48, 48, layers);
}

export const jackpot = defineSprite({
  id: 'cat_jackpot',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Llueven monedas; ve venir una, la atrapa contento y la tira a su montaña.
    idle: {
      fps: 8,
      loop: true,
      frames: POSES.map((_, t) => hold(frame(t), t < FRAMES - 1 ? 120 : 150)),
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  const h = litIcon({
    ch: 'y',
    ramps: FUR.gold,
    ear: [
      [2.8, 1.5],
      [2, 10],
      [9.5, 7],
    ],
    inner: [
      [3.8, 4.4],
      [3.8, 9],
      [7.2, 7.4],
    ],
    tufts: [
      [
        [3, 15],
        [0.4, 18],
        [5, 20],
      ],
    ],
  });
  let r = finish(iconFace(h, iconEyeIris('h', 'g'), undefined, -1), { y0: 7, y1: 19 });
  r = overlay(r, outline(['..........', '.ttrrrrRR.', '..........']), 7, 20);
  const small = outline(art`
    .......
    ..lyY..
    .lyyYY.
    .yyYYU.
    ..YYU..
    .......
  `);
  return overlay(overlay(r, small, 0, 18), small, 17, 18);
})();

export const jackpotIcon = defineSprite({
  id: 'cat_jackpot_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
