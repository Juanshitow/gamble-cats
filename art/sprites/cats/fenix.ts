/**
 * Fénix Gatuno (Mítico): gato de fuego con alas y cresta de llamas. Aletea, se va apagando hasta quedar en
 * un montoncito de brasas con dos orejitas, y renace de una llamarada. "Renace cada vez que tú renaces."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  mirror,
  overlay,
  recolor,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume, type Ramps } from '../volume.ts';
import {
  DECO,
  GLINT,
  cheek,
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
  pawFront,
  tube,
  type Poly,
} from './deco.ts';

const FIRE: Ramps = { x: ['y', 'x', 't', 'r'] };
const WARM = { left: 'l', right: 'm' } as const;

// ---- Fuego: capas de tubos cada vez más finos, de la punta roja al corazón claro -----------------------------------
type Tongue = readonly (readonly [x: number, y: number, r: number])[];
const HEAT: readonly (readonly [ch: string, thinner: number])[] = [
  ['t', 0],
  ['x', 1],
  ['y', 2.1],
  ['l', 3.2],
];
function fire(w: number, h: number, tongues: readonly Tongue[]): Rows {
  return HEAT.reduce<Rows>(
    (rows, [ch, thin]) =>
      tongues.reduce<Rows>((r, tongue) => {
        const inner = tongue.map(([x, y, rad]) => [x, y, rad - thin] as const);
        // Las puntas finas se quedan afuera de las capas claras.
        const keep = inner.filter(([, , rad]) => rad > 0.3);
        return keep.length < 2 ? r : overlay(r, tube(w, h, keep, ch));
      }, rows),
    Array.from({ length: h }, () => '.'.repeat(w)),
  );
}

/** Ala izquierda (24×44): plumas de fuego que giran desde el hombro. `up` 1 = arriba, 0 = plegada. */
const FEATHERS: readonly (readonly [angle: number, length: number])[] = [
  [-112, 29],
  [-128, 30],
  [-145, 25],
  [-163, 20],
  [-184, 15],
];
function wing(up: number, lick: number): Rows {
  const [sx, sy] = [21, 33];
  return finish(
    fire(
      24,
      46,
      FEATHERS.map(([deg, len], i): Tongue => {
        const a = ((deg - (1 - up) * (34 - i * 4)) * Math.PI) / 180;
        const long = len + ((i + lick) % 2 ? 1.2 : -0.6);
        const at = (k: number, curl = 0): readonly [number, number] => [
          Math.max(3 + k, sx + Math.cos(a + curl) * long * k),
          sy + Math.sin(a + curl) * long * k,
        ];
        return [
          [...at(0), 4.2],
          [...at(0.45, -0.06), 4],
          [...at(0.78, 0), 2.6],
          [...at(1, 0.1), 0.6],
        ];
      }),
    ),
    { left: null, right: null },
  );
}
function crest(lick: number): Rows {
  return finish(
    fire(18, 14, [
      [
        [9, 12, 3.4],
        [9 - lick, 7, 2.6],
        [10 + lick, 1.4, 0.5],
      ],
      [
        [6, 12, 2.6],
        [4.4, 8.6, 1.8],
        [3 + lick, 5, 0.5],
      ],
      [
        [12, 12, 2.6],
        [13.6, 8.6, 1.8],
        [15.4 - lick, 4.6, 0.5],
      ],
    ]),
    { left: null, right: null },
  );
}

