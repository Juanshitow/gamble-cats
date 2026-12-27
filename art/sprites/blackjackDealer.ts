/**
 * El Crupier de la mesa de Blackjack (`blackjack_dealer`, 200×164): el gato esmoquin del Catdex (negro
 * con el hocico y los deditos blancos, ojos dorados, visera verde, ligas de oro, chaleco rojo y moño), grande, sentado
 * frente a ti del otro lado de la mesa. De la fila `BLACKJACK_DEALER_SIZE.table` para abajo lo tapa la
 * mesa: solo asoman los brazos, que se apoyan en la caja de fichas.
 *
 * Se dibuja por partes con volumen, como la Gata Ruleta (`sculpt.ts`). Una pose dice dónde va cada pata y qué cara pone;
 * cada cuadro es una pose. Tiene cara de póquer: casi nunca se le mueve un bigote. El juego elige qué animación toca:
 *
 * - `idle` (en bucle): respira. De vez en cuando, `blink` (parpadea), `twitch` (mueve una oreja) o
 *   `look` (mira tus cartas y las suyas).
 * - `shuffle` (en bucle): baraja mientras la mesa espera.
 * - `deal`: saca una carta del zapato (a su izquierda, a tu derecha) y la empuja por el paño.
 * - `flip`: da vuelta la carta tapada. `peek`: con un As o un 10 a la vista, la espía.
 * - `tip`: ganaste: se toca la visera. `pay`: te paga de su caja de fichas.
 * - `smirk`: ganó la casa: una sonrisita apenas, y arrastra tus fichas.
 * - `cheer`: el Blackjack es de la casa: se le rompe la cara de póquer y festeja a los saltitos, con la visera por el aire.
 * - `angry` y `sulk`: el Blackjack es tuyo: se queda helado, baja las orejas, echa vapor y golpea la mesa; después se queda
 *   ofendido, de brazos cruzados.
 * - `watch_down`: mira tus cartas y espera que decidas.
 */
import {
  BLACKJACK_DEALER_SIZE,
  DEALER_PARTY,
  DEALER_TANTRUM,
} from '../backgrounds/blackjackLayout.ts';
import type { PixelCanvas } from './canvas.ts';
import { drawn } from './canvasSprite.ts';
import {
  CX,
  SATIN,
  collar,
  head,
  paw,
  sleeve,
  torso,
  type Arm,
  type CrupierPose,
} from './crupier.ts';
import { hold, STD_LEGEND, type Rows, type TimedFrame } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';
import { catMark } from './objectKit.ts';
import { bowTie, part, type P } from './sculpt.ts';

const { w: W, h: H, table: TABLE } = BLACKJACK_DEALER_SIZE;

interface Pose extends CrupierPose {
  /** De brazos cruzados: el derecho tapa la otra pata. */
  crossed?: boolean;
  deck?: 'flat' | 'left' | 'right' | 'riffle';
}

/** Los brazos de tu izquierda (su derecha, hacia la caja y tus fichas) y de tu derecha (al zapato). */
const LEFT = {
  rest: { elbow: [55, 119], paw: [76, 130] },
  tray: { elbow: [57, 119], paw: [88, 128] },
  push: { elbow: [53, 125], paw: [70, 150] },
  sweepOut: { elbow: [46, 124], paw: [54, 148] },
  sweepIn: { elbow: [54, 123], paw: [81, 140] },
  clapUp: { elbow: [51, 114], paw: [80, 98], palm: true },
  clapIn: { elbow: [55, 115], paw: [91, 103] },
  shuffle: { elbow: [57, 119], paw: [81, 127] },
  party: { elbow: [45, 107], paw: [39, 84], palm: true },
  partyLow: { elbow: [45, 112], paw: [43, 93], palm: true },
  fist: { elbow: [47, 110], paw: [57, 90] },
  slam: { elbow: [51, 121], paw: [69, 137] },
  cross: { elbow: [58, 121], paw: [117, 107] },
  lift: { elbow: [57, 117], paw: [81, 121] },
} as const satisfies Record<string, Arm>;

const RIGHT = {
  rest: { elbow: [145, 119], paw: [124, 130] },
  reach: { elbow: [157, 109], paw: [174, 122] },
  slide: { elbow: [151, 122], paw: [126, 145] },
  lift: { elbow: [149, 117], paw: [137, 127] },
  peek: { elbow: [148, 122], paw: [115, 140] },
  visor: { elbow: [157, 84], paw: [145, 43] },
  clapUp: { elbow: [149, 114], paw: [120, 98], palm: true },
  clapIn: { elbow: [145, 115], paw: [109, 103] },
  shuffle: { elbow: [143, 119], paw: [119, 127] },
  party: { elbow: [155, 107], paw: [161, 84], palm: true },
  partyLow: { elbow: [155, 112], paw: [157, 93], palm: true },
  fist: { elbow: [153, 110], paw: [143, 90] },
  slam: { elbow: [149, 121], paw: [131, 137] },
  cross: { elbow: [142, 122], paw: [84, 112] },
  lift2: { elbow: [143, 117], paw: [119, 121] },
} as const satisfies Record<string, Arm>;

