/**
 * Herradura (Especial): siamés de ojos celestes y pañuelo rojo que hace girar una herradura de oro en la
 * punta de la patita. "Nadie sabe de dónde la sacó. Ni el caballo."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  halfShape,
  hold,
  overlay,
  recolor,
  symmetric,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume, type Ramps } from '../volume.ts';
import {
  DECO,
  FUR,
  GLINT,
  eyeHappy,
  eyeIris,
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
} from './deco.ts';

/** Las puntas del siamés: chocolate. */
const POINTS: Ramps = { A: ['Q', 'A', 'A', 'v'] };
const TO_POINT = { C: 'A', c: 'A', d: 'A', D: 'A' } as const;
const TO_HALO = { C: 'd', c: 'd', d: 'D' } as const;

// ---- Cabeza (34×26): cuña fina, orejas enormes ---------------------------------------------------------------------
const headBase = (() => {
  let h = litHead({
    ch: 'c',
    ramps: FUR.cream,
    half: 17,
    h: 27,
    inset: 2,
    top: 7,
    bottom: 25,
    nTop: 2.2,
    nBottom: 2.1,
    ear: [
      [2.4, 0.5],
      [2, 13.5],
      [13, 9],
    ],
    inner: [
      [4, 4.4],
      [4, 11.6],
      [10, 9],
    ],
  });
  // Orejas y antifaz oscuros, con un halo tostado alrededor.
  h = patch(h, ellipse(34, 27, 17, 20, 8.6, 6.4, '#'), TO_HALO);
  h = patch(h, ellipse(34, 27, 17, 20.4, 6.6, 4.6, '#'), TO_POINT);
  h = patch(
    h,
    poly(
      34,
      27,
      [
        [13.5, 18],
        [17, 9],
        [20.5, 18],
      ],
      '#',
    ),
    TO_HALO,
  );
  const ears = Array.from({ length: 27 }, (_, y) =>
    y < 9 ? '#'.repeat(34) : y === 9 ? '######......................######' : '.'.repeat(34),
  );
  h = patch(h, ears, TO_POINT);
  return h;
})();
const EYES = { open: eyeIris('i', 'T'), happy: eyeHappy, shut: eyeSleepy } as const;

function head(eyes: keyof typeof EYES): Rows {
  let h = pair(headBase, EYES[eyes], 5, 12);
  h = overlay(h, recolor(muzzle, { K: 'd', P: 'D' }), 13, 19);
  return finish(h, { y0: 2, y1: 24 });
}

// ---- Cuerpo, pañuelo, cola y patas ----------------------------------------------------------------------------------
const body = finish(
  volume(
    symmetric(
      // prettier-ignore
      halfShape(13, [null, 7, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1, 2, 3, null], 'c'),
    ),
    { cx: 12, cy: 8, rx: 13, ry: 11 },
    FUR.cream,
  ),
  { left: null, y0: 4, y1: 17 },
);
const bandana = finish(
  art`
    ......................
    .tttttttttttrrrrrrrRR.
    ..ttwttrrrwrrrrrwrRR..
    ...rrrrrwrrrrwrrRRR...
    ....rrwrrrrwrrrRRR....
    ......rrrrrrrwRR......
    ........rrwrRR........
    .........rrRR.........
    ..........RR..........
    ......................
  `,
  { left: null, right: null },
);
const tail = (sway: number): Rows =>
  finish(
    tube(
      14,
      26,
      [
        [1, 22, 1.8],
        [7, 21, 1.9],
        [9.5, 15, 1.8],
        [8 + sway * 0.5, 9, 1.7],
        [10 + sway, 4, 1.4],
      ],
      'A',
    ).map((row) => [...row].map((c, x) => (c !== '.' && x < 8 ? 'Q' : c)).join('')),
    { left: null, right: 'p', y0: 4, y1: 22 },
  );
const paw = pawFront('A', 'v');
/** Brazo corto, pegado al pecho, con la patita hacia arriba para sostener la herradura. */
const arm = finish(
  volume(
    tube(
      24,
      22,
      [
        [23, 11, 3.4],
        [17, 13, 3.4],
        [12.5, 11, 3.3],
        [10.5, 7.8, 3.5],
      ],
      'c',
    ).map((row, y) => [...row].map((c, x) => (c !== '.' && x + y * 0.5 < 18 ? 'A' : c)).join('')),
    { cx: 14, cy: 10, rx: 10, ry: 8 },
    { ...FUR.cream, ...POINTS },
  ),
  { left: 'i', right: null, y0: 5, y1: 16 },
);

