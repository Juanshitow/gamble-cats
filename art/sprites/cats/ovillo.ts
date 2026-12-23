/**
 * Ovillo (Poco común): gato ahumado enredado en lana roja: la bufanda, una vuelta en la oreja y el hilo
 * que va hasta la bola. Le pega un zarpazo y la bola va y vuelve. "Iba a tejer una bufanda. Ahora ES la
 * bufanda."
 */
import { art, compose, defineSprite, ellipse, hold, overlay, recolor, type Rows } from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  FUR,
  cheek,
  eyeHappy,
  eyeIris,
  eyeSleepy,
  finish,
  iconEyeIris,
  iconFace,
  line,
  litHead,
  litIcon,
  muzzle,
  pair,
  pawFront,
  tube,
} from './deco.ts';

// ---- Lana ---------------------------------------------------------------------------------------------------
/** La bola: dos madejas de hilo cruzadas que giran con `turn` (radianes). */
function yarnBall(r: number, turn: number): Rows {
  const n = Math.ceil(r * 2) + 2;
  const c = n / 2;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return finish(
    Array.from({ length: n }, (_, y) => {
      let row = '';
      for (let x = 0; x < n; x++) {
        const dx = (x + 0.5 - c) / r;
        const dy = (y + 0.5 - c) / r;
        if (Math.hypot(dx, dy) > 1) {
          row += '.';
          continue;
        }
        const u = dx * cos + dy * sin;
        const v = dy * cos - dx * sin;
        const wrap = u + v * v * 0.6 > 0.15 ? v + u * u * 0.5 : u - v * 0.35;
        const f = wrap * r * 0.36;
        const groove = f - Math.floor(f) < 0.3 ? 1 : 0;
        const lit = -dx * 0.45 - dy * 0.7;
        const tone = lit > 0.3 ? 0 : lit > -0.25 ? 1 : lit > -0.6 ? 2 : 3;
        row += 'trRv'[Math.min(3, tone + groove)] ?? 'r';
      }
      return row;
    }),
    { left: null, right: null },
  );
}

/** Bufanda: vueltas gordas de lana con el hilo en diagonal, y una punta con flecos. */
const scarf = finish(
  art`
    ................................
    ....ttttt................rrr....
    ..tttrtttrtttrttrrrtrrrrrRrrR...
    .ttrtttrtttrtttrrrtrrrrRrrrRrR..
    .trtttrtttrtttrtrrrrrrRrrrRrrRR.
    .rrRrrrRrrrRrrrRrrrRrrrRRrrRRRR.
    .ttrRtttrRtttrrRrrrRrrrRRrrRRRv.
    ..rtttrtttrrtttrRtrrrRrrrRRrRv..
    ...rrrrrrRrrrrrRttrrRRRRRRRRv...
    .......RRRRRRRRrttrrRvvvvv......
    ...............rtrrRR...........
    ...............ttrrrR...........
    ...............trrRrR...........
    ...............rtrrRR...........
    ...............ttrrrR...........
    ...............t.r.R.v..........
    ...............t.r.R.v..........
    ................................
  `,
  { left: null, right: 'm', y0: 3, y1: 8 },
);

// ---- Cabeza (36×27) -------------------------------------------------------------------------------------------
const headBase = litHead({
  ch: 'S',
  ramps: FUR.smoke,
  half: 18,
  h: 27,
  inset: 2,
  top: 6,
  bottom: 25,
  ear: [
    [4, 0.5],
    [2.6, 12],
    [13.5, 8],
  ],
  inner: [
    [5.2, 4.2],
    [5, 10.4],
    [10.4, 8.2],
  ],
  tufts: [
    [
      [4, 16],
      [0.8, 21],
      [6, 22],
    ],
  ],
});
/** Una vuelta de lana le cruza la frente y le agarra la oreja. */
const loop = (() => {
  const strand = overlay(
    line(
      36,
      27,
      [
        [2, 14],
        [6, 9.5],
        [13, 8.5],
        [22, 7],
        [30, 3.5],
        [33.5, 6],
      ],
      1.1,
      'r',
    ),
    line(
      36,
      27,
      [
        [3, 11],
        [5, 6.5],
        [9, 5.5],
      ],
      0.9,
      'r',
    ),
  );
  return strand.map((row, y) =>
    [...row]
      .map((c, x) =>
        c === '.' ? c : strand[y - 1]?.[x] === '.' ? 't' : (x + y) % 4 === 0 ? 'R' : c,
      )
      .join(''),
  );
})();
const EYES = { open: eyeIris('y', 'Y'), happy: eyeHappy, shut: eyeSleepy } as const;

function head(eyes: keyof typeof EYES, lookLeft: boolean): Rows {
  let eye = EYES[eyes];
  // Mira la bola: la pupila se corre a la izquierda.
  if (lookLeft && eyes === 'open')
    eye = art`
      ..kkkk..
      .kYYYYk.
      kwwkkYYk
      kwwkkYYk
      kkkkkyyk
      kkkkkyyk
      .kkyywk.
      ..kkkk..
    `;
  let h = overlay(headBase, loop);
  h = pair(h, eye, 6, 12);
  h = overlay(h, recolor(muzzle, { K: 'n' }), 14, 19);
  h = pair(h, recolor(cheek, { p: 'P' }), 5, 21);
  return finish(h, { left: 'i', right: 'm', y0: 8, y1: 24 });
}