// ---- El mazo ----------------------------------------------------------------------------------

/** Un taco de cartas de dorso, en perspectiva: la de arriba con su filete y los cantos debajo. */
function pile(p: PixelCanvas, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, 6, 'velvet_2');
  p.hline(x, y, w, 'gold_3');
  p.vline(x, y, 6, 'gold_3');
  p.vline(x + w - 1, y, 6, 'gold_2');
  if (w > 12) p.stamp(catMark(5, 'y'), STD_LEGEND, x + Math.floor(w / 2) - 2, y + 1);
  for (let i = 0; i < h; i++) p.hline(x, y + 6 + i, w, i % 2 === 0 ? 'cream' : 'rare_common');
}

function deck(c: PixelCanvas, kind: Pose['deck']): void {
  if (!kind) return;
  part(c, (p) => {
    if (kind === 'flat') pile(p, CX - 10, 118, 20, 5);
    if (kind === 'left') {
      pile(p, CX - 17, 113, 11, 3);
      pile(p, CX + 3, 121, 11, 3);
    }
    if (kind === 'right') {
      pile(p, CX - 14, 121, 11, 3);
      pile(p, CX + 6, 113, 11, 3);
    }
    if (kind === 'riffle') {
      // Las dos mitades se intercalan: un abanico de cantos y dorsos.
      for (let i = 0; i < 11; i++) {
        const lift = Math.round(Math.abs(i - 5) * 1.1);
        p.rect(CX - 11 + i * 2, 114 + lift, 1, 14 - lift, i % 2 === 0 ? 'cream' : 'velvet_3');
        p.rect(CX - 10 + i * 2, 114 + lift, 1, 14 - lift, i % 2 === 0 ? 'rare_common' : 'velvet_2');
        p.rect(CX - 11 + i * 2, 114 + lift, 2, 1, 'gold_3');
      }
    }
  });
}

// ---- Las poses ---------------------------------------------------------------------------------

function frame(pose: Pose = {}): Rows {
  return drawn(W, H, (c) => {
    const dy = (pose.breath ? 1 : 0) - (pose.hop ?? 0);
    const left = pose.left ?? LEFT.rest;
    const right = pose.right ?? RIGHT.rest;
    torso(c, dy, TABLE);
    collar(c, dy);
    bowTie(c, CX, 91 + dy, SATIN, 14);
    head(c, pose, dy + (pose.headDy ?? 0));
    sleeve(c, [CX - 37, 102 + dy], left);
    if (pose.crossed) paw(c, left);
    sleeve(c, [CX + 37, 102 + dy], right);
    deck(c, pose.deck);
    if (!pose.crossed) paw(c, left);
    paw(c, right);
  });
}

const down: P = [0, 3];

/** Contento: ojos ^ ^, carcajada y cachetes rosados. */
const JOY = { eyes: 'happy', mouth: 'open', blush: 'pink' } as const satisfies Pose;
/** Furioso: cejas, dientes, orejas para atrás y la venita. */
const FURY = {
  eyes: 'angry',
  mouth: 'teeth',
  blush: 'velvet_3',
  flatEars: true,
  vein: true,
} as const satisfies Pose;

function party(): TimedFrame[] {
  const { gasp, hop, land, hops, clap, claps } = DEALER_PARTY;
  const jump = (i: number): TimedFrame[] => {
    // Un salto con las dos patas arriba y otro balanceándose, para un lado y para el otro.
    const [l, r] = [
      i % 4 === 3 ? LEFT.partyLow : LEFT.party,
      i % 4 === 1 ? RIGHT.partyLow : RIGHT.party,
    ];
    return [
      hold(frame({ ...JOY, hop: 3, visorUp: 9, left: l, right: r }), hop),
      hold(frame({ ...JOY, headDy: 1, left: LEFT.partyLow, right: RIGHT.partyLow }), land),
    ];
  };
  return [
    hold(frame({ eyes: 'wide', mouth: 'gasp', headDy: 1 }), gasp),
    ...Array.from({ length: hops }, (_, i) => jump(i)).flat(),
    ...Array.from({ length: claps }, () => [
      hold(frame({ ...JOY, left: LEFT.clapUp, right: RIGHT.clapUp, headDy: -1 }), clap),
      hold(frame({ ...JOY, left: LEFT.clapIn, right: RIGHT.clapIn }), clap),
    ]).flat(),
  ];
}

