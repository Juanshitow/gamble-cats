/**
 * Gaticornio (Mítico, pedido especial del dueño: fiel al boceto): gatita blanca de cara color crema, ojazos
 * con pestañas, cuerno dorado en espiral rodeado de una melena de pétalos pastel, collar de encaje negro con
 * una estrella dorada, manchitas crema y la punta de la cola rosa. Los pétalos se mecen y la luz le sube por
 * la espiral del cuerno. "Concede un deseo al día. Siempre pide atún."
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
  eyeGlossy,
  eyeHappy,
  finish,
  iconEye,
  litHead,
  litIcon,
  pair,
  patch,
  pawFront,
  poly,
  tube,
} from './deco.ts';

const PLAIN = { left: null, right: null } as const;
/** La cara crema, sin perder la sombra del pelaje. */
const CREAM = { w: 'c', q: 'd', s: 'D' } as const;

// ---- Cabeza (38×26) ------------------------------------------------------------------------------------------------
const headBase = (() => {
  const h = litHead({
    ch: 'w',
    ramps: FUR.white,
    half: 19,
    h: 26,
    inset: 1.4,
    top: 5,
    bottom: 24,
    nTop: 2.3,
    nBottom: 2.5,
    ear: [
      [4.4, 1],
      [3, 11],
      [12.5, 7],
    ],
    inner: [
      [5.4, 4],
      [5.2, 9.8],
      [9.8, 7.6],
    ],
    tufts: [
      [
        [4, 15],
        [0.8, 18],
        [5, 21],
      ],
    ],
    cuts: { light: 0.94, base: 0.02, shade: -0.28 },
  });
  return patch(h, ellipse(38, 26, 19, 17, 13.6, 7.6, '#'), CREAM);
})();
const lashes = art`
  k..
  .kk
`;
const smile = art`
  ..PppP..
  ...PP...
  k..kk..k
  .kk..kk.
  ..kppk..
  ...kk...
`;
function head(happy: boolean): Rows {
  let h = pair(headBase, happy ? eyeHappy : eyeGlossy('L', '3'), 7, 10);
  if (!happy) h = pair(h, lashes, 5, 10, mirror(lashes));
  h = overlay(h, smile, 15, 17);
  h = pair(h, cheek, 5, 19);
  return finish(h, { y0: 9, y1: 23 });
}

// ---- Cuerno en espiral: `shine` es la altura de la luz que sube -------------------------------------------------------
function horn(shine: number | null): Rows {
  const cone = poly(
    12,
    15,
    [
      [5.4, 0.6],
      [6.6, 0.6],
      [10.6, 14],
      [1.4, 14],
    ],
    'y',
  ).map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c !== 'y') return c;
        const side = (x + 0.5 - 6) / (0.9 + y * 0.3);
        const turn = (y + Math.floor(x * 0.6)) % 4;
        const tone = (side < -0.35 ? 0 : side < 0.3 ? 1 : 2) + (turn === 0 ? 1 : 0);
        const lit = shine !== null && Math.abs(y + x * 0.5 - 3 - shine) < 1.5;
        return lit ? 'w' : (['l', 'y', 'Y', 'U'][tone] ?? 'U');
      })
      .join(''),
  );
  return finish(cone, PLAIN);
}

// ---- Melena de pétalos -------------------------------------------------------------------------------------------------
/** [ángulo en grados (0 = derecha, 90 = abajo), largo, color, sombra]. */
const PETALS: readonly (readonly [number, number, string, string])[] = [
  [-145, 9, 'p', 'P'],
  [-35, 9, 'L', 'E'],
  [175, 10, 'L', 'E'],
  [5, 10, 'l', 'y'],
  [140, 9.5, 'i', 'T'],
  [40, 9.5, 'M', 'h'],
  [90, 8.6, 'L', 'E'],
];
function petal(angle: number, len: number, light: string, dark: string): Rows {
  const a = (angle * Math.PI) / 180;
  const c = 13;
  const at = (r: number, side: number) =>
    [c + Math.cos(a) * r - Math.sin(a) * side, c + Math.sin(a) * r + Math.cos(a) * side] as const;
  let leaf = poly(26, 26, [at(1, 0), at(len * 0.5, 2.8), at(len, 0), at(len * 0.5, -2.8)], light);
  // Se oscurece hacia el cuerno, y un brillo en la punta que mira a la luz.
  leaf = leaf.map((row, y) =>
    [...row]
      .map((ch, x) => (ch !== '.' && Math.hypot(x + 0.5 - c, y + 0.5 - c) < len * 0.42 ? dark : ch))
      .join(''),
  );
  const [hx, hy] = at(len * 0.62, 0);
  leaf = overlay(leaf, ['w'], Math.floor(hx - 0.4), Math.floor(hy - 0.6));
  return outline(leaf);
}
/** `sway`: los pétalos se mecen todos juntos, cada uno un poco distinto. */
function mane(sway: number): Rows {
  const m = PETALS.reduce<Rows>(
    (r, [deg, len, light, dark], i) =>
      overlay(r, petal(deg + sway * (i % 2 ? 9 : 6), len, light, dark)),
    Array.from({ length: 26 }, () => '.'.repeat(26)),
  );
  return recolor(m, { k: 'K' }, { x: 0, y: 0, w: 26, h: 12 });
}

