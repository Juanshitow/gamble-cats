/**
 * Gaticornio (Mítico, pedido especial del dueño: fiel al boceto): gatita blanca de cara color
 * crema, ojazos con pestañas, cuerno dorado en espiral rodeado de una melena de pétalos pastel,
 * collar de encaje negro con una estrella dorada, manchitas crema y la punta de la cola rosa.
 * "Concede un deseo al día. Siempre pide atún."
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
  recolorMask,
  shade,
  type Rows,
} from '../dsl.ts';
import { catBody, catHead, catTail, EYES, eyeDark, nose } from './parts.ts';

const SIZE = 48;
/** Los pastel de la melena (ver docs/ARTE_Y_SONIDO.md §3); el rosa es `p` y el amarillo `l`. */
const LEGEND = { B: 'pastel_blue', L: 'pastel_lilac', M: 'pastel_mint' } as const;
const FUR = { base: 'w', shade: 'q', deep: 's' };
const HEAD = { x: 6, y: 10 } as const;

// ---- Cabeza: blanca, con la cara crema ---------------------------------------------------------
const faceMask = ellipse(30, 18, 15, 10, 14, 9.5, '#');

/** Pestañas (afuera y arriba de cada ojo) para el ojo izquierdo; el derecho es el espejo. */
const lashes = art`
  k..
  .kk
`;

const eyeShut = art`
  ......
  ......
  ......
  k....k
  .kkkk.
  ......
  ......
`;

const mouthSmile = art`
  k..kk..k
  .kk..kk.
  ..kppk..
  ...kk...
`;

function head(eyes: Rows): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, faceMask, 3, 9, { w: 'c', q: 'c' });
  h = overlay(h, eyes, EYES.left.x, EYES.left.y);
  h = overlay(h, eyes, EYES.right.x, EYES.right.y);
  h = overlay(h, lashes, EYES.left.x - 2, EYES.left.y - 1);
  h = overlay(h, mirror(lashes), EYES.right.x + 4, EYES.right.y - 1);
  h = overlay(h, nose, 16, 18);
  h = overlay(h, mouthSmile, 14, 20);
  h = overlay(h, art`ppp`, 4, 20);
  h = overlay(h, art`ppp`, 29, 20);
  return outline(h);
}

