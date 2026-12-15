/**
 * Michi Lunar (Mítico): un gato hecho de luz de luna (pelaje amarillo pálido con cráteres) que
 * duerme dentro de su propia luna creciente, flotando entre estrellas que titilan.
 * "Solo sale en noches de jackpot."
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  mirror,
  outline,
  overlay,
  shade,
  type Rows,
} from '../dsl.ts';
import { catBody, catHead, catPaw, catTail, eyeClosed, iconHead, withFace } from './parts.ts';

const FUR = { base: 'l', shade: 'y', deep: 'Y' };

/** Cráteres (3×2) que salpican la luna y las mejillas del gato. */
const crater = art`
  .yy
  yYy
`;

function head(): Rows {
  let h = catHead(FUR);
  h = overlay(h, crater, 4, 9);
  h = overlay(h, crater, 29, 16);
  h = overlay(h, art`yy`, 17, 6);
  return withFace(h, { eyes: eyeClosed('l') });
}

/** Cráter de la luna (más oscura que el gato, para que se distingan). */
const moonCrater = art`
  .YY
  YUY
`;

// ---- La luna creciente (cuernos hacia arriba): círculo grande menos otro corrido hacia arriba ---
const MOON = { outer: [23.5, 22, 21] as const, inner: [23.5, 15, 20] as const };

const moon = (() => {
  const [ox, oy, or] = MOON.outer;
  const [ix, iy, ir] = MOON.inner;
  let m: Rows = Array.from({ length: 48 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 48; x++) {
      const inOuter = (x - ox) ** 2 + (y - oy) ** 2 <= or * or;
      const inInner = (x - ix) ** 2 + (y - iy) ** 2 <= ir * ir;
      row += inOuter && !inInner ? 'y' : '.';
    }
    return row;
  });
  m = shade(m, { side: 'top', depth: 1, from: 'y', to: 'l' });
  m = shade(m, { side: 'bottom', depth: 2, from: 'y', to: 'Y' });
  m = shade(m, { side: 'bottom', depth: 1, from: 'Y', to: 'U' });
  for (const [x, y] of [
    [8, 33],
    [20, 38],
    [33, 36],
    [40, 28],
  ] as const) {
    m = overlay(m, moonCrater, x, y);
  }
  return outline(m);
})();

/** Solo la parte de la luna que queda delante del gato (de la fila `from` para abajo). */
function moonFront(from: number): Rows {
  return moon.map((row, y) => (y >= from ? row : '.'.repeat(row.length)));
}

// ---- Estrellas que titilan ---------------------------------------------------------------------
const STAR_BIG = art`
  .l.
  lwl
  .l.
`;
const STAR_SMALL = art`w`;
const STARS: readonly [number, number, number][] = [
  [2, 3, 0],
  [42, 5, 1],
  [38, 0, 2],
  [5, 14, 2],
  [44, 13, 0],
];

function frame(t: number): Rows {
  const float = [0, 1, 2, 1][t % 4] ?? 0;
  const breath = t % 4 === 2 ? 1 : 0;
  const paw = catPaw('l', 'y');
  let f = compose(48, 48, [
    { rows: moon, x: 0, y: float - 2 },
    { rows: catTail(FUR), x: 33, y: 18 + float },
    { rows: catBody(FUR), x: 11, y: 22 + float },
    { rows: head(), x: 6, y: 2 + float + breath },
    { rows: moonFront(30), x: 0, y: float - 2 },
    { rows: paw, x: 14, y: 26 + float },
    { rows: mirror(paw), x: 28, y: 26 + float },
  ]);
  for (const [x, y, phase] of STARS) {
    const step = (t + phase) % 3;
    if (step === 0) f = overlay(f, STAR_BIG, x, y);
    else if (step === 1) f = overlay(f, STAR_SMALL, x + 1, y + 1);
  }
  return f;
}

const FRAMES = 12;

export const luna = defineSprite({
  id: 'cat_luna',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    // Flota subiendo y bajando, respira dormido y las estrellas titilan.
    idle: {
      fps: 6,
      loop: true,
      frames: Array.from({ length: FRAMES }, (_, t) => hold(frame(t), 170)),
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza dormida dentro de la luna --------------------------------
const iconRows = (() => {
  const sleepy = art`
    ll
    kk
    ll
  `;
  let h = iconHead(FUR, sleepy);
  h = overlay(h, art`yy`, 3, 10);
  const miniMoon = outline(art`
    ........................
    .l....................l.
    .yy..................yY.
    .yyy................yyY.
    ..yyyy............yyyY..
    ..yyyyyy.......yyyyyY...
    ...YyyyYYyyyyyyyyyYY....
    ....UUYYYYYYYYYYYYUU....
    ........................
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 0 },
    { rows: miniMoon, x: 0, y: 15 },
  ]);
})();

export const lunaIcon = defineSprite({
  id: 'cat_luna_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
