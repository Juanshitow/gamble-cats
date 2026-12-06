/**
 * Don Bigotes (Poco común): gato crema muy distinguido con un bigote castaño gigante enroscado
 * en las puntas, monóculo dorado con cadenita y moño rojo.
 * "Su bigote tiene su propio seguro."
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  outline,
  overlay,
  recolor,
  symmetric,
  type Rows,
} from '../dsl.ts';
import {
  catBody,
  catHead,
  catTail,
  eyeClosed,
  eyeDark,
  iconHead,
  nose,
  type Fur,
} from './parts.ts';

const FUR: Fur = { base: 'c', shade: 'o', deep: 'O', light: 'C' };

// ---- El bigote (32×8): mitad izquierda, espejada ----------------------------------------------
// Castaño oscuro (`U`) con brillo arriba (`O`): grueso al centro, se afina y se enrosca arriba.
const mustache = symmetric(art`
  .kk.............
  kUOk............
  kUkk............
  kUk.........kkkk
  .kUk...kkkkkUOOO
  ..kUkkkUUUUUUUUU
  ...kUUUUUkkkUUUU
  ....kkkkk...kkkk
`);

/** El bigote con las puntas un poco más arriba (se mueve al respirar). */
const mustacheUp = (() => {
  const rows = [...mustache];
  return rows.map((row, y) => {
    // Las 6 columnas de cada punta suben 1 px.
    const next = rows[y + 1] ?? '.'.repeat(row.length);
    return [...row].map((ch, x) => (x < 6 || x >= row.length - 6 ? (next[x] ?? '.') : ch)).join('');
  });
})();

// ---- Monóculo dorado sobre el ojo derecho -----------------------------------------------------
const monocle = art`
  ..yyyy..
  .y....y.
  y......Y
  y......Y
  y......Y
  y......Y
  .Y....Y.
  ..YYYY..
`;

function head(eyes: Rows, curlUp: boolean): Rows {
  let h = catHead(FUR);
  h = overlay(h, eyes, 7, 12);
  h = overlay(h, eyes, 23, 12);
  h = overlay(h, nose, 16, 18);
  h = outline(h);
  h = overlay(h, monocle, 22, 11);
  return overlay(h, curlUp ? mustacheUp : mustache, 2, 17);
}

/** Cadenita del monóculo, que cuelga hasta el pecho (eslabones de dos dorados). */
const CHAIN: readonly [number, number][] = [
  [35, 27],
  [35, 28],
  [36, 29],
  [36, 30],
  [36, 31],
  [36, 32],
  [35, 33],
];

/** Moño rojo en el cuello. */
const bowTie = outline(art`
  ..........
  .tt....tt.
  .ttRttRtt.
  .ttRttRrr.
  .rr....rr.
  ..........
`);

function frame(eyes: Rows, headDy = 0, curlUp = false, tailDx = 0): Rows {
  let f = compose(48, 48, [
    { rows: catTail(FUR), x: 33 + tailDx, y: 31 },
    { rows: catBody(FUR, 'C'), x: 11, y: 29 },
    { rows: bowTie, x: 19, y: 30 },
    { rows: head(eyes, curlUp), x: 6, y: 4 + headDy },
  ]);
  CHAIN.forEach(([x, y], i) => {
    f = overlay(f, i % 2 ? art`y` : art`Y`, x, y + headDy);
  });
  return f;
}

export const bigotes = defineSprite({
  id: 'cat_bigotes',
  group: 'gatos',
  size: [48, 48],
  animations: {
    // Las puntas del bigote suben un poquito, con orgullo.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyeDark), 800),
        hold(frame(eyeDark, 1), 600),
        hold(frame(eyeDark, 0, true, 1), 800),
        hold(frame(eyeClosed('c')), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza con bigote y monóculo -----------------------------------
const iconRows = (() => {
  let h = iconHead(
    FUR,
    art`
    wk
    kk
    kk
  `,
  );
  h = outline(h);
  const iconMustache = symmetric(art`
    k.........
    Uk......kk
    .UkkkkkUOO
    ..kkkkkkkk
  `);
  h = overlay(h, iconMustache, 2, 16);
  h = overlay(
    h,
    recolor(
      art`
        .##.
        #..#
        #..#
        .##.
      `,
      { '#': 'y' },
    ),
    15,
    11,
  );
  return compose(24, 24, [{ rows: h, x: 0, y: 1 }]);
})();

export const bigotesIcon = defineSprite({
  id: 'cat_bigotes_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