// ---- Cuerno en espiral y melena de pétalos -----------------------------------------------------
const horn = (() => {
  let h = polygon(
    10,
    13,
    [
      [4, 0],
      [6, 0],
      [9.5, 12.5],
      [0.5, 12.5],
    ],
    'y',
  );
  // La espiral: franjas que suben en diagonal; luz a la izquierda, sombra a la derecha.
  h = h.map((row, y) =>
    [...row]
      .map((ch, x) => (ch === 'y' && (y + Math.floor(x * 0.7)) % 4 === 0 ? 'Y' : ch))
      .join(''),
  );
  h = shade(h, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  h = shade(h, { side: 'left', depth: 1, from: 'y', to: 'l' });
  return outline(h);
})();

/** Pétalos: [ángulo en grados (0 = derecha, 90 = abajo), largo, color]. */
const PETALS: readonly [number, number, string][] = [
  [-145, 8, 'p'],
  [-35, 8, 'L'],
  [175, 9, 'L'],
  [5, 9, 'l'],
  [140, 8.5, 'B'],
  [40, 8.5, 'M'],
  [90, 8, 'L'],
];

function petal(angle: number, len: number, color: string): Rows {
  const a = (angle * Math.PI) / 180;
  const c = 12;
  const at = (r: number, side: number): [number, number] => [
    c + Math.cos(a) * r - Math.sin(a) * side,
    c + Math.sin(a) * r + Math.cos(a) * side,
  ];
  let leaf = polygon(
    24,
    24,
    [at(1, 0), at(len * 0.45, 2.4), at(len, 0), at(len * 0.45, -2.4)],
    color,
  );
  // Un brillo blanco cerca de la base.
  const [hx, hy] = at(3.2, 0);
  leaf = overlay(leaf, art`w`, Math.floor(hx), Math.floor(hy));
  return outline(leaf);
}

const mane = (() => {
  let m: Rows = Array.from({ length: 24 }, () => '.'.repeat(24));
  // Cada pétalo con su contorno, para que se separen; el último (el que baja por la frente) queda
  // adelante.
  for (const [angle, len, color] of PETALS) m = overlay(m, petal(angle, len, color));
  return m;
})();

// ---- Collar de encaje con estrella -------------------------------------------------------------
const collar = (() => {
  let c = ellipse(30, 5, 15, 2.5, 13.5, 2.6, 'b');
  // Encaje: puntitos claros en damero.
  c = c.map((row, y) =>
    [...row].map((ch, x) => (ch === 'b' && (x + y) % 3 === 0 ? 'S' : ch)).join(''),
  );
  return outline(c);
})();

const star = outline(art`
  ...y...
  ..yyY..
  yyylyYY
  .yyyYY.
  ..yyY..
  .yY.YY.
  .Y...Y.
`);

// ---- Cuerpo, patitas y cola --------------------------------------------------------------------
const SPOTS: readonly [number, number][] = [
  [19, 6],
  [20, 7],
  [21, 10],
  [20, 11],
  [18, 13],
];

const body = (() => {
  let b = catBody(FUR);
  for (const [x, y] of SPOTS) b = overlay(b, art`c`, x, y);
  return b;
})();

/** Patita delantera grande con dos deditos marcados. */
const paw = outline(art`
  .wwwww.
  wwwwwww
  wwwwwwq
  wkwkwqq
  .qqqqq.
`);

const sparkle = art`
  .w.
  wlw
  .w.
`;

function frame(eyes: Rows, breathe = 0, glint = false): Rows {
  let f = compose(SIZE, SIZE, [
    { rows: catTail(FUR, 'p'), x: 35, y: 26 },
    { rows: body, x: 11, y: 30 },
    { rows: paw, x: 14, y: 42 },
    { rows: paw, x: 26, y: 42 },
    { rows: collar, x: 9, y: 34 },
    { rows: star, x: 20, y: 36 },
    { rows: head(eyes), x: HEAD.x, y: HEAD.y + breathe },
    { rows: horn, x: 19, y: HEAD.y - 10 + breathe },
    { rows: mane, x: 12, y: HEAD.y - 9 + breathe },
  ]);
  if (glint) f = overlay(f, sparkle, 26, 0 + breathe);
  return f;
}

export const gaticornio = defineSprite({
  id: 'cat_gaticornio',
  group: 'gatos',
  size: [SIZE, SIZE],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // Como en el boceto: respira, cierra los ojos feliz y el cuerno destella de vez en cuando.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyeDark), 700),
        hold(frame(eyeDark, 1), 600),
        hold(frame(eyeShut), 220),
        hold(frame(eyeDark, 0, true), 500),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): la cabeza con el cuerno y la melena -----------------------------
const iconRows = (() => {
  const iconHeadShape = ellipse(22, 16, 11, 8.5, 10.5, 7.8, 'w');
  let h = shade(iconHeadShape, { side: 'right', depth: 1, from: 'w', to: 'q' });
  h = recolorMask(h, ellipse(16, 9, 8, 4.5, 7.5, 4.6, '#'), 3, 6, { w: 'c', q: 'c' });
  const eye = art`
    kk
    wk
    kk
  `;
  h = overlay(h, eye, 6, 7);
  h = overlay(h, eye, 14, 7);
  h = overlay(h, art`k`, 5, 6);
  h = overlay(h, art`k`, 16, 6);
  h = overlay(h, art`pp`, 10, 10);
  h = overlay(
    h,
    art`
      k..k
      .pp.
    `,
    9,
    11,
  );
  const ear = art`
    w...
    wp..
    wppw
  `;
  const cat = outline(
    compose(24, 24, [
      { rows: ear, x: 2, y: 5 },
      { rows: mirror(ear), x: 18, y: 5 },
      { rows: h, x: 1, y: 6 },
    ]),
  );
  let crown: Rows = Array.from({ length: 12 }, () => '.'.repeat(12));
  for (const [x, y, c] of [
    [2, 6, 'p'],
    [3, 7, 'L'],
    [8, 6, 'M'],
    [7, 7, 'l'],
    [5, 8, 'L'],
    [6, 8, 'L'],
    [4, 7, 'B'],
    [9, 7, 'L'],
  ] as const) {
    crown = overlay(crown, [c], x, y);
  }
  const iconHorn = outline(art`
    ..y..
    .lyY.
    .lYY.
    lyyYY
    lYyyY
  `);
  return compose(24, 24, [
    { rows: cat, x: 0, y: 2 },
    { rows: outline(crown), x: 6, y: 1 },
    { rows: iconHorn, x: 9, y: 0 },
  ]);
})();

export const gaticornioIcon = defineSprite({
  id: 'cat_gaticornio_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
