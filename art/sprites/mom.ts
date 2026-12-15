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
import { MOM_HEAD_DY } from '../backgrounds/casinoLayout.ts';

const SIZE = 96;

// ---- Cabeza (70×54 con margen; contenido 68 de ancho) -----------------------------------------
const HEAD_HALF = 35;
const HEAD_ROWS = 54;
const HEAD_W = HEAD_HALF * 2;

/** Oreja izquierda (en coordenadas de la media cabeza). */
const EAR: readonly [number, number][] = [
  [9, 0.5],
  [2.5, 17],
  [8, 26],
  [27, 14],
];
const INNER_EAR: readonly [number, number][] = [
  [10, 4.5],
  [6.5, 16],
  [19.5, 13],
];

const headHalf = overlay(
  overlay(
    halfShape(HEAD_HALF, blobStarts(HEAD_HALF, HEAD_ROWS, 11, 51, 2.3, 3.4), 'c'),
    polygon(HEAD_HALF, HEAD_ROWS, EAR, 'c'),
  ),
  polygon(HEAD_HALF, HEAD_ROWS, INNER_EAR, 'p'),
);

/** Une varias formas en una máscara (`#`). */
function mask(w: number, h: number, shapes: readonly Rows[]): Rows {
  return shapes.reduce((acc, s) => overlay(acc, recolor(s, { o: '#' })), blank(w, h));
}

const mirrorX = (pts: readonly [number, number][]) =>
  pts.map(([x, y]) => [HEAD_W - x, y] as [number, number]);

// Mancha naranja: oreja izquierda y frente. Mancha negra: oreja derecha y un poquito de frente.
const orangePatch = mask(HEAD_W, HEAD_ROWS, [
  polygon(
    HEAD_W,
    HEAD_ROWS,
    [
      [9, -1],
      [0, 18],
      [8, 27],
      [29, 13],
    ],
    'o',
  ),
  ellipse(HEAD_W, HEAD_ROWS, 13, 17, 13, 7, 'o'),
  ellipse(HEAD_W, HEAD_ROWS, 5, 25, 6, 8, 'o'),
]);
const blackPatch = mask(HEAD_W, HEAD_ROWS, [
  polygon(
    HEAD_W,
    HEAD_ROWS,
    mirrorX([
      [9, -1],
      [0, 18],
      [8, 27],
      [29, 13],
    ]),
    'o',
  ),
  ellipse(HEAD_W, HEAD_ROWS, 53, 16, 9, 5, 'o'),
]);

// Rayitas atigradas sobre la mancha naranja.
const stripes = art`
  ...OOOO..
  .........
  .OOOOOO..
  .........
  OOOO.....
`;

const headBase = (() => {
  let h = symmetric(headHalf);
  h = recolorMask(h, orangePatch, 0, 0, { c: 'o' });
  h = recolorMask(h, blackPatch, 0, 0, { c: 'b' });
  h = overlay(h, stripes, 10, 15);
  // Sombra a la derecha y abajo (la luz viene de arriba a la izquierda), luz arriba.
  h = shade(h, { side: 'right', depth: 4, from: 'c', to: 'q' });
  h = shade(h, { side: 'right', depth: 1, from: 'q', to: 's' });
  h = shade(h, { side: 'bottom', depth: 3, from: 'c', to: 'q' });
  h = shade(h, { side: 'bottom', depth: 2, from: 'o', to: 'O' });
  h = shade(h, { side: 'top', depth: 1, from: 'o', to: 'x' });
  h = shade(h, { side: 'top', depth: 1, from: 'b', to: 'S' });
  return h;
})();

// ---- Cara ------------------------------------------------------------------------------------
const EYE_L = { x: 13, y: 26 };
const EYE_R = { x: HEAD_W - 13 - 12, y: 26 };

// Ojos grandes (12×14): brillo grande arriba-izquierda, reflejo violeta abajo y un brillo chico.
// El mismo parche para los dos: la luz viene del mismo lado (no se espeja).
const eyeOpen = art`
  ...kkkkkk...
  .kkkkkkkkkk.
  .kwwwkkkkkk.
  kwwwwwkkkkkk
  kwwwwwkkkkkk
  kwwwwwkkkkkk
  kkwwwkkkkkkk
  kkkkkkkkkkkk
  kkkkkkkkkkkk
  kkkk3333kkkk
  kkk33333wwkk
  .kk33333wwk.
  .kkk3333kkk.
  ...kkkkkk...
`;

// Parpadeo: ojo cerrado y relajado (︶). Lo transparente deja ver el pelaje de abajo.
const eyeBlink = art`
  ............
  ............
  ............
  ............
  ............
  ............
  ............
  k..........k
  .kk......kk.
  ...kkkkkk...
  ............
  ............
  ............
  ............
`;