// ---- Collar de encaje, estrella, cuerpo y cola ----------------------------------------------------------------------------
const collar = finish(
  art`
    ..............................
    .nnnnbbbbbbbbbbbbbbbbbbbbbbbb.
    .bSbnSbbSbbSbbSbbSbbSbbSbbSbb.
    ..bbSbbSbbSbbSbbSbbSbbSbbSbb..
    ...b.bb.bb.bb.bb.bb.bb.bb.b...
    ..............................
  `,
  PLAIN,
);
const star = outline(art`
  ...........
  .....l.....
  ....lly....
  ....lyY....
  .lllyyyYYY.
  ..lyyyyYY..
  ...yyyYY...
  ...yyYYU...
  ..yyY.YUU..
  ..yY...UU..
  ...........
`);
const body = (() => {
  let b = volume(
    ellipse(28, 20, 14, 11, 12, 10.5, 'w').map((r, y) => (y > 17 ? '.'.repeat(28) : r)),
    { cx: 13, cy: 9, rx: 13, ry: 12 },
    FUR.white,
  );
  b = patch(
    b,
    overlay(ellipse(28, 20, 22, 8, 2, 2, '#'), ellipse(5, 5, 2, 2, 1.8, 1.6, '#'), 20, 12),
    CREAM,
  );
  return finish(b, { y0: 3, y1: 16 });
})();
function tail(sway: number): Rows {
  const t = tube(
    48,
    48,
    [
      [34, 43, 2.6],
      [40, 41, 2.7],
      [43, 35, 2.6],
      [42 + sway, 29, 2.6],
      [44 + sway, 24, 1.9],
    ],
    'w',
  ).map((row, y) => [...row].map((c, x) => (c === 'w' && (x > 42 || y > 42) ? 'q' : c)).join(''));
  return finish(recolor(t, { w: 'p', q: 'P' }, { x: 0, y: 0, w: 48, h: 31 }), { left: null });
}
const paw = pawFront('w', 'q');

interface Pose {
  dy?: number;
  sway?: number;
  happy?: boolean;
  shine?: number;
  glint?: keyof typeof GLINT;
}
function frame({ dy = 0, sway = 0, happy = false, shine, glint }: Pose): Rows {
  const layers: Layer[] = [
    { rows: tail(sway), x: 0, y: 0 },
    { rows: body, x: 10, y: 29 },
    { rows: paw, x: 13, y: 42 },
    { rows: paw, x: 25, y: 42 },
    { rows: head(happy), x: 5, y: 10 + dy },
    { rows: collar, x: 9, y: 34 },
    { rows: star, x: 18, y: 35 },
    { rows: horn(shine ?? null), x: 18, y: dy - 1 },
    { rows: mane(sway), x: 11, y: 1 + dy },
  ];
  if (glint) layers.push({ rows: GLINT[glint], x: 21, y: dy - 1 });
  return compose(48, 48, layers);
}

export const gaticornio = defineSprite({
  id: 'cat_gaticornio',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Respira mientras se le mecen los pétalos; la luz le sube por el cuerno y cierra los ojos, feliz.
    idle: {
      fps: 6,
      loop: true,
      frames: [
        hold(frame({}), 380),
        hold(frame({ sway: 1 }), 280),
        hold(frame({ dy: 1 }), 280),
        hold(frame({ dy: 1, sway: -1 }), 280),
        hold(frame({ shine: 11 }), 90),
        hold(frame({ shine: 7, sway: 1 }), 90),
        hold(frame({ shine: 3, sway: 1 }), 90),
        hold(frame({ happy: true, glint: 'big', sway: 1 }), 160),
        hold(frame({ happy: true, glint: 'small', dy: 1 }), 420),
        hold(frame({ sway: -1 }), 280),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'w',
    ramps: FUR.white,
    top: 9,
    bottom: 22,
    ear: [
      [2.2, 5],
      [1.4, 13],
      [8, 10],
    ],
    inner: [
      [3.2, 7.6],
      [3, 12],
      [6.2, 10.4],
    ],
  });
  h = patch(h, ellipse(24, 24, 12, 17.6, 8.6, 5, '#'), CREAM);
  h = pair(h, iconEye('L', '3'), 5, 13);
  h = pair(h, ['k'], 4, 13);
  h = finish(overlay(h, ['.pp.', 'k..k', '.pp.'], 10, 17), { y0: 11, y1: 21 });
  const tuft = outline(art`
    ................
    ..p..........l..
    .ppp.iiLLMM.lll.
    ..ppPiiLLMMyll..
    ....TiELLEMh....
    ......ELLE......
    .......LL.......
    ................
  `);
  const tip = finish(
    art`
      ........
      ...ly...
      ...ly...
      ..lyyY..
      ..YlyY..
      .lyYlY..
      .lyyYYU.
      .YlyyYU.
      ........
    `,
    PLAIN,
  );
  return compose(24, 24, [
    { rows: h, x: 0, y: 1 },
    { rows: tip, x: 8, y: -1 },
    { rows: tuft, x: 4, y: 6 },
  ]);
})();

export const gaticornioIcon = defineSprite({
  id: 'cat_gaticornio_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
