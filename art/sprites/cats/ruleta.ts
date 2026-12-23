/**
 * Gata Ruleta (Legendaria): gata blanca sentada en el centro de una ruleta que gira a su alrededor. Una
 * oreja y un ojo rojos, la otra oreja y el otro ojo negros, y el remate dorado de la rueda de corona.
 * Sigue la bolita con la mirada y parpadea cuando le pasa por detrás. "Si la acaricias, gira."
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
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  FUR,
  PATCH,
  cheek,
  eyeSleepy,
  finish,
  iconEyeIris,
  iconFace,
  litHead,
  litIcon,
  muzzle,
  pair,
  patch,
  pawFront,
  poly,
  tube,
  type Poly,
} from './deco.ts';

const RED = { w: 't', q: 'r', s: 'R' } as const;

// ---- Cabeza (34×25) ---------------------------------------------------------------------------------------------
const EAR: Poly = [
  [3.6, 0.5],
  [2, 11],
  [12.5, 7],
];
/** La cabeza sin cara: la comparte con la crupier de la mesa (`rouletteDealer.ts`). */
export const headBase = (() => {
  let h = litHead({
    ch: 'w',
    ramps: FUR.white,
    half: 17,
    h: 25,
    inset: 1,
    top: 5,
    bottom: 23,
    nTop: 2.3,
    nBottom: 2.3,
    ear: EAR,
    inner: [
      [4.6, 3.8],
      [4.2, 9.6],
      [9.4, 7.6],
    ],
    cuts: { light: 0.94, base: 0.08, shade: -0.25 },
  });
  const ear = poly(
    34,
    25,
    [
      [2, 0],
      [0, 12],
      [6, 10.5],
      [14, 7],
    ],
    '#',
  );
  h = patch(h, ear, RED);
  return patch(h, mirror(ear), PATCH.black);
})();

/** Ojo con la pupila corrida (`look`: −1 izquierda, 1 derecha; `dy`: −1 arriba, 1 abajo): sigue la bolita. */
export function eye(a: string, z: string, look: number, dy = 0): Rows {
  let e = recolor(
    art`
      ..kkkk..
      .kzzzzk.
      kzzaaaak
      kzaaaaak
      kaaaaaak
      kaaaaaak
      .kaaawk.
      ..kkkk..
    `,
    { a, z },
  );
  e = overlay(e, ['.kk.', 'kkkk', 'kkkk', 'kkkk', '.kk.'], 2 + look, 2 + dy);
  return overlay(e, ['ww', 'ww'], 2 + look, 2 + dy);
}
export const lash = art`
  k..
  .kk
`;

function head(look: number | null): Rows {
  let h =
    look === null
      ? pair(headBase, eyeSleepy, 5, 10)
      : pair(headBase, eye('t', 'R', look), 5, 10, eye('s', 'S', look));
  h = pair(h, lash, 3, 11, mirror(lash));
  h = overlay(h, muzzle, 13, 17);
  h = pair(h, cheek, 4, 18);
  return finish(h, { y0: 9, y1: 22 });
}

/** Remate de la ruleta: la perilla dorada del centro, de corona. */
export const finial = finish(
  art`
    ...........
    ....ly.....
    ....yY.....
    .ly.yY.lY..
    .yYyyYyYY..
    ...lyYY....
    ..lyyYYU...
    ...........
  `,
  { left: null, right: null },
);

// ---- La ruleta en perspectiva: aro dorado, pista, casillas y canto de madera --------------------------------------
const WHEEL = { cx: 24, cy: 34.5, rx: 22.8, ry: 9.4 } as const;
/** Doce casillas con dos ceros enfrentados: así media vuelta ya cierra el ciclo sin saltos. */
const POCKETS = ['h', 't', 'k', 't', 'k', 't'] as const;
const POCKET_ANGLE = (Math.PI * 2) / (POCKETS.length * 2);
const BAND = { rim: 0.88, track: 0.77, pocket: 0.5, hub: 0.43 } as const;
const WALL = 3;

const ring = (x: number, y: number): number =>
  Math.hypot((x + 0.5 - WHEEL.cx) / WHEEL.rx, (y + 0.5 - WHEEL.cy) / WHEEL.ry);