// ---- Cuerpo agazapado, cola y patas --------------------------------------------------------------------------------
const body = finish(
  volume(
    overlay(ellipse(48, 48, 31, 38, 14, 9.5, 'S'), ellipse(48, 48, 27, 40, 13, 7, 'S')).map(
      (r, y) => (y > 46 ? '.'.repeat(48) : r),
    ),
    { cx: 29, cy: 38, rx: 16, ry: 11 },
    FUR.smoke,
  ),
  { left: null, right: 'm', y0: 30, y1: 45 },
);
const tail = (sway: number): Rows =>
  finish(
    tube(
      14,
      30,
      [
        [2, 26, 2.4],
        [8, 24, 2.4],
        [10, 18, 2.3],
        [8.6 + sway * 0.5, 11, 2.2],
        [9.6 + sway, 5, 1.8],
      ],
      'S',
    ).map((row) => [...row].map((c, x) => (c !== '.' && x > 9 ? 'b' : c)).join('')),
    { left: null, right: 'm', y0: 3, y1: 25 },
  );
const paw = pawFront('S', 'b');
/** Zarpazo: brazo estirado con las uñitas afuera. */
const swipe = finish(
  art`
    ..............
    ...sSS........
    ..sSSSSSS.....
    .wSSSSSSSSSS..
    ..SKSSSSSSSSb.
    .wSSSSbbbbbbb.
    ..SKSbb.......
    .w.bb.........
    ..............
  `,
  { left: null, right: null },
);

interface Pose {
  dy?: number;
  eyes?: keyof typeof EYES;
  /** Centro de la bola y cuánto giró. */
  ball?: number;
  turn?: number;
  paw?: 'down' | 'back' | 'hit';
  sway?: number;
}

function frame({
  dy = 0,
  eyes = 'open',
  ball = 11,
  turn = 0,
  paw: arm = 'down',
  sway = 0,
}: Pose): Rows {
  // El hilo va de la bufanda a la bola, combado; se tensa cuando la bola se aleja.
  const slack = Math.max(0, ball - 8) * 0.6;
  const thread = line(
    48,
    48,
    [
      [21, 36],
      [18, 40 + slack],
      [ball + 3, 45],
    ],
    0.6,
    'r',
  );
  return compose(48, 48, [
    { rows: tail(sway), x: 34, y: 12 },
    { rows: body, x: 0, y: 0 },
    { rows: paw, x: 33, y: 42 },
    { rows: paw, x: 22, y: 42 },
    { rows: scarf, x: 13, y: 26 + (dy > 0 ? 1 : 0) },
    { rows: head(eyes, arm !== 'down' || ball < 11), x: 10, y: 3 + dy },
    { rows: thread, x: 0, y: 0 },
    { rows: yarnBall(7, turn), x: ball - 8, y: 32 },
    ...(arm === 'back' ? [{ rows: paw, x: 15, y: 32 }] : []),
    ...(arm === 'hit' ? [{ rows: swipe, x: 12, y: 33 }] : []),
  ]);
}

export const ovillo = defineSprite({
  id: 'cat_ovillo',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  animations: {
    // Apunta, le pega a la bola, la bola rueda hasta el borde y vuelve sola; queda contento.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 520),
        hold(frame({ dy: 1, sway: 1 }), 380),
        hold(frame({ dy: 1, paw: 'back', sway: 2 }), 260),
        hold(frame({ paw: 'hit', ball: 10, sway: 1 }), 90),
        hold(frame({ paw: 'hit', ball: 8, turn: -0.5 }), 180),
        hold(frame({ ball: 8, turn: -0.9, sway: -1 }), 200),
        hold(frame({ ball: 9, turn: -0.5, sway: -1 }), 150),
        hold(frame({ ball: 10, turn: -0.2, eyes: 'happy' }), 150),
        hold(frame({ dy: 1, eyes: 'happy' }), 420),
        hold(frame({ eyes: 'shut' }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'S',
    ramps: FUR.smoke,
    ear: [
      [2.5, 1.5],
      [1.5, 10],
      [9, 7],
    ],
    inner: [
      [3.4, 4.2],
      [3.2, 9],
      [6.8, 7.4],
    ],
  });
  h = overlay(
    h,
    art`
      ................tt
      ...........ttttrrr
      ......ttttrrrrr...
      ..tttrrrrr........
      .trrr.............
      trr...............
    `,
    2,
    5,
  );
  h = finish(recolor(iconFace(h, iconEyeIris('y', 'Y')), { K: 'n' }), {
    left: 'i',
    right: 'm',
    y0: 7,
    y1: 20,
  });
  return overlay(h, yarnBall(3.6, 0.6), 14, 14);
})();

export const ovilloIcon = defineSprite({
  id: 'cat_ovillo_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