// Feliz con los ojos cerrados (^ ^), para el click.
const eyeHappy = art`
  ............
  ............
  ............
  ............
  .....kk.....
  ....k..k....
  ...k....k...
  ..k......k..
  .k........k.
  ............
  ............
  ............
  ............
  ............
`;

const nose = art`
  pppppp
  .pppp.
  ..pp..
`;

const mouthSmile = art`
  ....kk....
  k...kk...k
  .kkk..kkk.
`;

const mouthOpen = art`
  ....kk....
  ...kppk...
  ...kppk...
  ....kk....
`;

const blush = art`
  .pppp.
  pppppp
`;

type Eyes = 'open' | 'blink' | 'happy';
type Mouth = 'smile' | 'open';

function head(eyes: Eyes, mouth: Mouth): Rows {
  const eye = eyes === 'open' ? eyeOpen : eyes === 'blink' ? eyeBlink : eyeHappy;
  let h = headBase;
  h = overlay(h, eye, EYE_L.x, EYE_L.y);
  h = overlay(h, eye, EYE_R.x, EYE_R.y);
  h = overlay(h, nose, 32, 37);
  h = overlay(h, mouth === 'smile' ? mouthSmile : mouthOpen, 30, 40);
  h = overlay(h, blush, 6, 40);
  h = overlay(h, blush, HEAD_W - 6 - 6, 40);
  return outline(h);
}

// ---- Cuerpo (62×48): pera, más angosta arriba ----------------------------------------------
const BODY_HALF = 31;
const BODY_ROWS = 48;
const BODY_W = BODY_HALF * 2;

const body = (() => {
  let b = symmetric(halfShape(BODY_HALF, blobStarts(BODY_HALF, BODY_ROWS, 1, 46, 1.7, 3), 'c'));
  b = recolorMask(b, ellipse(BODY_W, BODY_ROWS, 10, 32, 11, 12, '#'), 0, 0, { c: 'o' });
  b = recolorMask(b, ellipse(BODY_W, BODY_ROWS, 49, 17, 8, 6, '#'), 0, 0, { c: 'b' });
  b = shade(b, { side: 'right', depth: 4, from: 'c', to: 'q' });
  b = shade(b, { side: 'right', depth: 1, from: 'q', to: 's' });
  b = shade(b, { side: 'bottom', depth: 3, from: 'c', to: 'q' });
  b = shade(b, { side: 'bottom', depth: 2, from: 'o', to: 'O' });
  return outline(b);
})();

// ---- Patitas delanteras (16×13) ----------------------------------------------------------------
const paw = (() => {
  let p = ellipse(16, 13, 8, 6.5, 7, 5.5, 'c');
  p = overlay(
    p,
    art`
      k....k
      k....k
      ......
    `,
    5,
    7,
  );
  p = shade(p, { side: 'right', depth: 1, from: 'c', to: 'q' });
  p = shade(p, { side: 'bottom', depth: 2, from: 'c', to: 'q' });
  return outline(p);
})();

// ---- Cola (30×46): naranja atigrada con la punta negra; va detrás del cuerpo ---------------
const tail = (() => {
  let t = stroke(
    30,
    46,
    [
      [3, 40],
      [13, 41],
      [20, 37],
      [23, 28],
      [22, 18],
      [20, 11],
      [22, 5],
    ],
    3.6,
    'o',
  );
  t = recolor(t, { o: 'b' }, { x: 0, y: 0, w: 30, h: 9 });
  for (const y of [14, 20, 26]) t = recolor(t, { o: 'O' }, { x: 0, y, w: 30, h: 2 });
  for (const x of [8, 13]) t = recolor(t, { o: 'O' }, { x, y: 30, w: 2, h: 16 });
  t = shade(t, { side: 'right', depth: 1, from: 'o', to: 'O' });
  return outline(t);
})();

// ---- Moño de terciopelo (22×13) y medalla con huellita (13×13) ------------------------------
const bow = (() => {
  let b = symmetric(
    polygon(
      10,
      11,
      [
        [0, 0],
        [10, 4],
        [10, 7],
        [0, 11],
      ],
      'r',
    ),
  );
  b = shade(b, { side: 'top', depth: 1, from: 'r', to: 't' });
  b = shade(b, { side: 'right', depth: 3, from: 'r', to: 'R' });
  b = shade(b, { side: 'bottom', depth: 1, from: 'r', to: 'R' });
  b = overlay(
    b,
    art`
      RttR
      RtrR
      RrrR
      RrrR
      RrRR
    `,
    8,
    3,
  );
  return outline(compose(22, 13, [{ rows: b, x: 1, y: 1 }]));
})();

