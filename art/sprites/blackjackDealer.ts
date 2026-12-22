/**
 * El Crupier de la mesa de Blackjack (`blackjack_dealer`, 56×48): el mismo gato esmoquin del Catdex
 * (negro con hocico blanco, ojos amarillos, visera verde y chaleco rojo), parado detrás de la mesa.
 * Tiene cara de póquer: casi nunca se le mueve un bigote. El juego elige qué animación toca:
 *
 * - `idle` (en bucle): respira y mueve la cola. De vez en cuando, `blink` (parpadea), `twitch` (mueve
 *   una oreja) o `look` (mira tus cartas y las suyas).
 * - `shuffle` (en bucle): baraja mientras la mesa espera.
 * - `deal`: saca una carta del zapato (a su derecha) y la empuja hacia la mesa.
 * - `flip`: da vuelta la carta tapada.
 * - `peek`: con un As o un 10 a la vista, espía la carta tapada (por si tiene Blackjack).
 * - `tip`: ganaste: se toca la visera. `pay`: te paga de su caja de fichas (a su izquierda).
 * - `smirk`: ganó la casa: una sonrisita apenas, y arrastra tus fichas.
 * - `cheer` (en bucle): solo con un Blackjack natural se le rompe la cara de póquer y aplaude.
 */
import { CRUPIER_PARTS } from './cats/crupier.ts';
import { EYES, catHead, eyeClosed, mouth, nose, HEAD_W } from './cats/parts.ts';
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  outline,
  overlay,
  recolorMask,
  shade,
  shift,
  stroke,
  type Layer,
  type Rows,
} from './dsl.ts';

const W = 56;
const H = 48;
const {
  fur: FUR,
  muzzle,
  visor,
  body: BODY_ROWS,
  tail: TAIL_ROWS,
  eyes: EYES_OPEN,
} = CRUPIER_PARTS;

/** Dónde va cada parte (la cabeza baja 1 px al respirar). */
const HEAD = { x: 9, y: 2 };
const BODY = { x: 15, y: 27 };
const TAIL = { x: 37, y: 29 };

// ---- La cara ---------------------------------------------------------------------------------------

/** Ojos felices, cerrados en arco (^ ^), en amarillo para que se vean sobre el pelaje negro. */
const eyeHappy = art`
  ......
  ......
  .YYYY.
  Y....Y
  ......
  ......
  ......
`;

/** El ojo a medio cerrar (pícaro): el párpado negro tapa la mitad de arriba. */
function halfLid(eye: Rows): Rows {
  return ['bbbbbb', 'bbbbbb', 'bbbbbb', 'kkkkkk', ...eye.slice(4)];
}

const mouthOpen = art`
  .kkkk.
  .kppk.
  ..kk..
`;

/** La sonrisita: apenas sube una comisura. */
const mouthSmirk = art`
  k...kk
  .kkk..
`;

interface Face {
  eyes?: Rows;
  mouth?: Rows;
  /** Hacia dónde mira: corre ojos, nariz y boca 1 px. */
  dx?: number;
  dy?: number;
  /** La oreja derecha, doblada un instante. */
  twitch?: boolean;
}

function head(f: Face = {}): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, muzzle, 9, 14, { b: 'w', S: 'w' });
  h = shade(h, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  if (f.twitch) {
    h = overlay(h, art`__`, 30, 1);
    h = overlay(h, art`__`, 30, 2);
  }
  const eyes = f.eyes ?? EYES_OPEN;
  const dx = f.dx ?? 0;
  const dy = f.dy ?? 0;
  h = overlay(h, eyes, EYES.left.x + dx, EYES.left.y + dy);
  h = overlay(h, eyes, EYES.right.x + dx, EYES.right.y + dy);
  h = overlay(h, nose, 16 + dx, 18 + dy);
  h = overlay(h, f.mouth ?? mouth, 15 + dx, 20 + dy);
  h = outline(h);
  return compose(HEAD_W + 2, 26, [
    { rows: h, x: 1, y: 0 },
    { rows: visor, x: 0, y: 5 },
  ]);
}

