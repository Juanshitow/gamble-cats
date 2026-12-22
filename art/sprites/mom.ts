/**
 * Mamá gata (96×96): gata calicó (crema con manchas naranja y negra), moño de terciopelo y una
 * medalla dorada con una huellita. Se arma por partes (cola, cuerpo, patitas, cabeza, moño) para
 * animar moviendo solo lo necesario: la cabeza baja 1 px al respirar, los ojos parpadean, etc.
 * Las siluetas grandes salen de formas (superelipses, polígonos); los detalles son texto a mano.
 */
import {
  art,
  blank,
  blobStarts,
  compose,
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
  shade,
  stroke,
  symmetric,
  type Rows,
} from './dsl.ts';
import { rimLight, softOutline, volume, type Ramps } from './volume.ts';
import { MOM_HEAD_DY } from '../backgrounds/casinoLayout.ts';

const SIZE = 96;

/** Colores propios de Mamá: sombras que van hacia el malva, iris ámbar y las dos luces de neón. */
const LEGEND = {
  d: 'fur_cream_1',
  D: 'fur_cream_0',
  Q: 'fur_orange_0',
  n: 'fur_black_1',
  B: 'night_2',
  K: 'line_warm',
  i: 'pastel_blue',
  m: 'rare_mythic',
  v: 'velvet_0',
} as const;

const FUR: Ramps = {
  c: ['C', 'c', 'd', 'D'],
  o: ['o', 'o', 'O', 'Q'],
  O: ['O', 'O', 'Q', 'Q'],
  b: ['n', 'b', 'b', 'B'],
};

// ---- Cabeza (76×54; contenido 68 de ancho más los mechones de los cachetes) -------------------
const HEAD_HALF = 38;
const HEAD_ROWS = 54;
const HEAD_W = HEAD_HALF * 2;
/** Margen de los mechones: la cabeza en sí empieza en esta columna. */
const M = 3;

type Points = readonly [number, number][];
const move = (pts: Points, dx: number): Points => pts.map(([x, y]) => [x + dx, y]);
const mirrorX = (pts: Points): Points => pts.map(([x, y]) => [HEAD_W - x, y]);

/** Oreja izquierda; al sacudirse, la punta va hacia afuera. */
const earShape = (twitch: number): Points => [
  [9 + M - twitch * 3, 0.5 + twitch * 2],
  [2.5 + M, 17],
  [8 + M, 26],
  [27 + M, 14],
];
const innerEar = (twitch: number): Points => [
  [10 + M - twitch * 3, 5 + twitch * 2],
  [6.5 + M, 16],
  [18 + M, 12.5],
];
/** Mechones de los cachetes: dos puntas que asoman a cada lado. */
const TUFTS: readonly Points[] = [
  [
    [8, 32],
    [1, 38.5],
    [10, 41],
  ],
  [
    [8, 38],
    [2.5, 44.5],
    [14, 46],
  ],
];

/** Une varias formas en una máscara (#). */
function mask(w: number, h: number, shapes: readonly Rows[]): Rows {
  return shapes.reduce((acc, s) => overlay(acc, recolor(s, { o: '#' })), blank(w, h));
}

const PATCH: Points = move(
  [
    [9, -1],
    [-2, 18],
    [8, 27],
    [29, 13],
  ],
  M,
);
const orangePatch = mask(HEAD_W, HEAD_ROWS, [
  polygon(HEAD_W, HEAD_ROWS, PATCH, 'o'),
  polygon(HEAD_W, HEAD_ROWS, move(PATCH, -4), 'o'),
  ellipse(HEAD_W, HEAD_ROWS, 13 + M, 17, 14, 7.5, 'o'),
  ellipse(HEAD_W, HEAD_ROWS, 5 + M, 25, 7, 9, 'o'),
]);
const blackPatch = mask(HEAD_W, HEAD_ROWS, [
  polygon(HEAD_W, HEAD_ROWS, mirrorX(PATCH), 'o'),
  ellipse(HEAD_W, HEAD_ROWS, 54 + M, 16.5, 10, 6, 'o'),
  ellipse(HEAD_W, HEAD_ROWS, 63 + M, 23, 6, 7, 'o'),
]);

// Rayitas atigradas sobre la mancha naranja.
const stripes = art`
  ....OOOOO...
  ..OOOOOOO...
  ............
  .OOOOOOO....
  OOOOOO......
  ............
  OOOO........
  .OO.........
`;

