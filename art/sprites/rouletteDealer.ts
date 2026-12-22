/**
 * La Gata Ruleta de crupier (`roulette_dealer`, 56×48): la misma gata del Catdex (blanca, oreja y
 * ojo rojos, oreja y ojo negros), sentada pegada a la rueda, detrás de su caja de fichas. El juego elige qué animación toca según lo que pasa en la mesa:
 *
 * - `idle` (en bucle): respira y mueve la cola. De vez en cuando, `blink` (parpadea), `twitch` (mueve
 *   una oreja) o `look` (mira hacia ti y hacia la rueda).
 * - `throw`: estira la pata hasta la rueda y lanza la bola.
 * - `watch_up` · `watch_mid` · `watch_down`: sigue la bola con la mirada mientras gira.
 * - `happy` (en bucle): ganaste: ojos felices, boca abierta y aplaude.
 *
 * Lleva la corbata de moño roja de crupier.
 * - `smug`: ganó la casa: sonrisa pícara y arrastra las fichas con la pata.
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
  recolorMask,
  shade,
  shift,
  stroke,
  type Layer,
  type Rows,
} from './dsl.ts';
import {
  EYES,
  blush,
  catBody,
  catHead,
  catPaw,
  catTail,
  eyeClosed,
  eyeColored,
  eyeDark,
  mouth,
  nose,
} from './cats/parts.ts';

const W = 56;
const H = 48;
const FUR = { base: 'w', shade: 'q', deep: 's' };

/** Dónde va cada parte (la cabeza baja 1 px al respirar). */
const HEAD = { x: 2, y: 2 };
const BODY = { x: 7, y: 26 };
const TAIL = { x: 2, y: 24 };
const LEFT_PAW = { x: 9, y: 38 };

// ---- La cara ---------------------------------------------------------------------------------------

/** La oreja izquierda de `catHead` (la derecha es su espejo), como en el Catdex. */
const earMask = art`
  ..........
  ....#.....
  ....##....
  ...#####..
  ...#######
  ...###....
  ...#......
`;

const eyeRed = eyeColored('t', 'r');

/** Ojos felices, cerrados en arco (^ ^): solo la línea, el resto deja ver el pelaje. */
const eyeHappy = art`
  ......
  ......
  .kkkk.
  k....k
  ......
  ......
  ......
`;

/** El ojo a medio cerrar (pícaro): el párpado tapa la mitad de arriba. */
function halfLid(eye: Rows): Rows {
  return ['wwwwww', 'wwwwww', 'wwwwww', 'kkkkkk', ...eye.slice(4)];
}

const mouthOpen = art`
  .kkkk.
  .kppk.
  ..kk..
`;

const mouthSmirk = art`
  k.kk..
  .k..kk
`;

interface Face {
  left: Rows;
  right: Rows;
  mouth?: Rows;
  /** Hacia dónde mira: corre ojos, nariz y boca 1 px. */
  dx?: number;
  dy?: number;
  /** La oreja negra, doblada un instante. */
  twitch?: boolean;
}

const NORMAL: Face = { left: eyeRed, right: eyeDark };

function head(f: Face): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, earMask, 0, 0, { w: 'r', q: 'R', s: 'R' });
  h = recolorMask(h, mirror(earMask), 26, 0, { w: 'b', q: 'k', s: 'k' });
  if (f.twitch) h = overlay(h, art`__`, 30, 1);
  if (f.twitch) h = overlay(h, art`__`, 30, 2);
  const dx = f.dx ?? 0;
  const dy = f.dy ?? 0;
  h = overlay(h, f.left, EYES.left.x + dx, EYES.left.y + dy);
  h = overlay(h, f.right, EYES.right.x + dx, EYES.right.y + dy);
  h = overlay(h, nose, 16 + dx, 18 + dy);
  h = overlay(h, f.mouth ?? mouth, 15 + dx, 20 + dy);
  h = overlay(h, blush, 5, 20);
  h = overlay(h, blush, 28, 20);
  return outline(h);
}

// ---- El cuerpo, la cola y los brazos -------------------------------------------------------------

const BODY_ROWS = catBody(FUR);
const TAIL_ROWS = mirror(catTail(FUR, 'b'));
const PAW = catPaw('w', 'q');

/** La corbata de moño roja del crupier, bajo la barbilla. */
const BOW_TIE = outline(art`
  tt....tt
  tttRRttt
  rttRRttr
  rr....rr
`);
const BOW = { x: 15, y: 27 };

/** La cola con la punta corrida `k` px (se mece). */
function tail(k: number): Rows {
  return TAIL_ROWS.map((row, y) => (y < 6 ? (shift([row], k, 0)[0] ?? row) : row));
}

type Path = readonly [number, number][];