// ---- Cabeza (32×24): orejas y cachetes en llama -------------------------------------------------------------------
const EAR: Poly = [
  [1.4, 0.5],
  [2.4, 11],
  [12, 7],
  [6.5, 4.6],
];
const headBase = litHead({
  ch: 'x',
  ramps: FIRE,
  half: 16,
  h: 24,
  inset: 2,
  top: 5,
  bottom: 22,
  nTop: 2.2,
  nBottom: 2.4,
  ear: EAR,
  inner: [
    [3.2, 4.4],
    [4, 9.4],
    [8.4, 7.4],
  ],
  tufts: [
    [
      [4, 11],
      [0.4, 13],
      [4, 16],
    ],
    [
      [4, 15],
      [0.6, 19],
      [7, 20.5],
    ],
  ],
  cuts: { light: 0.9, base: 0.08, shade: -0.26 },
});
const EYES = { open: eyeIris('l', 'y'), happy: eyeHappy, shut: eyeSleepy } as const;
function head(eyes: keyof typeof EYES): Rows {
  let h = overlay(headBase, ['.llll.', 'llllll', 'llllll', '.yyyy.'], 13, 16);
  h = pair(h, EYES[eyes], 5, 9);
  h = overlay(h, muzzle, 12, 16);
  h = pair(h, cheek, 4, 17);
  return finish(h, { ...WARM, y0: 8, y1: 21 });
}
const body = finish(
  volume(
    overlay(ellipse(24, 20, 12, 10.5, 9.5, 10, 'x'), ellipse(10, 12, 5, 6, 4, 6, 'y'), 7, 3),
    { cx: 11, cy: 9, rx: 11, ry: 12 },
    { ...FIRE, y: ['l', 'l', 'y', 'x'] },
  ).map((r, y) => (y > 18 ? '.'.repeat(24) : r)),
  { ...WARM, y0: 3, y1: 17 },
);
const paw = pawFront('y', 'x');

// ---- Brasas ---------------------------------------------------------------------------------------------------------
/** Lo que se enfría baja un tono de la rampa del fuego; los ojos y la tinta no cambian. */
const COOL = [
  { l: 'y', y: 'x', x: 't', t: 'r', r: 'R', m: 'P', p: 'P' },
  { l: 'x', y: 't', x: 'r', t: 'R', r: 'v', m: 'n', p: 'P' },
  { l: 't', y: 'R', x: 'b', t: 'b', r: 'B', m: 'n', p: 'P' },
] as const;
const cool = (rows: Rows, level: number): Rows => recolor(rows, COOL[level] ?? {});

const ashes = finish(
  overlay(
    volume(
      ellipse(36, 16, 18, 14, 16.5, 11, 'S'),
      { cx: 16, cy: 12, rx: 17, ry: 13 },
      { S: ['s', 'S', 'b', 'B'] },
    ).map((r, y) => (y > 13 ? '.'.repeat(36) : r)),
    art`
      ......x...........t.......
      .....tyt.......r..x..t....
      ..r...t...x...rxr....xt...
      .txr.....tyx...r..r...r...
      ..r..r....t......txt......
    `,
    5,
    7,
  ),
  { left: 'x', right: 't', y0: 5, y1: 13 },
);
const kitEars = finish(
  volume(
    overlay(
      overlay(
        ellipse(22, 16, 11, 11, 9.5, 6.5, 'x'),
        ['.x......', '.xx.....', '.xxx....', '.xxxx...', '.xxxxx..'],
        1,
        1,
      ),
      ['......x.', '.....xx.', '....xxx.', '...xxxx.', '..xxxxx.'],
      13,
      1,
    ),
    { cx: 10, cy: 8, rx: 11, ry: 8 },
    FIRE,
  ),
  WARM,
);
const kit = overlay(overlay(kitEars, ['wk', 'kk', 'kk'], 6, 7), ['wk', 'kk', 'kk'], 13, 7);

/** La llamarada del renacer: `size` 0..1. */
function blaze(size: number, lick: number): Rows {
  const top = 44 - 42 * size;
  return finish(
    fire(48, 48, [
      [
        [24, 44, 11],
        [24 + lick, 30, 9.5 * size + 1],
        [23 - lick, 16, 6 * size],
        [25, top, 0.6],
      ],
      [
        [14, 44, 7],
        [11, 34, 5.5 * size + 0.5],
        [8 + lick, top + 14, 0.6],
      ],
      [
        [34, 44, 7],
        [37, 34, 5.5 * size + 0.5],
        [40 - lick, top + 11, 0.6],
      ],
    ]),
    { left: null, right: null },
  );
}