/** Pelitos claros que salen de la base de la oreja. */
const earHair = art`
  c..c...
  cc.cc..
  .cc.cc.
  .ccccc.
`;

function headBase(twitch: number): Rows {
  let half = halfShape(
    HEAD_HALF,
    blobStarts(HEAD_HALF - M, HEAD_ROWS, 11, 51, 2.3, 3.2).map((s) => (s === null ? null : s + M)),
    'c',
  );
  for (const tuft of TUFTS) half = overlay(half, polygon(HEAD_HALF, HEAD_ROWS, tuft, 'c'));
  const withEar = (t: number): Rows =>
    overlay(half, polygon(HEAD_HALF, HEAD_ROWS, earShape(t), 'c'));
  const right = symmetric(withEar(0)).map((row) => row.slice(HEAD_HALF));
  let h: Rows = withEar(twitch).map((row, y) => row + (right[y] ?? ''));
  h = recolorMask(h, orangePatch, 0, 0, { c: 'o' });
  h = recolorMask(h, blackPatch, 0, 0, { c: 'b' });
  h = overlay(h, stripes, 14 + M, 12);
  h = volume(h, { cx: HEAD_HALF - 1, cy: 30, rx: 39, ry: 27 }, FUR, undefined, {
    light: 0.97,
    base: 0.1,
    shade: -0.22,
  });
  // Orejas por dentro: rosa con el fondo en sombra y pelitos.
  h = overlay(h, polygon(HEAD_W, HEAD_ROWS, innerEar(twitch), 'p'));
  h = overlay(h, polygon(HEAD_W, HEAD_ROWS, mirrorX(innerEar(0)), 'p'));
  h = recolor(h, { p: 'P' }, { x: 0, y: 0, w: HEAD_W, h: 9 });
  h = overlay(h, recolor(earHair, { c: 'o' }), 10 + M, 11);
  h = overlay(h, recolor(mirror(earHair), { c: 'n' }), HEAD_W - 17 - M, 11);
  return h;
}

// ---- Cara ------------------------------------------------------------------------------------
const EYE_L = { x: 11 + M, y: 25 };
const EYE_R = { x: HEAD_W - 11 - M - 14, y: 25 };

// Ojos (14×14): párpado con pestañas, brillo grande, y el iris ámbar que se enciende hacia abajo.
const eyeOpen = art`
  ....kkkkkk....
  ..kkkkkkkkkk..
  .kkwwwkkkkkkk.
  .kwwwwwkkkkkk.
  kkwwwwwkkkkkkk
  kkwwwwwkkkkkkk
  kkkwwwkkkkkkUk
  kUkkkkkkkkkkUk
  kUUkkkkkkkkUYk
  kYUUkkkkkkUYYk
  kYYYUUUUUUYwwk
  .kyyYYYYYYywk.
  ..kyyyllyyyk..
  ...kkkkkkkk...
`;
const lashes = art`
  .k...
  ..k..
  k..k.
  .kkk.
`;

const eyeBlink = art`
  ..............
  ..............
  ..............
  ..............
  ..............
  ..............
  ..............
  ..............
  k............k
  .kk........kk.
  ...kkkkkkkk...
  ..............
  ..............
  ..............
`;

const eyeHappy = art`
  ..............
  ..............
  ..............
  ..............
  .....kkkk.....
  ...kkk..kkk...
  ..kk......kk..
  .kk........kk.
  .k..........k.
  ..............
  ..............
  ..............
  ..............
  ..............
`;

const nose = art`
  PppppP
  .PppP.
  ..PP..
`;

const mouthSmile = art`
  ....KK....
  K...KK...K
  KKKK..KKKK
  .KK....KK.
`;

const mouthOpen = art`
  ....KK....
  .KKKttKKK.
  ...KppK...
  ...KppK...
  ....KK....
`;

const blush = art`
  .p.p.p
  p.p.p.
  .p.p.p
`;

type Eyes = 'open' | 'blink' | 'happy';
type Mouth = 'smile' | 'open';

