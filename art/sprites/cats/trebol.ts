/**
 * Trébol (Especial): gato atigrado marrón de ojos verdes con un trébol de cuatro hojas que le
 * crece en la cabeza y se mece. "La suerte le crece en la cabeza. Literalmente."
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  outline,
  overlay,
  recolorMask,
  shade,
  type Rows,
} from '../dsl.ts';
import {
  catBody,
  catHead,
  catTail,
  eyeClosed,
  eyeColored,
  iconEyeColored,
  iconHead,
  withFace,
  catPaw,
} from './parts.ts';

const FUR = { base: 'O', shade: 'U', deep: 'U', light: 'o' };

const muzzle = art`
  .....######.....
  ....########....
  ...##########...
  ..############..
  ...##########...
  .....######.....
`;

const STRIPES: readonly [number, number][] = [
  [13, 6],
  [13, 7],
  [17, 6],
  [17, 7],
  [17, 8],
  [18, 6],
  [18, 7],
  [18, 8],
  [22, 6],
  [22, 7],
  [2, 13],
  [3, 13],
  [2, 15],
  [3, 15],
  [32, 13],
  [33, 13],
  [32, 15],
  [33, 15],
];

function head(eyes: Rows): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, muzzle, 10, 17, { O: 'c', U: 'c', o: 'c' });
  for (const [x, y] of STRIPES) h = overlay(h, art`U`, x, y);
  return withFace(h, { eyes });
}

// ---- El trébol: cuatro hojas en cruz (arriba, abajo y a los lados) y su tallito ----------------
const LEAF_DIRS = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
] as const;

function clover(size: number, r: number, off: number, stem: number): Rows {
  const c = (size - 1) / 2;
  let rows: Rows = Array.from({ length: size + stem }, (_, y) => {
    let row = '';
    for (let x = 0; x < size; x++) {
      let leaf = false;
      for (const [sx, sy] of LEAF_DIRS) {
        const dx = x - (c + sx * off);
        const dy = y - (c + sy * off);
        if (dx * dx + dy * dy <= r * r) leaf = true;
      }
      row += leaf ? 'h' : '.';
    }
    return row;
  });
  rows = shade(rows, { side: 'right', depth: 1, from: 'h', to: 'g' });
  rows = shade(rows, { side: 'bottom', depth: 1, from: 'h', to: 'g' });
  // Nervaduras: del centro hacia la punta de cada hoja.
  const ci = Math.round(c);
  for (let d = 0; d <= Math.round(off); d++) {
    for (const [sx, sy] of LEAF_DIRS) rows = overlay(rows, art`G`, ci + sx * d, ci + sy * d);
  }
  // Tallito que baja y se curva.
  for (let i = 1; i <= stem; i++)
    rows = overlay(rows, art`g`, ci + (i > stem - 1 ? 1 : 0), size - 1 + i);
  return outline(rows);
}

const leaves = clover(13, 2.5, 3, 3);
const sparkle = art`
  .l.
  lwl
  .l.
`;

function frame(eyes: Rows, headDy = 0, lean = 0, glint = false, tailDx = 0): Rows {
  const paw = catPaw('O', 'U');
  let f = compose(48, 48, [
    { rows: catTail(FUR), x: 33 + tailDx, y: 32 },
    { rows: catBody(FUR, 'c'), x: 11, y: 30 },
    { rows: paw, x: 16, y: 41 },
    { rows: paw, x: 27, y: 41 },
    { rows: head(eyes), x: 6, y: 6 + headDy },
    { rows: leaves, x: 17 + lean, y: headDy - 1 },
  ]);
  if (glint) f = overlay(f, sparkle, 31, 1 + headDy);
  return f;
}

const eyesOpen = eyeColored('h', 'g');

export const trebol = defineSprite({
  id: 'cat_trebol',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    // El trébol se mece de un lado al otro y a veces brilla.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyesOpen), 700),
        hold(frame(eyesOpen, 1, 1), 600),
        hold(frame(eyesOpen, 0, 0, true, 1), 400),
        hold(frame(eyesOpen, 0, -1), 600),
        hold(frame(eyeClosed('O')), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza con el trébol ---------------------------------------------
const iconRows = (() => {
  let h = iconHead(FUR, iconEyeColored('h', 'g'));
  h = overlay(h, art`U.UU.U`, 9, 8);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 3 },
    { rows: clover(9, 1.8, 2, 2), x: 7, y: 0 },
  ]);
})();

export const trebolIcon = defineSprite({
  id: 'cat_trebol_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
