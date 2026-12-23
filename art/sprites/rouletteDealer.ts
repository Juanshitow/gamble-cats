/**
 * La Gata Ruleta de crupier (`roulette_dealer`, 56×48): la misma cabeza de `cat_ruleta` (blanca, oreja y ojo
 * rojos, oreja y ojo negros, el remate dorado de corona), sentada pegada a la rueda y detrás de su caja de
 * fichas, con el moño rojo de crupier. El juego elige qué animación toca según lo que pasa en la mesa:
 *
 * - `idle` (en bucle): respira y mueve la cola. De vez en cuando, `blink` (parpadea), `twitch` (mueve
 *   una oreja) o `look` (mira hacia ti y hacia la rueda).
 * - `throw`: se inclina hacia la rueda y lanza la bola.
 * - `watch_up` · `watch_mid` · `watch_down`: sigue la bola con la mirada mientras gira.
 * - `happy` (en bucle): ganaste: ojos felices, boca abierta y aplaude.
 * - `smug`: ganó la casa: sonrisa pícara y arrastra las fichas con la pata.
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
} from './dsl.ts';
import { volume } from './volume.ts';
import {
  DECO,
  FUR,
  cheek,
  eyeHappy,
  eyeSleepy,
  finish,
  muzzle,
  pair,
  pawFront,
  tube,
} from './cats/deco.ts';
import { eye, finial, headBase, lash } from './cats/ruleta.ts';

const W = 56;
const H = 48;

/** Dónde va cada parte (la cabeza baja 1 px al respirar). El cuerpo está centrado en `CX`. */
const CX = 21;
const HEAD = { x: CX - 17, y: 4 };
const PAW_Y = 33;

// ---- La cara ---------------------------------------------------------------------------------------

/** Boca abierta, de fiesta (8×5). */
const mouthOpen = art`
  ..PppP..
  ...PP...
  KkkKKkkK
  .kPppPk.
  ..kkkk..
`;

/** Sonrisa pícara: sube de un solo lado (10×4). */
const mouthSmirk = art`
  ..PppP....
  ...PP....K
  K..KK...kK
  .KK..KKkk.
`;

/** El ojo a media asta: párpado recto y solo la mitad de abajo a la vista. */
function halfLid(open: Rows): Rows {
  return ['........', '........', '........', 'kkkkkkkk', ...open.slice(4)];
}

interface Face {
  /** Hacia dónde mira: corre las pupilas, el hocico y la cabeza. */
  dx?: number;
  dy?: number;
  mood?: 'blink' | 'happy' | 'smug';
  /** La oreja negra, doblada un instante. */
  twitch?: boolean;
}

function eyes({ dx = 0, dy = 0, mood }: Face): [left: Rows, right: Rows] {
  if (mood === 'blink') return [eyeSleepy, eyeSleepy];
  if (mood === 'happy') return [eyeHappy, eyeHappy];
  const open: [Rows, Rows] = [eye('t', 'R', dx, dy), eye('s', 'S', dx, dy)];
  return mood === 'smug' ? [halfLid(open[0]), halfLid(open[1])] : open;
}

function head(f: Face): Rows {
  const [left, right] = eyes(f);
  let h = headBase;
  if (f.twitch) h = overlay(h, ['______', '______', '______'], 28, 0);
  h = pair(h, left, 5, 10, right);
  if (!f.mood) h = pair(h, lash, 3, 11, mirror(lash));
  h = overlay(
    h,
    f.mood === 'happy' ? mouthOpen : f.mood === 'smug' ? mouthSmirk : muzzle,
    13 + (f.dx ?? 0),
    17,
  );
  h = pair(h, cheek, 4, 18);
  return finish(h, { y0: 9, y1: 22 });
}

// ---- El cuerpo, la cola y los brazos -------------------------------------------------------------

const BODY = finish(
  volume(ellipse(W, H, CX, 39, 12, 13, 'w'), { cx: CX, cy: 37, rx: 12, ry: 13 }, FUR.white),
  { y0: 30, y1: 44 },
);

/** El moño rojo del crupier, con el nudo de oro, bajo la barbilla. */
const BOW_TIE = finish(
  art`
    ............
    .tt......tr.
    .tttrlyrtrR.
    .trrRyYRrrR.
    .rR......RR.
    ............
  `,
  { left: null, right: null },
);

/** La cola, a la izquierda y con la punta negra. `k` mece la punta. */
function tail(k: number): Rows {
  const t = tube(
    W,
    H,
    [
      [13, 43, 2.4],
      [6, 43, 2.5],
      [4, 37, 2.5],
      [4.5 + k, 32, 2.4],
      [3 + k, 28.5, 1.9],
    ],
    'w',
  );
  return finish(recolor(t, { w: 'b' }, { x: 0, y: 0, w: W, h: 32 }), { left: null, right: null });
}

const PAW = pawFront('w', 'q');

type P = readonly [x: number, y: number];