const medal = (() => {
  let m = ellipse(14, 14, 7, 7, 5.8, 5.8, 'y');
  m = shade(m, { side: 'right', depth: 2, from: 'y', to: 'Y' });
  m = shade(m, { side: 'bottom', depth: 2, from: 'y', to: 'Y' });
  m = shade(m, { side: 'top', depth: 1, from: 'y', to: 'l' });
  m = overlay(
    m,
    art`
      .Y..Y.
      Y....Y
      ..YY..
      .YYYY.
      ..YY..
    `,
    4,
    4,
  );
  return outline(m);
})();

// ---- Ensamblado --------------------------------------------------------------------------------
interface Pose {
  headDy?: number;
  eyes?: Eyes;
  mouth?: Mouth;
  tailDx?: number;
}

const HEAD_X = SIZE / 2 - HEAD_HALF;
const HEAD_Y = 2;
const BODY_X = SIZE / 2 - BODY_HALF;
const BODY_Y = SIZE - BODY_ROWS;

function mom({ headDy = 0, eyes = 'open', mouth = 'smile', tailDx = 0 }: Pose): Rows {
  return compose(SIZE, SIZE, [
    { rows: tail, x: 65 + tailDx, y: 48 },
    { rows: body, x: BODY_X, y: BODY_Y },
    { rows: paw, x: 31, y: SIZE - 13 },
    { rows: paw, x: 49, y: SIZE - 13 },
    { rows: head(eyes, mouth), x: HEAD_X, y: HEAD_Y + headDy },
    { rows: bow, x: SIZE / 2 - 11, y: 50 + headDy },
    { rows: medal, x: SIZE / 2 - 7, y: 62 },
  ]);
}

export const mamaCat = defineSprite({
  id: 'mom',
  group: 'mamá',
  size: [SIZE, SIZE],
  animations: {
    // Respira (la cabeza baja 1 px), mueve la cola y parpadea una vez por ciclo (~3 s).
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(mom({ headDy: MOM_HEAD_DY.idle[0] }), 900),
        hold(mom({ headDy: MOM_HEAD_DY.idle[1] }), 700),
        hold(mom({ headDy: MOM_HEAD_DY.idle[2], tailDx: 1 }), 900),
        hold(mom({ headDy: MOM_HEAD_DY.idle[3], eyes: 'blink' }), 140),
      ],
    },
    // Click: se aplasta feliz (^ ^), rebota hacia arriba y vuelve.
    click: {
      fps: 20,
      loop: false,
      frames: [
        hold(mom({ headDy: MOM_HEAD_DY.click[0], eyes: 'happy', mouth: 'open' }), 70),
        hold(mom({ headDy: MOM_HEAD_DY.click[1], mouth: 'open' }), 60),
        hold(mom({ headDy: MOM_HEAD_DY.click[2] }), 60),
      ],
    },
  },
});

// ---- Cojín de terciopelo donde se sienta Mamá (116×30) ---------------------------------------
const CUSHION_HALF = 58;
const CUSHION_ROWS = 30;

const tassel = art`
  .yy.
  yUUy
  .yy.
  .yY.
  yyYY
  yyYY
  yyYY
  yYYU
  yYYU
  yYUU
  yYUU
  .UU.
`;

const cushionRows = (() => {
  let c = symmetric(
    halfShape(CUSHION_HALF, blobStarts(CUSHION_HALF, CUSHION_ROWS, 1, 27, 2.2, 2.8), 'r'),
  );
  const w = CUSHION_HALF * 2;
  c = recolor(c, { r: 't' }, { x: 0, y: 0, w, h: 10 });
  c = recolor(c, { r: 'y' }, { x: 0, y: 10, w, h: 1 });
  c = shade(c, { side: 'right', depth: 5, from: 'r', to: 'R' });
  c = shade(c, { side: 'right', depth: 5, from: 't', to: 'r' });
  c = shade(c, { side: 'bottom', depth: 4, from: 'r', to: 'R' });
  c = shade(c, { side: 'top', depth: 1, from: 't', to: 'C' });
  c = overlay(c, tassel, 2, 11);
  c = overlay(c, recolor(tassel, { y: 'Y', Y: 'U' }), w - 6, 11);
  return outline(c);
})();

export const momCushion = defineSprite({
  id: 'mom_cushion',
  group: 'mamá',
  size: [CUSHION_HALF * 2, CUSHION_ROWS],
  animations: { default: { fps: 1, loop: false, frames: [cushionRows] } },
});

export const MOM_SPRITES = [mamaCat, momCushion];