function tantrum(): TimedFrame[] {
  const { freeze, frown, up, down, slams, drum, drums } = DEALER_TANTRUM;
  return [
    hold(frame({ eyes: 'wide', mouth: 'gasp', headDy: -1 }), freeze),
    hold(frame({ ...FURY, headDy: 1 }), frown),
    ...Array.from({ length: slams }, () => [
      hold(frame({ ...FURY, left: LEFT.fist, right: RIGHT.fist, headDy: -1, steam: 1 }), up),
      hold(frame({ ...FURY, left: LEFT.slam, right: RIGHT.slam, headDy: 3, steam: 2 }), down),
    ]).flat(),
    ...Array.from({ length: drums }, (_, i) => {
      const [left, right] = i % 2 === 0 ? [LEFT.slam, RIGHT.fist] : [LEFT.fist, RIGHT.slam];
      return hold(frame({ ...FURY, left, right, headDy: 1, steam: i % 2 === 0 ? 1 : 2 }), drum);
    }),
  ];
}

const sulking = {
  eyes: 'sulk',
  mouth: 'pout',
  left: LEFT.cross,
  right: RIGHT.cross,
  crossed: true,
} as const;

const shuffleArms = { left: LEFT.shuffle, right: RIGHT.shuffle } as const;

export const blackjackDealer = canvasSprite('blackjack_dealer', [W, H], {
  idle: {
    fps: 10,
    loop: true,
    frames: [hold(frame(), 1100), hold(frame({ breath: true }), 1100)],
  },
  blink: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ eyes: 'half' }), 50),
      hold(frame({ eyes: 'closed' }), 110),
      hold(frame({ eyes: 'half' }), 50),
      hold(frame(), 60),
    ],
  },
  twitch: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ twitch: true }), 90),
      hold(frame(), 90),
      hold(frame({ twitch: true }), 90),
      hold(frame(), 60),
    ],
  },
  look: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ look: [-2, 2] }), 560),
      hold(frame(), 140),
      hold(frame({ look: [2, 2] }), 420),
      hold(frame(), 80),
    ],
  },
  shuffle: {
    fps: 8,
    loop: true,
    frames: [
      hold(frame({ ...shuffleArms, deck: 'flat', look: down }), 220),
      hold(frame({ left: LEFT.lift, right: RIGHT.shuffle, deck: 'left', look: down }), 120),
      hold(frame({ ...shuffleArms, deck: 'riffle', look: down }), 90),
      hold(frame({ left: LEFT.shuffle, right: RIGHT.lift2, deck: 'right', look: down }), 120),
      hold(frame({ ...shuffleArms, deck: 'riffle', look: down }), 90),
      hold(frame({ ...shuffleArms, deck: 'flat', breath: true }), 260),
    ],
  },
  deal: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ right: RIGHT.reach, look: [2, 1] }), 110),
      hold(frame({ right: RIGHT.slide, look: down }), 170),
      hold(frame({ right: RIGHT.lift }), 70),
    ],
  },
  flip: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ right: RIGHT.slide, look: down }), 120),
      hold(frame({ right: RIGHT.lift, look: down }), 140),
      hold(frame(), 60),
    ],
  },
  peek: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ right: RIGHT.slide, look: down }), 140),
      hold(frame({ right: RIGHT.peek, look: [0, 4], headDy: 2 }), 620),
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
      hold(frame({ left: LEFT.tray, look: [-2, 2] }), 160),
      hold(frame({ left: LEFT.push, look: down }), 240),
      hold(frame(), 80),
    ],
  },
  smirk: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ eyes: 'half', mouth: 'smirk', left: LEFT.sweepOut }), 200),
      hold(frame({ eyes: 'half', mouth: 'smirk', left: LEFT.sweepIn }), 150),
      hold(frame({ eyes: 'half', mouth: 'smirk', left: LEFT.sweepOut }), 180),
      hold(frame({ eyes: 'half', mouth: 'smirk', left: LEFT.sweepIn }), 150),
      hold(frame({ eyes: 'half', mouth: 'smirk' }), 700),
    ],
  },
  cheer: { fps: 10, loop: false, frames: party() },
  angry: { fps: 10, loop: false, frames: tantrum() },
  sulk: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ ...sulking, flatEars: true, steam: 2, look: [3, 0] }), 420),
      hold(frame({ ...sulking, look: [3, 0], breath: true }), 520),
      hold(frame({ ...sulking, look: [-2, 0] }), 360),
      hold(frame({ ...sulking, look: [3, 0], breath: true }), 460),
    ],
  },
  watch_down: still(frame({ look: down })),
});
