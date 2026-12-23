/**
 * Ramis (Cósmico, pedido especial del dueño: fiel al boceto, en estilo chibi): un Maine Coon lila con orejas
 * altas de lince (con pincelitos en la punta), lentes negros, ojos violeta, melena en el pecho y una cola
 * enorme de plumero. A su lado flota el libro de las probabilidades, con un aura violeta y páginas de galaxia:
 * pasa la hoja solo, le brillan los lentes y guiña un ojo.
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
  recolor,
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
  litHead,
  litIcon,
  pair,
  pawFront,
  stripes,
  tube,
} from './deco.ts';

const PLAIN = { left: null, right: null } as const;

// ---- Cabeza (40×36): orejas de lince, cachetes peludos y lentes --------------------------------------------------------
const headBase = (() => {
  let h = litHead({
    ch: 's',
    ramps: FUR.grey,
    half: 20,
    h: 36,
    inset: 3,
    top: 13,
    bottom: 34,
    nTop: 2.3,
    nBottom: 2.4,
    ear: [
      [7.4, 2],
      [4, 19],
      [15, 14.6],
    ],
    inner: [
      [7.8, 7],
      [6.6, 17],
      [12, 14.6],
    ],
    tufts: [
      [
        [6, 19],
        [1.8, 23],
        [6, 25],
      ],
      [
        [5, 23],
        [0.8, 27.5],
        [6, 29],
      ],
      [
        [5, 27],
        [2.4, 32],
        [10, 33],
      ],
    ],
    drop: stripes(
      40,
      36,
      [
        [
          [15, 13],
          [16, 17],
        ],
        [
          [25, 13],
          [24, 17],
        ],
        [
          [20, 12],
          [20, 17],
        ],
      ],
      0.7,
    ),
    cuts: { light: 0.93, base: 0.1, shade: -0.26 },
  });
  // Mechones claros adentro de las orejas.
  h = overlay(
    overlay(h, ['q...', '.q..', 'qq..', '.qq.', '..qq'], 8, 13),
    mirror(['q...', '.q..', 'qq..', '.qq.', '..qq']),
    28,
    13,
  );
  return h;
})();

/** Lentes negros con el vidrio apenas claro; `shine` = por dónde va el reflejo que los cruza. */
function glasses(rows: Rows, shine: number | null): Rows {
  const frameRows = art`
    .kkkkkkkk.
    kkkkkkkkkk
    k........k
    k........k
    k........k
    k........k
    k........k
    k........k
    k........k
    .kkkkkkkk.
  `;
  let g = pair(rows, frameRows, 7, 18);
  g = overlay(overlay(overlay(g, ['kkkkkk'], 17, 20), ['kkk'], 4, 20), ['kkk'], 33, 20);
  // Filo de luz en el armazón.
  g = overlay(overlay(g, ['nnn'], 9, 18), ['nnn'], 25, 18);
  if (shine === null) return g;
  return g.map((row, y) =>
    y < 20 || y > 26
      ? row
      : [...row]
          .map((c, x) => {
            const glass = (x > 7 && x < 16) || (x > 23 && x < 32);
            const d = x + (y - 20) * 0.8 - shine;
            return glass && ((d >= 0 && d < 3) || (d >= 4.4 && d < 5.4)) ? 'w' : c;
          })
          .join(''),
  );
}
const serious = art`
  .PppP.
  ..PP..
  .K..K.
  K....K
`;
const OPEN = eyeIris('E', 'Z');
type Mood = 'open' | 'wink' | 'shut';
const MOODS: Readonly<Record<Mood, readonly [left: Rows, right: Rows]>> = {
  open: [OPEN, OPEN],
  wink: [eyeHappy, OPEN],
  shut: [eyeSleepy, eyeSleepy],
};
function head(mood: Mood, shine: number | null): Rows {
  const [left, right] = MOODS[mood];
  let h = pair(headBase, left, 8, 19, right);
  h = glasses(h, shine);
  h = overlay(h, serious, 17, 28);
  h = pair(h, cheek, 7, 29);
  h = finish(h, { y0: 6, y1: 33 });
  // Pincelitos de lince.
  const brush = ['K.k', 'kk.', '.k.'];
  return overlay(overlay(h, brush, 6, 0), mirror(brush), 31, 0);
}