function wheel(rot: number, ball: number): Rows {
  let w: Rows = Array.from({ length: 48 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 48; x++) {
      const d = ring(x, y);
      const nx = (x + 0.5 - WHEEL.cx) / WHEEL.rx;
      const ny = (y + 0.5 - WHEEL.cy) / WHEEL.ry;
      if (d > 1) {
        // Canto de la rueda: madera roja con un filete dorado abajo.
        const wall = ny > 0 && ring(x, y - WALL) <= 1;
        const last = wall && ring(x, y - WALL + 1) > 1;
        row += !wall ? '.' : last ? (nx < 0.3 ? 'Y' : 'U') : nx < -0.4 ? 'r' : nx < 0.5 ? 'R' : 'v';
      } else if (d > BAND.rim) row += nx * 0.6 + ny * 0.5 < -0.25 ? 'l' : nx + ny < 0.6 ? 'y' : 'Y';
      else if (d > BAND.track) row += ny < 0 ? 'A' : 'U';
      else if (d > BAND.pocket) {
        const a = (Math.atan2(ny, nx) - rot + Math.PI * 4) / POCKET_ANGLE;
        row += POCKETS[Math.floor(a) % POCKETS.length] ?? 'k';
      } else row += d > BAND.hub ? 'y' : nx < 0 ? 'Y' : 'U';
    }
    return row;
  });
  w = finish(w, { left: null, right: null });
  const r = (BAND.rim + BAND.track) / 2;
  const bx = Math.round(WHEEL.cx + Math.cos(ball) * WHEEL.rx * r);
  const by = Math.round(WHEEL.cy + Math.sin(ball) * WHEEL.ry * r);
  return overlay(w, ['.ww.', 'wwwq', '.qq.'], bx - 2, by - 2);
}

// ---- Cuerpo (sentado en el cono), cola y patitas ----------------------------------------------------------------
const body = finish(
  volume(
    ellipse(48, 48, 24, 32, 10, 9, 'w').map((row, y) =>
      [...row].map((c, x) => (y > 34 && ring(x, y) > 0.42 ? '.' : c)).join(''),
    ),
    { cx: 24, cy: 30, rx: 10, ry: 10 },
    FUR.white,
  ),
  { y0: 26, y1: 36 },
);
function tail(sway: number): Rows {
  const t = tube(
    48,
    48,
    [
      [32, 34, 2.4],
      [38, 32, 2.5],
      [42, 26, 2.5],
      [41 + sway, 19, 2.6],
      [43 + sway, 14, 2],
    ],
    'w',
  ).map((row, y) => [...row].map((c, x) => (c === 'w' && x > 40 + (y % 2) ? 'q' : c)).join(''));
  return finish(recolor(t, { w: 'b', q: 'n' }, { x: 0, y: 0, w: 48, h: 20 }), { left: null });
}
const paw = pawFront('w', 'q');

const FRAMES = 12;
function frame(t: number): Rows {
  const turn = t / FRAMES;
  // La rueda da media vuelta por ciclo; la bolita, una entera al revés.
  const ball = Math.PI / 2 - turn * Math.PI * 2;
  const behind = Math.sin(ball) < -0.95;
  return compose(48, 48, [
    { rows: wheel(turn * Math.PI, ball), x: 0, y: 0 },
    { rows: tail(t % 6 < 3 ? 0 : 1), x: 0, y: 0 },
    { rows: body, x: 0, y: 0 },
    { rows: paw, x: 15, y: 33 },
    { rows: paw, x: 24, y: 33 },
    {
      rows: head(behind ? null : Math.round(Math.cos(ball) * 1.3)),
      x: 7,
      y: 4 + (t % 6 < 3 ? 0 : 1),
    },
    { rows: finial, x: 18, y: 1 + (t % 6 < 3 ? 0 : 1) },
  ]);
}

export const ruleta = defineSprite({
  id: 'cat_ruleta',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // La ruleta gira, la bolita corre al revés y la gata la sigue con los ojos.
    idle: {
      fps: 8,
      loop: true,
      frames: Array.from({ length: FRAMES }, (_, t) => hold(frame(t), 120)),
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'w',
    ramps: FUR.white,
    ear: [
      [2.5, 1.5],
      [1.6, 10],
      [9, 7],
    ],
    inner: [
      [3.5, 4.4],
      [3.4, 9],
      [6.8, 7.4],
    ],
  });
  const ear = poly(
    24,
    24,
    [
      [1, 0],
      [0, 11],
      [4, 10],
      [10, 7],
    ],
    '#',
  );
  h = patch(patch(h, ear, RED), mirror(ear), PATCH.black);
  h = finish(iconFace(h, iconEyeIris('t', 'r'), iconEyeIris('s', 'S'), -1), { y0: 7, y1: 18 });
  h = overlay(h, outline(['......', '..ly..', '..yY..', '.lyYY.', '......']), 9, 1);
  const rim = finish(
    art`
      ........................
      ..lllyyyyyyyyyyyyyyYYY..
      .lytthhkkttkkttkkttkkYY.
      .yyttkkttkkhhttkkttkkYU.
      ..YYYYYYYYYYYYYYYUUUUU..
      ........................
    `,
    { left: null, right: null },
  );
  return overlay(h, rim, 0, 18);
})();

export const ruletaIcon = defineSprite({
  id: 'cat_ruleta_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