// ---- La cola, los brazos y el mazo -----------------------------------------------------------------

/** La cola con la punta corrida `k` px (se mece). */
function tail(k: number): Rows {
  return TAIL_ROWS.map((row, y) => (y < 6 ? (shift([row], k, 0)[0] ?? row) : row));
}

type Path = readonly [number, number][];

/** Un brazo con la manga blanca de la camisa y la patita negra (con su contorno). */
function arm(points: Path): Rows {
  let a = stroke(W, H, points, 2.6, 'w');
  a = shade(a, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  const [px, py] = points[points.length - 1] ?? [0, 0];
  a = overlay(a, ellipse(W, H, px, py, 3.4, 2.8, 'b'));
  a = overlay(a, ellipse(W, H, px - 1, py - 1, 1.2, 0.8, 'S'));
  return outline(a);
}

/** El brazo derecho (del lado del zapato) y el izquierdo (del lado de la caja de fichas). */
const RIGHT = {
  rest: [
    [39, 31],
    [39, 36],
    [36, 39],
  ],
  reach: [
    [39, 31],
    [46, 30],
    [51, 28],
  ],
  slide: [
    [39, 31],
    [37, 38],
    [32, 43],
  ],
  lift: [
    [39, 31],
    [38, 35],
    [34, 36],
  ],
  peek: [
    [39, 31],
    [36, 39],
    [30, 44],
  ],
  visor: [
    [39, 31],
    [46, 24],
    [45, 12],
  ],
  shuffle: [
    [39, 31],
    [37, 36],
    [34, 38],
  ],
  clapUp: [
    [39, 31],
    [45, 25],
    [47, 19],
  ],
  clapIn: [
    [39, 31],
    [34, 29],
    [31, 27],
  ],
} as const satisfies Record<string, Path>;

const LEFT = {
  rest: [
    [19, 31],
    [19, 36],
    [22, 39],
  ],
  tray: [
    [19, 31],
    [12, 32],
    [5, 33],
  ],
  push: [
    [19, 31],
    [17, 38],
    [15, 44],
  ],
  sweepOut: [
    [19, 31],
    [14, 38],
    [8, 43],
  ],
  sweepIn: [
    [19, 31],
    [13, 35],
    [6, 37],
  ],
  shuffle: [
    [19, 31],
    [21, 36],
    [24, 38],
  ],
  clapUp: [
    [19, 31],
    [13, 25],
    [11, 19],
  ],
  clapIn: [
    [19, 31],
    [24, 29],
    [27, 27],
  ],
} as const satisfies Record<string, Path>;

/** Media baraja (de canto: los bordes crema y el dorso rojo arriba). */
const HALF_DECK = outline(art`
  rrrrr
  CCCCC
  CCCCC
`);
/** Las dos mitades intercalándose al barajar. */
const RIFFLE = outline(art`
  rrrrrrrrr
  CrCrCrCrC
  CCCCCCCCC
`);

/** Cómo está el mazo entre las patitas: junto, la izquierda arriba, la derecha arriba o intercalado. */
type Deck = 'none' | 'flat' | 'left' | 'right' | 'riffle';

function deck(kind: Deck): Layer[] {
  const x = 24;
  const y = 35;
  if (kind === 'none') return [];
  if (kind === 'riffle') return [{ rows: RIFFLE, x: x + 1, y: y + 1 }];
  return [
    { rows: HALF_DECK, x, y: y + (kind === 'left' ? -2 : 0) },
    { rows: HALF_DECK, x: x + 5, y: y + (kind === 'right' ? -2 : 0) },
  ];
}

interface Pose {
  face?: Face;
  headDy?: number;
  tail?: number;
  right?: Path;
  left?: Path;
  deck?: Deck;
}

function frame(p: Pose = {}): Rows {
  return compose(W, H, [
    { rows: tail(p.tail ?? 0), x: TAIL.x, y: TAIL.y },
    { rows: BODY_ROWS, x: BODY.x, y: BODY.y },
    { rows: head(p.face), x: HEAD.x, y: HEAD.y + (p.headDy ?? 0) },
    ...deck(p.deck ?? 'none'),
    { rows: arm(p.left ?? LEFT.rest), x: 0, y: 0 },
    { rows: arm(p.right ?? RIGHT.rest), x: 0, y: 0 },
  ]);
}

// ---- Las animaciones -------------------------------------------------------------------------------

/** Respirar (la cabeza baja y sube) mientras la cola se mece. */
const BREATH = [0, 0, 0, 0, 1, 1, 1, 1];
const SWAY = [0, 1, 1, 0, 0, -1, -1, 0];

const looking = (dx: number, dy: number): Face => ({ dx, dy });
const happyFace: Face = { eyes: eyeHappy, mouth: mouthOpen };
const smugFace: Face = { eyes: halfLid(EYES_OPEN), mouth: mouthSmirk };

const still = (rows: Rows) => ({ fps: 1, loop: false, frames: [rows] });
const shuffleHands = { left: LEFT.shuffle, right: RIGHT.shuffle };

export const blackjackDealer = defineSprite({
  id: 'blackjack_dealer',
  group: 'sala vip',
  size: [W, H],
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
      frames: [hold(frame({ face: { eyes: eyeClosed('b') } }), 110), frame()],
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
        hold(frame({ face: looking(0, 1) }), 560),
        hold(frame(), 140),
        hold(frame({ face: looking(-1, 1) }), 420),
        hold(frame(), 80),
      ],
    },
    shuffle: {
      fps: 8,
      loop: true,
      frames: [
        hold(frame({ ...shuffleHands, deck: 'flat' }), 220),
        hold(frame({ ...shuffleHands, deck: 'left', face: looking(0, 1) }), 120),
        hold(frame({ ...shuffleHands, deck: 'riffle', face: looking(0, 1) }), 90),
        hold(frame({ ...shuffleHands, deck: 'right', face: looking(0, 1) }), 120),
        hold(frame({ ...shuffleHands, deck: 'riffle', face: looking(0, 1) }), 90),
        hold(frame({ ...shuffleHands, deck: 'flat', headDy: 1 }), 260),
      ],
    },
    deal: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ right: RIGHT.reach, face: looking(1, 0) }), 110),
        hold(frame({ right: RIGHT.slide, face: looking(0, 1) }), 170),
        hold(frame({ right: RIGHT.lift }), 70),
      ],
    },
    flip: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ right: RIGHT.slide, face: looking(0, 1) }), 120),
        hold(frame({ right: RIGHT.lift, face: looking(0, 1) }), 140),
        hold(frame(), 60),
      ],
    },
    peek: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ right: RIGHT.slide, face: looking(0, 1) }), 140),
        hold(frame({ right: RIGHT.peek, face: looking(0, 1), headDy: 1 }), 620),
        hold(frame({ right: RIGHT.lift }), 120),
        hold(frame(), 80),
      ],
    },
    tip: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ right: RIGHT.lift }), 80),
        hold(frame({ right: RIGHT.visor, headDy: 1 }), 380),
        hold(frame({ right: RIGHT.lift }), 90),
        hold(frame(), 60),
      ],
    },
    pay: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ left: LEFT.tray, face: looking(-1, 0) }), 160),
        hold(frame({ left: LEFT.push, face: looking(0, 1) }), 240),
        hold(frame(), 80),
      ],
    },
    smirk: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ face: smugFace, left: LEFT.sweepOut }), 200),
        hold(frame({ face: smugFace, left: LEFT.sweepIn }), 150),
        hold(frame({ face: smugFace, left: LEFT.sweepOut }), 180),
        hold(frame({ face: smugFace, left: LEFT.sweepIn }), 150),
        hold(frame({ face: smugFace }), 700),
      ],
    },
    cheer: {
      fps: 6,
      loop: true,
      frames: [
        hold(frame({ face: happyFace, right: RIGHT.clapUp, left: LEFT.clapUp, headDy: -1 }), 160),
        hold(frame({ face: happyFace, right: RIGHT.clapIn, left: LEFT.clapIn }), 160),
      ],
    },
    watch_down: still(frame({ face: looking(0, 1) })),
  },
});
