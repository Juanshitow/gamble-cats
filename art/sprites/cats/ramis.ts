/**
 * Ramis (Cósmico, pedido especial del dueño: fiel al boceto, en estilo chibi): un Maine Coon lila
 * con orejas altas de lince (con pincelitos en la punta), lentes negros, ojos violeta, melena en el
 * pecho y una cola enorme de plumero. A su lado flota el libro de las probabilidades, con un aura
 * violeta y páginas de galaxia que cambian de color. Guiña un ojo.
 * "Leyó el libro de las probabilidades. Ya sabe qué huevo sigue."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  mirror,
  outline,
  overlay,
  polygon,
  shade,
  stroke,
  type Rows,
} from '../dsl.ts';
import {
  catBody,
  catHead,
  catPaw,
  eyeClosed,
  eyeColored,
  iconEyeColored,
  iconHead,
  EYES,
  HEAD_H,
  HEAD_W,
  nose,
} from './parts.ts';

const SIZE = 48;
const LEGEND = {
  E: 'rare_epic',
  M: 'rare_mythic',
  N: 'rare_special',
  V: 'rare_uncommon',
  L: 'pastel_lilac',
} as const;
const FUR = { base: 's', shade: 'S', deep: 'S', light: 'q' };
/** Dónde cae la cabeza (36×26) en el fotograma; las orejas suben 10 px por encima. */
const HEAD = { x: 6, y: 10 } as const;

// ---- Cabeza: orejas de lince, mejillas peludas y lentes ----------------------------------------
/** Oreja alta (izquierda) con el interior rosado y mechones claros; el pincel va aparte. */
const ear = (() => {
  let e = polygon(
    10,
    14,
    [
      [0.5, 13.5],
      [3.5, 0.5],
      [9.5, 11],
    ],
    's',
  );
  e = overlay(
    e,
    polygon(
      10,
      14,
      [
        [2.5, 12.5],
        [4, 5],
        [7.5, 11],
      ],
      'p',
    ),
  );
  e = overlay(e, art`q`, 4, 9);
  e = overlay(e, art`q`, 5, 11);
  return shade(e, { side: 'left', depth: 1, from: 's', to: 'q' });
})();

/** Pincel de lince en la punta de la oreja (3 pelitos oscuros). */
const tuft = art`
  k.k
  .k.
`;

/** Mechones de las mejillas (lado izquierdo; el derecho es el espejo). */
const cheekFluff = art`
  ..s
  .ss
  sss
  .ss
  sss
  .ss
  ..s
`;

const glasses = (() => {
  const lens = art`
    kkkkkkkkkk
    kkkkkkkkkk
    k........k
    k........k
    k........k
    k........k
    k........k
    k........k
    .kkkkkkkk.
  `;
  let g: Rows = Array.from({ length: 9 }, () => '.'.repeat(HEAD_W));
  g = overlay(g, lens, EYES.left.x - 2, 0);
  g = overlay(g, lens, EYES.right.x - 2, 0);
  // Puente y patillas.
  g = overlay(g, ['kkkkkk'], EYES.left.x + 8, 2);
  g = overlay(g, ['kk'], EYES.left.x - 4, 2);
  g = overlay(g, ['kk'], EYES.right.x + 8, 2);
  return g;
})();

/** Boca seria de lector ("ㅅ"). */
const mouthSerious = art`
  .k..k.
  k....k
`;

function head(left: Rows, right: Rows): Rows {
  const w = HEAD_W + 4;
  let h = compose(w, HEAD_H + 12, [
    { rows: ear, x: 4, y: 0 },
    { rows: mirror(ear), x: w - 14, y: 0 },
    { rows: cheekFluff, x: 0, y: 26 },
    { rows: mirror(cheekFluff), x: w - 3, y: 26 },
    { rows: catHead(FUR), x: 2, y: 10 },
  ]);
  h = overlay(h, left, 2 + EYES.left.x, 10 + EYES.left.y);
  h = overlay(h, right, 2 + EYES.right.x, 10 + EYES.right.y);
  h = overlay(h, glasses, 2, 10 + EYES.left.y - 2);
  h = overlay(h, nose, 2 + 16, 10 + 19);
  h = overlay(h, mouthSerious, 2 + 15, 10 + 21);
  h = outline(h);
  h = overlay(h, tuft, 6, 0);
  h = overlay(h, mirror(tuft), w - 9, 0);
  h = overlay(h, art`k`, 7, 1);
  h = overlay(h, art`k`, w - 8, 1);
  return h;
}

// ---- Melena del pecho y cola de plumero --------------------------------------------------------
const bib = (() => {
  // Pelo largo y claro que cae del cuello en mechones de punta (como el boceto).
  let b = ellipse(20, 13, 10, 4, 9, 6.5, 'q');
  b = b.map((row, y) =>
    y < 7
      ? row
      : [...row].map((ch, x) => (ch === 'q' && (x % 3) + (y - 7) > 3 ? '.' : ch)).join(''),
  );
  b = overlay(b, art`w.w`, 8, 6);
  return shade(b, { side: 'right', depth: 1, from: 'q', to: 's' });
})();

function tail(sway: number): Rows {
  const pts: [number, number][] = [
    [33, 45],
    [39, 43],
    [43.5, 38],
    [45 + sway * 0.5, 32],
    [44 + sway, 26],
    [41 + sway, 23],
  ];
  let t = stroke(SIZE, SIZE, pts, 3.4, 's');
  // Puntas de pelo en el borde de afuera (cada 4 filas, un pico de 1 px).
  t = t.map((row, y) =>
    [...row].map((ch, x) => (ch === '.' && row[x - 1] === 's' && y % 4 === 1 ? 's' : ch)).join(''),
  );
  t = shade(t, { side: 'right', depth: 2, from: 's', to: 'S' });
  t = shade(t, { side: 'left', depth: 1, from: 's', to: 'q' });
  return outline(t);
}