/** Un brazo corto y gordito: del hombro a la patita, que es más ancha y lleva sus deditos. */
function arm(shoulder: P, paw: P): Rows {
  const [px, py] = paw;
  const a = tube(
    W,
    H,
    [
      [...shoulder, 3],
      [px, py, 3],
      [px, py, 3.7],
    ],
    'w',
  );
  const lit = volume(a, { cx: px, cy: py - 1, rx: 5.5, ry: 5.5 }, FUR.white);
  // Los dos deditos marcados, del lado de afuera.
  const out = px >= shoulder[0] ? 1 : -1;
  const tx = Math.round(px + out * 2 - (out < 0 ? 1 : 0));
  return finish(overlay(lit, ['K', '.', 'K'], tx, Math.round(py) - 2), { left: null, right: null });
}

const SHOULDER = { left: [CX - 9, 34], right: [CX + 9, 34] } as const satisfies Record<string, P>;

/** Hasta dónde llega cada brazo: en alto, al cachete; nunca más arriba. */
const REACH = {
  windUp: [37, 32],
  throw: [42, 29],
  sweepOut: [42, 38],
  sweepIn: [35, 38],
  clapRight: [CX + 17, 28],
  clapLeft: [CX - 17, 28],
} as const satisfies Record<string, P>;

interface Pose {
  face?: Face;
  headDy?: number;
  tail?: number;
  /** Cuánto se inclina hacia la rueda. */
  lean?: number;
  /** El brazo derecho estirado; si no, la patita apoyada. */
  right?: P;
  left?: P;
  /** Las dos patas juntas en el pecho (la palmada). */
  clap?: boolean;
}

function frame(p: Pose = {}): Rows {
  const face = p.face ?? {};
  const lean = p.lean ?? 0;
  const hx = HEAD.x + lean + (face.dx ?? 0);
  const hy = HEAD.y + (p.headDy ?? 0);
  const shoulder = (s: P): P => [s[0] + Math.round(lean / 2), s[1]];
  const paw = (x: number, y: number): Layer => ({ rows: PAW, x, y });
  const layers: Layer[] = [{ rows: tail(p.tail ?? 0), x: 0, y: 0 }];
  if (p.right) layers.push({ rows: arm(shoulder(SHOULDER.right), p.right), x: 0, y: 0 });
  if (p.left) layers.push({ rows: arm(shoulder(SHOULDER.left), p.left), x: 0, y: 0 });
  layers.push({ rows: BODY, x: Math.round(lean / 2), y: 0 });
  if (!p.left && !p.clap) layers.push(paw(CX - 10, PAW_Y));
  if (!p.right && !p.clap) layers.push(paw(CX + 1, PAW_Y));
  layers.push(
    { rows: head(face), x: hx, y: hy },
    { rows: finial, x: hx + 11, y: hy - 3 },
    { rows: BOW_TIE, x: CX - 6 + lean, y: 27 },
  );
  if (p.clap) layers.push(paw(CX - 8, 31), paw(CX - 1, 31));
  return compose(W, H, layers);
}

// ---- Las animaciones -------------------------------------------------------------------------------

/** Respirar (la cabeza baja y sube) mientras la cola se mece. */
const BREATH = [0, 0, 0, 0, 1, 1, 1, 1];
const SWAY = [0, 1, 1, 0, 0, -1, -1, 0];

const looking = (dx: number, dy = 0): Face => ({ dx, dy });
const happy: Face = { mood: 'happy' };
const smug: Face = { mood: 'smug' };

const still = (rows: Rows) => ({ fps: 1, loop: false, frames: [rows] });

export const rouletteDealer = defineSprite({
  id: 'roulette_dealer',
  group: 'sala vip',
  size: [W, H],
  legend: DECO,
  allowOrphans: true,
  animations: {
    idle: {
      fps: 6,
      loop: true,
      frames: BREATH.map((dy, i) => hold(frame({ headDy: dy, tail: SWAY[i] }), 180)),
    },
    blink: {
      fps: 10,
      loop: false,
      frames: [hold(frame({ face: { mood: 'blink' } }), 110), frame()],
    },
    twitch: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ face: { twitch: true } }), 80),
        hold(frame(), 80),
        hold(frame({ face: { twitch: true } }), 80),
        hold(frame(), 60),
      ],
    },
    look: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ face: looking(-1) }), 520),
        hold(frame(), 140),
        hold(frame({ face: looking(1) }), 520),
        hold(frame(), 80),
      ],
    },
    throw: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ face: looking(1), right: REACH.windUp }), 90),
        hold(frame({ face: looking(1), right: REACH.throw, lean: 3 }), 260),
        hold(frame({ face: looking(1), right: REACH.windUp, lean: 1 }), 90),
        hold(frame({ face: looking(1) }), 60),
      ],
    },
    watch_up: still(frame({ face: looking(1, -1) })),
    watch_mid: still(frame({ face: looking(1) })),
    watch_down: still(frame({ face: looking(1, 1) })),
    happy: {
      fps: 6,
      loop: true,
      frames: [
        hold(frame({ face: happy, right: REACH.clapRight, left: REACH.clapLeft }), 160),
        hold(frame({ face: happy, clap: true, headDy: 1 }), 160),
      ],
    },
    smug: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ face: smug, right: REACH.sweepOut, lean: 2 }), 200),
        hold(frame({ face: smug, right: REACH.sweepIn }), 150),
        hold(frame({ face: smug }), 120),
        hold(frame({ face: smug, right: REACH.sweepOut, lean: 2 }), 180),
        hold(frame({ face: smug, right: REACH.sweepIn }), 150),
        hold(frame({ face: smug }), 700),
      ],
    },
  },
});