function head(eyes: Eyes, mouth: Mouth, twitch: number): Rows {
  const eye = eyes === 'open' ? eyeOpen : eyes === 'blink' ? eyeBlink : eyeHappy;
  let h = headBase(twitch);
  h = overlay(h, eye, EYE_L.x, EYE_L.y);
  h = overlay(h, eye, EYE_R.x, EYE_R.y);
  if (eyes === 'open') {
    h = overlay(h, lashes, EYE_L.x - 3, EYE_L.y - 1);
    h = overlay(h, mirror(lashes), EYE_R.x + 12, EYE_R.y - 1);
  }
  h = overlay(h, nose, HEAD_HALF - 3, 37);
  h = overlay(h, mouth === 'smile' ? mouthSmile : mouthOpen, HEAD_HALF - 5, 40);
  h = overlay(h, blush, 6 + M, 41);
  h = overlay(h, mirror(blush), HEAD_W - 12 - M, 41);
  h = outline(h);
  h = rimLight(h, { side: 'left', ch: 'i', lines: 'kK', y0: 20, y1: 47 });
  h = rimLight(h, { side: 'right', ch: 'p', lines: 'kK', y0: 4, y1: 49 });
  return softOutline(h, 'k', 'K');
}

/** Bigotes: van encima de todo y asoman por los costados. */
const whiskers = art`
  CCC.......
  ...CCCC...
  .......CCC
  ..........
  ....CCCCCC
  CCCC......
`;

// ---- Cuerpo (66×50): pera, con ancas y pecho peludo -------------------------------------------
const BODY_HALF = 33;
const BODY_ROWS = 48;
const BODY_W = BODY_HALF * 2;

const body = (() => {
  let b = symmetric(halfShape(BODY_HALF, blobStarts(BODY_HALF, BODY_ROWS, 1, 46, 1.65, 3.4), 'c'));
  b = recolorMask(b, ellipse(BODY_W, BODY_ROWS, 9, 33, 13, 13, '#'), 0, 0, { c: 'o' });
  b = recolorMask(b, ellipse(BODY_W, BODY_ROWS, 53, 18, 9, 8, '#'), 0, 0, { c: 'b' });
  // Sombra que la cabeza deja sobre el pecho.
  b = volume(
    b,
    { cx: BODY_HALF - 2, cy: 27, rx: 33, ry: 25 },
    FUR,
    (x, y) => (Math.hypot((x - BODY_HALF) / 30, (y + 4) / 15) < 1 ? 1 : 0),
    { light: 0.95, base: 0.22, shade: -0.14 },
  );
  // Ancas: un arco a cada lado, con su borde de luz.
  for (const side of [-1, 1]) {
    const cx = BODY_HALF + side * 22;
    for (let a = -150; a <= -20; a += 2) {
      const rad = (a * Math.PI) / 180;
      const x = Math.round(cx + side * -1 * Math.cos(rad) * -13);
      const y = Math.round(40 + Math.sin(rad) * 14);
      const under = b[y]?.[x] ?? '.';
      if (under === '.') continue;
      b = overlay(b, [under === 'o' || under === 'O' || under === 'Q' ? 'Q' : 'D'], x, y);
    }
  }
  // Pecho peludo.
  b = overlay(
    b,
    art`
      CCCCCCCCCCCCCCCCCC
      .CCCCCCCCCCCCCCCC.
      CCCCCCCCCCCCCCCCCC
      .CCCCCCCCCCCCCCCc.
      ..CCCCCCCCCCCCCc..
      .CC.CCCCCCCCCc.c..
      .....CCCCCCCc.....
      ....CC.CCCc.c.....
      .......CCc........
      ........c.........
    `,
    BODY_HALF - 9,
    9,
  );
  b = outline(b);
  b = rimLight(b, { side: 'left', ch: 'i', lines: 'kK', y0: 14, y1: 42 });
  b = rimLight(b, { side: 'right', ch: 'p', lines: 'kK', y0: 10, y1: 44 });
  return softOutline(b, 'k', 'K');
})();

// ---- Patitas delanteras (17×13) ----------------------------------------------------------------
const paw = (() => {
  let p = ellipse(17, 13, 8.5, 7, 7.5, 5.5, 'c');
  p = volume(p, { cx: 8, cy: 6, rx: 9, ry: 8 }, FUR);
  p = overlay(
    p,
    art`
      K....K
      K....K
      K....K
    `,
    5,
    8,
  );
  return softOutline(outline(p), 'k', 'K');
})();