// ---- El libro de las probabilidades (páginas de galaxia, aura violeta) -------------------------
/**
 * Libro abierto de frente: hojas crema alrededor, las dos páginas de galaxia (`g`), el lomo al
 * medio y la tapa violeta asomando abajo.
 */
const BOOK = art`
  .CCCCC..CCCCC.
  CgggggCCgggggC
  CgggggkkgggggC
  CgggggkkgggggC
  CgggggkkgggggC
  CgggggkkgggggC
  CCCCCCkkCCCCCC
  EEEEEEEE333333
`;

/** Estrellas de las páginas: cambian de color en cada fotograma (como la rareza Cósmica). */
const STAR_COLORS = ['w', 'N', 'M', 'l', 'V', 'x'] as const;
const STARS: readonly [number, number][] = [
  [2, 2],
  [4, 4],
  [1, 5],
  [9, 2],
  [11, 4],
  [12, 1],
];

function book(step: number): Rows {
  // Nebulosa: franjas violetas en diagonal sobre el fondo de noche.
  let b: Rows = BOOK.map((row, y) =>
    [...row].map((ch, x) => (ch !== 'g' ? ch : (x + y) % 5 === 0 ? '3' : '2')).join(''),
  );
  STARS.forEach(([x, y], i) => {
    b = overlay(b, [STAR_COLORS[(i + step) % STAR_COLORS.length] ?? 'w'], x, y);
  });
  // Contorno y, alrededor, el aura violeta (con margen: `outline` no agranda el lienzo).
  const framed = compose(18, 12, [{ rows: b, x: 2, y: 2 }]);
  return outline(outline(framed), 'E');
}

const sparkBig = art`
  .E.
  EwE
  .E.
`;

/** Por fotograma: altura del libro, vaivén de la cola y destellos alrededor del libro. */
const STEPS: readonly { bookY: number; sway: number; sparks: [number, number][] }[] = [
  {
    bookY: 31,
    sway: 0,
    sparks: [
      [1, 27],
      [16, 42],
    ],
  },
  {
    bookY: 29,
    sway: 1,
    sparks: [
      [16, 27],
      [1, 42],
    ],
  },
  {
    bookY: 28,
    sway: 1,
    sparks: [
      [0, 25],
      [15, 41],
    ],
  },
  {
    bookY: 30,
    sway: 0,
    sparks: [
      [17, 29],
      [2, 43],
    ],
  },
];

function frame(step: number, wink = false, blink = false): Rows {
  const s = STEPS[step] ?? STEPS[0];
  if (!s) return [];
  const open = eyeColored('E', '3');
  const shut = eyeClosed('s');
  const paw = catPaw('s', 'S');
  const layers = [
    { rows: tail(s.sway), x: 0, y: 0 },
    { rows: catBody(FUR, 'q'), x: 11, y: 30 },
    { rows: bib, x: 14, y: 30 },
    { rows: paw, x: 16, y: 42 },
    { rows: paw, x: 27, y: 42 },
    { rows: head(blink || wink ? shut : open, blink ? shut : open), x: HEAD.x - 2, y: HEAD.y - 10 },
    { rows: book(step), x: -1, y: s.bookY - 2 },
  ];
  for (const [x, y] of s.sparks) layers.push({ rows: sparkBig, x, y });
  return compose(SIZE, SIZE, layers);
}

export const ramis = defineSprite({
  id: 'cat_ramis',
  group: 'gatos',
  size: [SIZE, SIZE],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // Como en el boceto: el libro flota a su lado, la cola se mece y guiña un ojo. Las estrellas
    // del libro cambian de color en cada fotograma.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(0), 550),
        hold(frame(1), 550),
        hold(frame(2, true), 300),
        hold(frame(3), 550),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza con lentes, orejas de lince y el libro -------------------
const iconRows = (() => {
  let h = iconHead(FUR, iconEyeColored('E', '3'));
  // Lentes: marcos alrededor de los ojos (los ojos van en x 6 y 16, y 12).
  h = overlay(h, ['kkkk', 'k..k', 'k..k', 'k..k', 'kkkk'], 5, 11);
  h = overlay(h, ['kkkk', 'k..k', 'k..k', 'k..k', 'kkkk'], 15, 11);
  h = overlay(h, iconEyeColored('E', '3'), 6, 12);
  h = overlay(h, iconEyeColored('E', '3'), 16, 12);
  h = overlay(h, ['kkkkkk'], 9, 12);
  const iconEar = polygon(
    7,
    9,
    [
      [0.5, 8.5],
      [2.5, 0.5],
      [6.5, 7],
    ],
    's',
  );
  const earIn = overlay(iconEar, ['p.', 'pp'], 2, 4);
  const cat = outline(
    compose(24, 24, [
      { rows: earIn, x: 1, y: 0 },
      { rows: mirror(earIn), x: 16, y: 0 },
      { rows: h, x: 0, y: 3 },
    ]),
  );
  return compose(24, 24, [
    { rows: cat, x: 0, y: 0 },
    { rows: art`k.k`, x: 2, y: 0 },
    { rows: art`k.k`, x: 19, y: 0 },
    { rows: sparkBig, x: 0, y: 19 },
    { rows: sparkBig, x: 21, y: 17 },
  ]);
})();

export const ramisIcon = defineSprite({
  id: 'cat_ramis_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