// ---- Cuerpo, melena del pecho y cola de plumero ---------------------------------------------------------------------------
const body = finish(
  volume(
    ellipse(28, 20, 14, 11, 12, 10.5, 's').map((r, y) => (y > 17 ? '.'.repeat(28) : r)),
    { cx: 13, cy: 9, rx: 13, ry: 12 },
    FUR.grey,
  ),
  { left: null, y0: 3, y1: 16 },
);
/** Pelo largo y claro que cae del cuello en mechones de punta. */
const bib = finish(
  art`
    ...................
    .wwwwwwqqqqqqqqqss.
    .wwwwwwwqqqqqqqsss.
    .wwwwwwwwqqqqqqqss.
    ..wwwwwwwqqqqqqss..
    ..wwqwwwwqqqsqqss..
    ...wqqwwwqqqssqs...
    ...qs.wwwqqq.sss...
    ....s.wwqqqs..s....
    .......wqqs........
    .......qqs.........
    ........s..........
    ...................
  `,
  PLAIN,
);
const paw = pawFront('s', 'S');
function tail(sway: number): Rows {
  let t = tube(
    48,
    48,
    [
      [32, 45, 3],
      [38, 43, 4.2],
      [41.6, 37, 5],
      [41.8 + sway * 0.5, 30, 5],
      [42.4 + sway, 24, 3.8],
      [44 + sway, 18.4, 0.8],
    ],
    's',
  );
  // Mechones del borde de afuera: picos que apuntan hacia arriba.
  t = t.map((row, y) =>
    [...row]
      .map((c, x) => (c === '.' && y > 20 && row[x - 1] === 's' && y % 5 < 2 ? 's' : c))
      .join(''),
  );
  t = volume(t, { cx: 38, cy: 30, rx: 11, ry: 17 }, FUR.grey, (x, y) =>
    (x * 2 + y) % 13 === 0 && x > 37 ? 1 : 0,
  );
  return finish(t, { left: null, y0: 20, y1: 44 });
}

// ---- El libro de las probabilidades ------------------------------------------------------------------------------------------
/** Abierto de frente: hojas crema que se curvan hacia el lomo, páginas de galaxia (`g`) y tapa violeta. */
const BOOK = art`
  ..CCCCCc.cCCCCCc..
  .CggggggCggggggc..
  .CggggggcggggggcE.
  ECggggggcggggggcE.
  ECggggggcggggggcZ.
  ECggggggcggggggcZ.
  ECggggggcggggggcZ.
  ECCCCCcccCCCCCcdZ.
  EELEEEZddZEEEEEZZ.
  .EEEEEEZZEEEZZZZ..
`;
/** La hoja que pasa: se levanta a la derecha, se para en el lomo y cae a la izquierda. */
const PAGE: readonly Layer[] = [
  {
    rows: ['....CCCC', '..CCCCCc', '.CCCCCcc', '.CCCCccd', '.CCCcc..', '.Ccc....', '.c......'],
    x: 8,
    y: -2,
  },
  { rows: ['.C..', '.Cc.', '.Cc.', '.Cc.', '.Cc.', '.Cc.', '.Cc.', '.Cd.', '..d.'], x: 7, y: -3 },
  {
    rows: ['CCCC....', 'CCCCCc..', 'CCCCCcc.', 'cCCCCcc.', '..cCCcc.', '....cCc.', '......c.'],
    x: 1,
    y: -2,
  },
];
const STAR_COLORS = ['w', 'N', 'm', 'l', 'H', 'x'] as const;
const STARS: readonly (readonly [x: number, y: number])[] = [
  [3, 2],
  [6, 4],
  [2, 5],
  [10, 5],
  [13, 3],
  [11, 2],
];
function book(step: number, page: number | null): Rows {
  // Nebulosa: franjas violetas en diagonal sobre el fondo de noche.
  let b: Rows = BOOK.map((row, y) =>
    [...row]
      .map((c, x) =>
        c !== 'g' ? c : (x + y + step) % 7 < 1 ? 'Z' : (x + y + step) % 7 < 3 ? '3' : '1',
      )
      .join(''),
  );
  STARS.forEach(([x, y], i) => {
    b = overlay(b, [STAR_COLORS[(i + step) % STAR_COLORS.length] ?? 'w'], x, y);
  });
  const leaf = page === null ? undefined : PAGE[page];
  const framed = compose(22, 18, [
    { rows: b, x: 2, y: 6 },
    ...(leaf ? [{ rows: outline(compose(18, 14, [{ ...leaf, y: leaf.y + 4 }])), x: 2, y: 2 }] : []),
    // La hoja tapa su propio contorno donde se une al libro.
    ...(leaf ? [{ rows: leaf.rows, x: leaf.x + 2, y: leaf.y + 6 }] : []),
  ]);
  return outline(outline(framed), 'E');
}
const violet = (size: keyof typeof GLINT): Rows => recolor(GLINT[size], { w: 'L', l: 'w' });
const SPARKS: readonly (readonly [x: number, y: number])[] = [
  [-1, 25],
  [17, 43],
  [18, 26],
  [0, 43],
];