// ---- Cola: gruesa, atigrada, con la punta negra. Se mece de verdad (la curva cambia) -----------
const TAIL_W = 34;
const TAIL_H = 50;
function tail(sway: number): Rows {
  const pts: [number, number][] = [
    [3, 44],
    [13, 45],
    [21, 41],
    [25 + sway * 0.2, 32],
    [24 + sway * 0.5, 22],
    [21 + sway * 0.8, 14],
    [22 + sway, 8],
    [25 + sway * 1.3, 5],
  ];
  let t = stroke(TAIL_W, TAIL_H, pts, 4.1, 'o');
  t = recolor(t, { o: 'b' }, { x: 0, y: 0, w: TAIL_W, h: 13 });
  for (const y of [17, 24, 31]) t = recolor(t, { o: 'O' }, { x: 0, y, w: TAIL_W, h: 3 });
  for (const x of [8, 14]) t = recolor(t, { o: 'O' }, { x, y: 38, w: 3, h: 12 });
  t = shade(t, { side: 'right', depth: 2, from: 'o', to: 'O' });
  t = shade(t, {
    side: 'right',
    depth: 2,
    from: 'O',
    to: 'Q',
    region: { x: 0, y: 15, w: TAIL_W, h: 30 },
  });
  t = shade(t, { side: 'left', depth: 1, from: 'b', to: 'n' });
  t = outline(t);
  t = rimLight(t, { side: 'right', ch: 'p', lines: 'kK', y0: 4, y1: 40 });
  return softOutline(t, 'k', 'K');
}

// ---- Moño de terciopelo (26×15) y medalla con huellita (14×14) --------------------------------
const bow = art`
  .kkkk................kkkk.
  ktttrkk............kkttrrk
  kttttrrkk........kkttrrrRk
  ktrttttrrkkkkkkkkrttrrrRRk
  ktrrRttttrkyllyYkttrRrrRRk
  ktrRrrrrrRklyyyYkrrrrRrRvk
  ktrrRRRRRvkyytyYkvRRRrrRvk
  ktrRrrrrRRkyyyYUkrrrrRrRvk
  ktrrRrrRRRkYYYUUkRrrRrrRvk
  krrrrrRRkkkkkkkkkkRRrrRRvk
  krrrRRkk..krRRrRk.kkRRRvvk
  krRRkk...krrRkRRrk..kkvvvk
  .kkkk....krRk.kRRvk...kkk.
  .........kkk...kkkk.......
`;

const medal = (() => {
  let m = ellipse(14, 14, 7, 7, 5.8, 5.8, 'y');
  m = shade(m, { side: 'right', depth: 2, from: 'y', to: 'Y' });
  m = shade(m, { side: 'bottom', depth: 2, from: 'y', to: 'Y' });
  m = shade(m, { side: 'top', depth: 1, from: 'y', to: 'l' });
  m = shade(m, { side: 'left', depth: 1, from: 'y', to: 'l' });
  m = overlay(
    m,
    art`
      ..U..U..
      ..U..U..
      U......U
      U..UU..U
      ..UUUU..
      ..UUUU..
    `,
    3,
    4,
  );
  return outline(m);
})();

/** Aro dorado en la oreja izquierda. */
const earring = art`
  .kkk.
  kylyk
  ky.Yk
  kyYYk
  .kkk.
`;

// ---- Ensamblado --------------------------------------------------------------------------------
interface Pose {
  headDy?: number;
  eyes?: Eyes;
  mouth?: Mouth;
  /** Cuánto se inclina la cola (−3 a 3). */
  sway?: number;
  /** Sacudida de la oreja izquierda (0 o 1). */
  twitch?: number;
}

const HEAD_X = SIZE / 2 - HEAD_HALF;
const HEAD_Y = 2;

function mom({ headDy = 0, eyes = 'open', mouth = 'smile', sway = 0, twitch = 0 }: Pose): Rows {
  const hy = HEAD_Y + headDy;
  return compose(SIZE, SIZE, [
    { rows: tail(sway), x: 62, y: SIZE - TAIL_H - 1 },
    { rows: body, x: SIZE / 2 - BODY_HALF, y: SIZE - BODY_ROWS },
    { rows: paw, x: 30, y: SIZE - 13 },
    { rows: paw, x: 49, y: SIZE - 13 },
    { rows: head(eyes, mouth, twitch), x: HEAD_X, y: hy },
    { rows: whiskers, x: 6, y: hy + 37 },
    { rows: mirror(whiskers), x: SIZE - 16, y: hy + 37 },
    { rows: earring, x: HEAD_X + 5 - twitch, y: hy + 15 },
    { rows: medal, x: SIZE / 2 - 7, y: 63 },
    { rows: bow, x: SIZE / 2 - 13, y: 51 + headDy },
  ]);
}

