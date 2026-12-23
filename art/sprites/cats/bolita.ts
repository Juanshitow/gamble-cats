/**
 * Bolita (Común): una pelota de pelo blanco con capas de mechones, orejitas y ojazos. Se balancea de
 * un lado al otro y el pelo le llega un instante tarde. "Rueda más de lo que camina."
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  mirror,
  overlay,
  type Layer,
  type Rows,
} from '../dsl.ts';
import {
  DECO,
  cheek,
  eyeGlossy,
  eyeSleepy,
  finish,
  furBlob,
  iconEye,
  iconMuzzle,
  muzzle,
  pair,
} from './deco.ts';

/** La pelota de pelo. `spin`: cuánto giró, en mechones. */
const fluff = (
  size: number,
  cy: number,
  rx: number,
  ry: number,
  tufts: number,
  spin: number,
): Rows =>
  furBlob({
    w: size,
    h: size,
    cx: size / 2,
    cy,
    rx,
    ry,
    tufts,
    spin,
    lengths: [0.14],
    tones: 'wqs',
    ends: [0.98, 1.26],
    ruffle: 0.17,
  });

const ear = art`
  ...w......
  ...ww.....
  ..wwPw....
  ..wPpPw...
  .wwPppPw..
  .wwpppPww.
  .wwpppqwww
  wwwwqqwwww
  wwwwwwwwww
`;

/** Pelusa que se le suelta. */
const lint = art`
  .w.
  wwq
  .q.
`;

interface Pose {
  /** Hacia dónde rodó (−3..3) y dónde quedó el pelo, que va atrasado. */
  roll?: number;
  lag?: number;
  squash?: number;
  shut?: boolean;
  lintAt?: readonly [number, number];
}

const EYE = eyeGlossy('i', 'n');

function frame({ roll = 0, lag = roll, squash = 0, shut = false, lintAt }: Pose): Rows {
  const eye = shut ? eyeSleepy : EYE;
  const face = Math.round(roll * 0.7);
  const tilt = Math.sign(roll) * (Math.abs(roll) > 1 ? 1 : 0);
  const y = 21 + squash;
  let b = fluff(48, 28 + squash, 18 + squash, 17.5 - squash, 13, lag * 0.12);
  b = overlay(b, eye, 12 + face, y - Math.min(0, tilt));
  b = overlay(b, eye, 28 + face, y + Math.max(0, tilt));
  b = overlay(b, muzzle, 20 + face, y + 7);
  b = overlay(b, cheek, 11 + face, y + 9 - Math.min(0, tilt));
  b = overlay(b, cheek, 34 + face, y + 9 + Math.max(0, tilt));
  const ears = compose(48, 48, [
    { rows: ear, x: 9 + face, y: 5 + squash - Math.min(0, tilt) },
    { rows: mirror(ear), x: 29 + face, y: 5 + squash + Math.max(0, tilt) },
    { rows: b, x: 0, y: 0 },
  ]);
  const layers: Layer[] = [{ rows: finish(ears, { y0: 14, y1: 44 }), x: roll, y: 0 }];
  if (lintAt) layers.push({ rows: lint, x: lintAt[0], y: lintAt[1] });
  return compose(48, 48, layers);
}

export const bolita = defineSprite({
  id: 'cat_bolita',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  animations: {
    // Rueda un poco a la izquierda, un poco a la derecha, se aplasta al frenar y se le suelta una pelusa.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 480),
        hold(frame({ squash: 1 }), 320),
        hold(frame({ roll: -1, lag: 0 }), 110),
        hold(frame({ roll: -3, lag: -1 }), 130),
        hold(frame({ roll: -3, lag: -4 }), 320),
        hold(frame({ roll: -1, lag: -3, lintAt: [3, 20] }), 110),
        hold(frame({ roll: 2, lag: 0, lintAt: [2, 15] }), 110),
        hold(frame({ roll: 3, lag: 4, lintAt: [3, 11] }), 320),
        hold(frame({ roll: 1, lag: 2, lintAt: [2, 7] }), 130),
        hold(frame({ squash: 1, shut: true }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  const b = fluff(24, 13.5, 9.6, 9, 11, 0.2);
  const iconEar = art`
    .w...
    .ww..
    wPpw.
    wpppw
    wwwww
  `;
  let h = compose(24, 24, [
    { rows: iconEar, x: 3, y: 1 },
    { rows: mirror(iconEar), x: 16, y: 1 },
    { rows: b, x: 0, y: 0 },
  ]);
  h = pair(h, iconEye('i', 'n'), 5, 11);
  h = overlay(h, iconMuzzle, 10, 15);
  return finish(h, { y0: 6, y1: 21 });
})();

export const bolitaIcon = defineSprite({
  id: 'cat_bolita_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