interface Pose {
  mood?: Mood;
  dy?: number;
  sway?: number;
  /** Altura del libro flotante. */
  bookY?: number;
  page?: number;
  shine?: number;
}
function frame({ mood = 'open', dy = 0, sway = 0, bookY = 0, page, shine }: Pose, t: number): Rows {
  const spark = (i: number, size: keyof typeof GLINT): Layer => {
    const [x, y] = SPARKS[i % SPARKS.length] ?? [0, 0];
    return { rows: violet(size), x, y };
  };
  return compose(48, 48, [
    { rows: tail(sway), x: 0, y: 0 },
    { rows: body, x: 11, y: 29 },
    { rows: bib, x: 16, y: 32 + dy },
    { rows: paw, x: 16, y: 42 },
    { rows: paw, x: 26, y: 42 },
    { rows: head(mood, shine ?? null), x: 5, y: dy },
    { rows: book(t, page ?? null), x: -2, y: 26 + bookY },
    spark(t, 'big'),
    spark(t + 1, 'small'),
  ]);
}

export const ramis = defineSprite({
  id: 'cat_ramis',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Como en el boceto: el libro flota a su lado y la cola se mece. Pasa la hoja solo, un reflejo le cruza
    // los lentes y guiña un ojo. Las estrellas del libro cambian de color en cada fotograma.
    idle: {
      fps: 5,
      loop: true,
      frames: [
        hold(frame({ bookY: 1 }, 0), 380),
        hold(frame({ sway: 1 }, 1), 300),
        hold(frame({ sway: 1, bookY: -1, dy: 1 }, 2), 300),
        hold(frame({ sway: 1, bookY: -1, dy: 1, page: 0 }, 3), 110),
        hold(frame({ sway: 1, bookY: -1, page: 1 }, 4), 110),
        hold(frame({ bookY: -1, page: 2 }, 5), 110),
        hold(frame({ shine: 4 }, 6), 90),
        hold(frame({ shine: 14 }, 7), 90),
        hold(frame({ shine: 24 }, 8), 90),
        hold(frame({ mood: 'wink', bookY: 1 }, 9), 480),
        hold(frame({ bookY: 1, dy: 1 }, 10), 380),
        hold(frame({ mood: 'shut', bookY: 1, dy: 1 }, 11), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 's',
    ramps: FUR.grey,
    top: 8,
    bottom: 21.5,
    ear: [
      [3.6, 1.4],
      [1.6, 12],
      [9, 9],
    ],
    inner: [
      [4, 4.6],
      [3.2, 10.6],
      [7, 9],
    ],
    tufts: [
      [
        [3, 14],
        [0.3, 18],
        [5, 20],
      ],
    ],
  });
  const lens = ['kkkkkk', 'k....k', 'k....k', 'k....k', 'k....k', '.kkkk.'];
  h = pair(h, iconEyeIris('E', 'Z'), 5, 12);
  h = overlay(pair(h, lens, 4, 11), ['kkkk'], 10, 12);
  h = overlay(h, ['.pp.', '.KK.', 'K..K'], 10, 17);
  h = finish(h, { y0: 5, y1: 20 });
  h = overlay(overlay(h, ['K.k', '.k.'], 2, 0), ['k.k', '.k.'], 19, 0);
  return overlay(overlay(h, violet('small'), -1, 18), violet('small'), 20, 17);
})();

export const ramisIcon = defineSprite({
  id: 'cat_ramis_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