// ---- Fotogramas -----------------------------------------------------------------------------------------------------
/** Chispas que suben: x, desfase. */
const EMBERS: readonly (readonly [x: number, phase: number])[] = [
  [3, 0],
  [13, 5],
  [35, 3],
  [44, 7],
  [25, 9],
];
interface Pose {
  up?: number;
  eyes?: keyof typeof EYES;
  dy?: number;
  /** Cuánto se enfrió (0 = nada). */
  cold?: number;
  glint?: boolean;
}
function bird(t: number, { up = 1, eyes = 'open', dy = 0, cold = 0, glint = false }: Pose): Rows {
  const lick = t % 2 ? 0.8 : -0.8;
  const w = wing(up, t);
  let f = compose(48, 48, [
    { rows: w, x: 0, y: 1 + dy },
    { rows: mirror(wing(up, t + 1)), x: 24, y: 1 + dy },
    { rows: body, x: 12, y: 28 },
    { rows: paw, x: 15, y: 42 },
    { rows: paw, x: 24, y: 42 },
    { rows: crest(lick), x: 15, y: dy },
    { rows: head(eyes), x: 8, y: 8 + dy },
  ]);
  if (cold) f = cool(f, cold - 1);
  if (glint) f = overlay(f, GLINT.big, 40, 2);
  return embers(f, t);
}
function embers(rows: Rows, t: number): Rows {
  return EMBERS.reduce<Rows>((f, [x, phase]) => {
    const step = (t + phase) % 12;
    return overlay(
      f,
      [step < 5 ? 'l' : step < 9 ? 'y' : 't'],
      x + (step % 4 < 2 ? 0 : 1),
      45 - step * 4,
    );
  }, rows);
}
const pileUp = (t: number, extra: readonly Layer[] = [], front: readonly Layer[] = []): Rows =>
  embers(compose(48, 48, [...extra, { rows: ashes, x: 6, y: 33 }, ...front]), t);

export const fenix = defineSprite({
  id: 'cat_fenix',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Aletea, se enfría, queda en brasas, se asoma un gatito y renace en una llamarada.
    idle: {
      fps: 7,
      loop: true,
      frames: [
        hold(bird(0, { up: 1 }), 200),
        hold(bird(1, { up: 0.5, dy: 1 }), 130),
        hold(bird(2, { up: 0.1, dy: 2 }), 170),
        hold(bird(3, { up: 0.6, dy: 1 }), 130),
        hold(bird(4, { up: 1 }), 200),
        hold(bird(5, { up: 0.3, dy: 2, cold: 1, eyes: 'shut' }), 160),
        hold(bird(6, { up: 0, dy: 3, cold: 3, eyes: 'shut' }), 200),
        hold(pileUp(7), 300),
        hold(pileUp(8, [{ rows: kit, x: 13, y: 24 }]), 420),
        hold(embers(blaze(0.55, 1), 9), 80),
        hold(embers(blaze(1, -1), 10), 90),
        hold(bird(11, { up: 1.15, eyes: 'happy', glint: true }), 420),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  const h = litIcon({
    ch: 'x',
    ramps: FIRE,
    top: 7,
    ear: [
      [1.2, 2],
      [1.8, 11],
      [9.4, 8],
      [5, 6],
    ],
    inner: [
      [2.8, 5.8],
      [3.4, 10],
      [6.8, 8.4],
    ],
    tufts: [
      [
        [3, 15],
        [0.2, 18],
        [5, 20],
      ],
    ],
  });
  const flame = finish(
    fire(24, 12, [
      [
        [12, 9, 3.2],
        [11.4, 5, 2.4],
        [12.6, 1.2, 0.5],
      ],
      [
        [9, 9, 2],
        [7.6, 5, 0.6],
      ],
      [
        [15, 9, 2],
        [16.4, 4.6, 0.6],
      ],
    ]),
    { left: null, right: null },
  );
  const face = finish(iconFace(h, iconEyeIris('l', 'y')), { ...WARM, y0: 8, y1: 20 });
  return compose(24, 24, [
    { rows: flame, x: 0, y: 0 },
    { rows: face, x: 0, y: 0 },
  ]);
})();

export const fenixIcon = defineSprite({
  id: 'cat_fenix_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