const IDLE_MS = 230;
const BLINK_AT = 9;
const TWITCH_AT: readonly number[] = [6, 7];

export const mamaCat = defineSprite({
  id: 'mom',
  group: 'mamá',
  size: [SIZE, SIZE],
  legend: { ...LEGEND, P: 'plum_3' },
  animations: {
    // Respira (la cabeza baja 1 px), la cola se mece en 12 pasos, sacude una oreja y parpadea.
    idle: {
      fps: 4,
      loop: true,
      frames: MOM_HEAD_DY.idle.map((headDy, i) =>
        hold(
          mom({
            headDy,
            sway: Math.round(3 * Math.sin((i / MOM_HEAD_DY.idle.length) * Math.PI * 2) * 10) / 10,
            twitch: TWITCH_AT.includes(i) ? 1 : 0,
            eyes: i === BLINK_AT ? 'blink' : 'open',
          }),
          i === BLINK_AT ? 140 : TWITCH_AT.includes(i) ? 90 : IDLE_MS,
        ),
      ),
    },
    // Click: se aplasta feliz (^ ^), rebota hacia arriba y vuelve.
    click: {
      fps: 20,
      loop: false,
      frames: [
        hold(mom({ headDy: MOM_HEAD_DY.click[0], eyes: 'happy', mouth: 'open', sway: -2 }), 70),
        hold(mom({ headDy: MOM_HEAD_DY.click[1], mouth: 'open', sway: 2 }), 60),
        hold(mom({ headDy: MOM_HEAD_DY.click[2] }), 60),
      ],
    },
  },
});

// ---- Cojín de terciopelo donde se sienta Mamá (116×30) ---------------------------------------
const CUSHION_HALF = 58;
const CUSHION_ROWS = 30;

const tassel = art`
  .kkkk.
  klyyYk
  kyyYUk
  .kkkk.
  klyYUk
  klyYUk
  klyYUk
  kyYyUk
  kyYyUk
  kyYYUk
  kYUYUk
  .k.k.k
`;

const cushionRows = (() => {
  const starts = blobStarts(CUSHION_HALF, CUSHION_ROWS, 1, 27, 2.2, 2.8);
  let c = symmetric(halfShape(CUSHION_HALF, starts, 'r'));
  const w = CUSHION_HALF * 2;
  // Arriba, la tela iluminada con dos arrugas; al costado, gajos que se oscurecen hacia la derecha.
  c = c.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch !== 'r') return ch;
        const u = (x + 0.5 - CUSHION_HALF) / CUSHION_HALF;
        const seam = 10 + Math.round(2.4 * (1 - u * u));
        if (y < seam) return y < 2 ? 'e' : u > 0.55 || y > seam - 3 ? 'r' : 't';
        if (y === seam) return u < 0.3 ? 'l' : 'y';
        if (y === seam + 1) return u < 0.3 ? 'y' : 'Y';
        if (y === seam + 2) return 'v';
        // Gajos: el lomo de cada uno mira a la luz y el pliegue queda oscuro.
        const t = ((x + 5) % 12) / 12;
        const fold = t < 0.1 ? 3 : t < 0.28 ? 1 : t < 0.55 ? 0 : t < 0.8 ? 1 : 2;
        const tone = fold + (u > 0.35 ? 1 : 0) + (y > 23 ? 1 : 0);
        return 'trRv'[Math.min(3, tone)] ?? 'r';
      })
      .join(''),
  );
  c = outline(c);
  c = overlay(c, tassel, 3, 12);
  return overlay(c, tassel, w - 9, 12);
})();

export const momCushion = defineSprite({
  id: 'mom_cushion',
  group: 'mamá',
  size: [CUSHION_HALF * 2, CUSHION_ROWS],
  legend: { v: 'velvet_0', e: 'pink' },
  animations: { default: { fps: 1, loop: false, frames: [cushionRows] } },
});

export const MOM_SPRITES = [mamaCat, momCushion];
