/**
 * Gato de Schrödinger (Mítico): un gato asomado a una caja de cartón; una mitad de él es sólida y la
 * otra está "a medias" (tramada), y cambian de lado. A veces se esconde y solo queda la duda.
 * "Está y no está en tu colección."
 */
import {
  art,
  blank,
  compose,
  defineSprite,
  hold,
  mirror,
  outline,
  overlay,
  shade,
  type Rows,
} from '../dsl.ts';
import {
  catHead,
  catPaw,
  eyeClosed,
  eyeColored,
  iconEyeColored,
  iconHead,
  withFace,
  HEAD_W,
} from './parts.ts';

const LEGEND = { M: 'rare_mythic' } as const;
const FUR = { base: 'q', shade: 's', deep: 'S', light: 'w' };

/** "A medias": borra un píxel sí y uno no (en damero) entre las columnas `from` y `to`. */
function ghost(rows: Rows, from: number, to: number): Rows {
  return rows.map((row, y) =>
    [...row].map((ch, x) => (x >= from && x < to && (x + y) % 2 === 0 ? '.' : ch)).join(''),
  );
}

type Half = 'left' | 'right' | 'both' | 'none';

function head(half: Half, blink: boolean): Rows {
  const eyes = blink ? eyeClosed('q') : eyeColored('M', 't');
  const h = withFace(catHead(FUR), { eyes });
  const mid = HEAD_W / 2;
  if (half === 'left') return ghost(h, 0, mid);
  if (half === 'right') return ghost(h, mid, HEAD_W);
  if (half === 'both') return ghost(h, 0, HEAD_W);
  return h;
}

// ---- La caja de cartón con las solapas abiertas ------------------------------------------------
const BOX = { w: 38, h: 17 } as const;

const box = (() => {
  let b = blank(BOX.w, BOX.h);
  for (let y = 1; y < BOX.h - 1; y++) b = overlay(b, ['o'.repeat(BOX.w - 2)], 1, y);
  b = shade(b, { side: 'right', depth: 3, from: 'o', to: 'O' });
  b = overlay(b, ['U'.repeat(BOX.w - 2)], 1, 1);
  // Cinta de embalar y etiqueta con un "?".
  b = overlay(b, ['CC'], 18, 2);
  b = overlay(b, ['CC'], 18, 3);
  b = overlay(
    b,
    art`
      wwwwwww
      wwkkkww
      wwwwkww
      wwwkkww
      wwwwwww
      wwwkwww
      wwwwwww
    `,
    6,
    6,
  );
  b = overlay(b, ['OOOOOOOO'], 6, 13);
  return outline(b);
})();

const flap = outline(art`
  ..........
  .oooo.....
  ..ooooo...
  ...oooooo.
  ....oooooo
  .....ooooo
  ..........
`);

/** El "?" flotante (5×7) en rosa mítico. */
const question = outline(art`
  .......
  ..MMM..
  .MM.MM.
  ....MM.
  ...MM..
  ...M...
  .......
  ...M...
  .......
`);

function frame(
  half: Half,
  opts: { headY?: number; blink?: boolean; q?: number | null } = {},
): Rows {
  const { headY = 9, blink = false, q = null } = opts;
  const paw = catPaw('q', 's');
  const pawL = half === 'left' || half === 'both' ? ghost(paw, 0, 8) : paw;
  const pawR = half === 'right' || half === 'both' ? ghost(mirror(paw), 0, 8) : mirror(paw);
  const peeking = headY <= 12;
  let f = compose(48, 48, [
    { rows: flap, x: 0, y: 25 },
    { rows: mirror(flap), x: 38, y: 25 },
    { rows: head(half, blink), x: 6, y: headY },
    { rows: box, x: 5, y: 31 },
  ]);
  if (peeking) {
    f = compose(48, 48, [
      { rows: f, x: 0, y: 0 },
      { rows: pawL, x: 13, y: 28 },
      { rows: pawR, x: 29, y: 28 },
    ]);
  }
  if (q !== null) f = overlay(f, question, 20, q);
  return f;
}

export const schrodinger = defineSprite({
  id: 'cat_schrodinger',
  group: 'gatos',
  size: [48, 48],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // La mitad "a medias" cambia de lado; a veces se esconde y queda solo el "?".
    idle: {
      fps: 6,
      loop: true,
      frames: [
        hold(frame('right'), 700),
        hold(frame('right', { blink: true }), 140),
        hold(frame('right'), 400),
        hold(frame('both'), 120),
        hold(frame('left'), 900),
        hold(frame('left', { headY: 10 }), 300),
        hold(frame('both', { headY: 14 }), 120),
        hold(frame('none', { headY: 22 }), 160),
        hold(frame('none', { headY: 24, q: 5 }), 400),
        hold(frame('none', { headY: 24, q: 4 }), 400),
        hold(frame('none', { headY: 24, q: 5 }), 300),
        hold(frame('both', { headY: 14 }), 120),
        hold(frame('right', { headY: 10 }), 200),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza a medias asomada a la caja ------------------------------
const iconRows = (() => {
  let h = outline(iconHead(FUR, iconEyeColored('M', 't')));
  h = ghost(h, 12, 24);
  const iconBox = outline(art`
    ......................
    .UUUUUUUUUUUUUUUUUUUU.
    .oooooooooCCoooooooOO.
    .ooooooooooooooooooOO.
    .oowwwoooooooooooooOO.
    .oowkwoooooooooooooOO.
    ......................
  `);
  return compose(24, 24, [
    { rows: h, x: 0, y: 1 },
    { rows: iconBox, x: 1, y: 17 },
  ]);
})();

export const schrodingerIcon = defineSprite({
  id: 'cat_schrodinger_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