// ---- La herradura: gira sobre su eje vertical -------------------------------------------------------------------------
const SHOE = 0.88;
/** `turn` en radianes; de canto se ve el grosor del metal. */
function horseshoe(turn: number): Rows {
  const w = 19;
  const h = 19;
  const k = Math.cos(turn);
  const wide = Math.max(0.16, Math.abs(k));
  const face = Array.from({ length: h }, (_, y0) => {
    let row = '';
    for (let x0 = 0; x0 < w; x0++) {
      const x = (x0 + 0.5 - w / 2) / wide / SHOE;
      const y = (y0 + 0.5 - 8.5) / SHOE;
      const outer = y <= 0 ? Math.hypot(x / 7.6, y / 7.6) <= 1 : Math.abs(x) <= 7.6 - y * 0.16;
      const inner =
        y <= 0.6 ? Math.hypot(x / 3.7, (y - 0.6) / 4.2) < 1 : Math.abs(x) < 3.7 - y * 0.06;
      if (!outer || y > 9 || y0 < 1 || (inner && wide > 0.3)) {
        row += '.';
        continue;
      }
      const lit = -x * 0.07 - y * 0.075;
      const back = k < 0 ? 0.35 : 0;
      row += lit - back > 0.36 ? 'l' : lit - back > -0.2 ? 'y' : lit - back > -0.62 ? 'Y' : 'U';
    }
    return row;
  });
  if (k < 0.5) return finish(face, { left: null, right: null });
  // Clavos, solo en la cara de adelante.
  const holes: readonly (readonly [number, number])[] = [
    [-5.6, -0.6],
    [-5.4, 3.6],
    [-3.6, -4.6],
    [0, -6],
    [3.6, -4.6],
    [5.6, -0.6],
    [5.4, 3.6],
  ];
  return finish(
    holes.reduce(
      (r, [x, y]) =>
        overlay(r, ['A'], Math.floor(w / 2 + x * wide * SHOE), Math.floor(8.5 + y * SHOE)),
      face as Rows,
    ),
    { left: null, right: null },
  );
}

interface Pose {
  dy?: number;
  eyes?: keyof typeof EYES;
  turn?: number;
  lift?: number;
  sway?: number;
  glint?: keyof typeof GLINT;
}

function frame({ dy = 0, eyes = 'open', turn = 0, lift = 0, sway = 0, glint }: Pose): Rows {
  const layers: Layer[] = [
    { rows: tail(sway), x: 35, y: 20 },
    { rows: arm, x: 0, y: 26 },
    { rows: body, x: 16, y: 29 },
    { rows: bandana, x: 18, y: 28 },
    { rows: paw, x: 20, y: 42 },
    { rows: paw, x: 29, y: 42 },
    { rows: head(eyes), x: 14, y: 4 + dy },
    { rows: horseshoe(turn), x: 1, y: 14 - lift },
  ];
  if (glint) layers.push({ rows: GLINT[glint], x: 3, y: 15 });
  return compose(48, 48, layers);
}

const SPIN = [0.9, 1.57, 2.3, Math.PI, 4, 4.71, 5.4];

export const herradura = defineSprite({
  id: 'cat_herradura',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Le da impulso, la herradura gira una vuelta entera en la patita y termina con un brillo.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 480),
        hold(frame({ dy: 1, sway: 1 }), 380),
        ...SPIN.map((turn, i) =>
          hold(
            frame({ turn, eyes: 'happy', lift: i > 1 && i < 5 ? 1 : 0, sway: i < 4 ? 1 : 0 }),
            85,
          ),
        ),
        hold(frame({ eyes: 'happy', glint: 'big' }), 160),
        hold(frame({ glint: 'small', sway: -1 }), 100),
        hold(frame({ eyes: 'shut', sway: -1 }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'c',
    ramps: FUR.cream,
    inset: 2,
    nBottom: 2.2,
    top: 7,
    bottom: 22,
    ear: [
      [2, 1],
      [1.8, 11],
      [9, 8],
    ],
    inner: [
      [3.2, 4.4],
      [3.2, 9.4],
      [6.8, 8],
    ],
  });
  h = patch(h, ellipse(24, 24, 12, 17.5, 6.4, 4.8, '#'), TO_HALO);
  h = patch(h, ellipse(24, 24, 12, 18, 4.6, 3.4, '#'), TO_POINT);
  h = patch(
    h,
    Array.from({ length: 24 }, (_, y) => (y < 8 ? '#' : '.').repeat(24)),
    TO_POINT,
  );
  h = recolor(iconFace(h, iconEyeIris('i', 'T')), { K: 'd' });
  h = finish(h, { y0: 3, y1: 21 });
  const shoe = finish(
    art`
      ...........
      ...lyyyY...
      ..lyAyAYY..
      .lyY...YYU.
      .lA.....AU.
      .yY.....YU.
      .yA.....AU.
      .yyY...YYU.
      .YYY...UUU.
      ...........
    `,
    { left: null, right: null },
  );
  return overlay(h, shoe, 13, 14);
})();

export const herraduraIcon = defineSprite({
  id: 'cat_herradura_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