/** Un brazo que sale del hombro y termina en una patita (con su contorno). */
function arm(points: Path): Rows {
  let a = stroke(W, H, points, 2.6, 'w');
  const [px, py] = points[points.length - 1] ?? [0, 0];
  a = overlay(a, ellipse(W, H, px, py, 3.4, 2.8, 'w'));
  a = shade(a, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  return outline(a);
}

/** El brazo derecho: apoyado, estirado hacia la rueda y arrastrando fichas. */
const ARM = {
  rest: [
    [30, 32],
    [32, 37],
    [32, 40],
  ],
  windUp: [
    [30, 32],
    [35, 30],
    [39, 28],
  ],
  reach: [
    [30, 32],
    [38, 29],
    [46, 25],
  ],
  sweepOut: [
    [30, 32],
    [40, 37],
    [48, 40],
  ],
  sweepIn: [
    [30, 32],
    [35, 37],
    [39, 40],
  ],
  clapUp: [
    [30, 32],
    [35, 27],
    [37, 22],
  ],
  clapIn: [
    [23, 30],
    [23, 30],
  ],
} as const satisfies Record<string, Path>;

/** El brazo izquierdo solo se levanta para aplaudir (si no, es una patita apoyada). */
const LEFT = {
  clapUp: [
    [10, 32],
    [5, 27],
    [3, 22],
  ],
  clapIn: [
    [17, 30],
    [17, 30],
  ],
} as const satisfies Record<string, Path>;

interface Pose {
  face?: Face;
  headDy?: number;
  tail?: number;
  right?: Path;
  left?: Path;
}

function frame(p: Pose = {}): Rows {
  const layers: Layer[] = [
    { rows: tail(p.tail ?? 0), x: TAIL.x, y: TAIL.y },
    { rows: BODY_ROWS, x: BODY.x, y: BODY.y },
    { rows: head(p.face ?? NORMAL), x: HEAD.x, y: HEAD.y + (p.headDy ?? 0) },
    { rows: BOW_TIE, x: BOW.x, y: BOW.y },
    p.left ? { rows: arm(p.left), x: 0, y: 0 } : { rows: PAW, x: LEFT_PAW.x, y: LEFT_PAW.y },
    { rows: arm(p.right ?? ARM.rest), x: 0, y: 0 },
  ];
  return compose(W, H, layers);
}

// ---- Las animaciones -------------------------------------------------------------------------------

/** Respirar (la cabeza baja y sube) mientras la cola se mece. */
const BREATH = [0, 0, 0, 0, 1, 1, 1, 1];
const SWAY = [0, 1, 1, 0, 0, -1, -1, 0];

const looking = (dx: number, dy: number): Face => ({ ...NORMAL, dx, dy });
const happyFace: Face = { left: eyeHappy, right: eyeHappy, mouth: mouthOpen };
const smugFace: Face = { left: halfLid(eyeRed), right: halfLid(eyeDark), mouth: mouthSmirk };

const still = (rows: Rows) => ({ fps: 1, loop: false, frames: [rows] });

export const rouletteDealer = defineSprite({
  id: 'roulette_dealer',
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
      frames: [
        hold(frame({ face: { left: eyeClosed('w'), right: eyeClosed('w') } }), 110),
        frame(),
      ],
    },
    twitch: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ face: { ...NORMAL, twitch: true } }), 80),
        hold(frame(), 80),
        hold(frame({ face: { ...NORMAL, twitch: true } }), 80),
        hold(frame(), 60),
      ],
    },
    look: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ face: looking(-1, 0) }), 520),
        hold(frame(), 140),
        hold(frame({ face: looking(1, 0) }), 520),
        hold(frame(), 80),
      ],
    },
    throw: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ face: looking(1, 0), right: ARM.windUp }), 90),
        hold(frame({ face: looking(1, 0), right: ARM.reach }), 260),
        hold(frame({ face: looking(1, 0), right: ARM.windUp }), 90),
        hold(frame({ face: looking(1, 0) }), 60),
      ],
    },
    watch_up: still(frame({ face: looking(1, -1) })),
    watch_mid: still(frame({ face: looking(1, 0) })),
    watch_down: still(frame({ face: looking(1, 1) })),
    happy: {
      fps: 6,
      loop: true,
      frames: [
        hold(frame({ face: happyFace, right: ARM.clapUp, left: LEFT.clapUp }), 160),
        hold(frame({ face: happyFace, right: ARM.clapIn, left: LEFT.clapIn, headDy: 1 }), 160),
      ],
    },
    smug: {
      fps: 10,
      loop: false,
      frames: [
        hold(frame({ face: smugFace, right: ARM.sweepOut }), 200),
        hold(frame({ face: smugFace, right: ARM.sweepIn }), 150),
        hold(frame({ face: smugFace }), 120),
        hold(frame({ face: smugFace, right: ARM.sweepOut }), 180),
        hold(frame({ face: smugFace, right: ARM.sweepIn }), 150),
        hold(frame({ face: smugFace }), 700),
      ],
    },
  },
});
