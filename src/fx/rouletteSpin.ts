/**
 * Cómo giran la rueda y la bola de la Ruleta (cuentas puras, sin Phaser: tests/fx/rouletteSpin.test.ts).
 *
 * El número ya lo decidió el core al apostar; acá solo se arma un camino que termina ahí:
 * 1. La rueda gira en el sentido del reloj y frena hasta quedar con la casilla ganadora arriba.
 * 2. La bola corre al revés por la pista, frenando, y a los `dropAt` ms se suelta hacia adentro.
 * 3. Cae sobre las casillas, rebota en los separadores (`hops`) y queda en la suya a los `settleAt`.
 * 4. Después viaja con la rueda hasta que se detiene.
 *
 * Dónde se suelta la bola se calcula hacia atrás desde la casilla: los rebotes no miran la apuesta,
 * así que no hay "casi aciertos" armados.
 */
import {
  POCKET_ANGLE,
  ROULETTE_FRAMES,
  ROULETTE_GEOM,
  ROULETTE_STEPS_PER_POCKET,
  frameWithPocketOnTop,
} from '../../art/backgrounds/rouletteLayout';
import type { Pt } from './math';

const TAU = Math.PI * 2;
const mod = (n: number, m: number): number => ((n % m) + m) % m;

export interface SpinPlan {
  /** Medias casillas giradas al empezar y cuántas más gira hasta frenar. */
  fromStep: number;
  steps: number;
  /** La casilla donde termina la bola (índice en ROULETTE_WHEEL). */
  pocket: number;
  /** Cuándo se suelta la bola, cuándo queda en su casilla y cuándo frena la rueda (ms). */
  dropAt: number;
  settleAt: number;
  endAt: number;
  /** Ángulo de pantalla donde se lanza la bola y cuánto recorre por la pista (rad, al revés del reloj). */
  ballStart: number;
  orbit: number;
  /** Cuánto le falta a la bola la velocidad que traía al soltarse (0–1: 0,2 = va al 20%). */
  dropSpeed: number;
  /** Lo que recorre sobre la rueda desde que se suelta hasta su casilla (rad, negativo). */
  travel: number;
  /** Altura de cada rebote (px hacia afuera) y cuánto dura cada uno respecto de los otros. */
  hops: readonly { height: number; length: number }[];
}

export const SPIN_TIMING = { dropAt: 2600, settleAt: 3900, endAt: 5200 } as const;
/** Vueltas de la bola por la pista y cuántas de más da la rueda. */
const BALL_TURNS = 3.2;
const WHEEL_EXTRA_TURNS = 1;
const DROP_SPEED = 0.2;
/** De la caída a los rebotes: la parte del tiempo que tarda en bajar a las casillas. */
const FALL_PART = 0.28;

/** Medias casillas giradas (con decimales) a los `t` ms: frena parejo hasta parar en `endAt`. */
function stepAt(spin: SpinPlan, t: number): number {
  const k = Math.min(1, Math.max(0, t / spin.endAt));
  return spin.fromStep + spin.steps * (1 - (1 - k) ** 2);
}

/** El fotograma que se ve (la rueda avanza de a media casilla). */
function shownStep(spin: SpinPlan, t: number): number {
  return Math.floor(stepAt(spin, t) + 1e-6);
}

/** Ángulo de pantalla de un ángulo de la rueda (0 = centro del 0 verde) con la rueda en `step`. */
function screenAngle(rel: number, step: number): number {
  return -Math.PI / 2 + rel + (step / ROULETTE_STEPS_PER_POCKET) * POCKET_ANGLE;
}

/** Velocidad de la bola en la pista al empezar (rad/ms): frena parejo hasta `dropSpeed` de eso. */
function ballSpeed0(spin: SpinPlan): number {
  return (2 * spin.orbit) / (spin.dropAt * (1 + spin.dropSpeed));
}

function ballOnTrack(spin: SpinPlan, t: number): number {
  const w0 = ballSpeed0(spin);
  const decel = (w0 * (1 - spin.dropSpeed)) / spin.dropAt;
  return spin.ballStart - (w0 * t - 0.5 * decel * t * t);
}

/**
 * Arma el giro. `fromFrame`: donde quedó la rueda la vez anterior. `hops`: los rebotes (los elige
 * quien llama, al azar; con Reducir efectos pueden ser menos).
 */
export function planRouletteSpin(
  pocket: number,
  fromFrame: number,
  hops: readonly { height: number; length: number }[],
  timing: { dropAt: number; settleAt: number; endAt: number } = SPIN_TIMING,
): SpinPlan {
  const target = frameWithPocketOnTop(pocket);
  const steps = mod(target - fromFrame, ROULETTE_FRAMES) + ROULETTE_FRAMES * WHEEL_EXTRA_TURNS;
  const base: SpinPlan = {
    fromStep: fromFrame,
    steps,
    pocket,
    ...timing,
    ballStart: 0,
    orbit: BALL_TURNS * TAU,
    dropSpeed: DROP_SPEED,
    travel: 0,
    hops,
  };
  // Al soltarse, la bola va al revés de la rueda: sobre la rueda corre a la suma de las dos.
  const wheelSpeed =
    (2 * steps * (1 - base.dropAt / base.endAt) * POCKET_ANGLE) /
    (base.endAt * ROULETTE_STEPS_PER_POCKET);
  const relSpeed = ballSpeed0(base) * DROP_SPEED + wheelSpeed;
  // Frena con una curva cúbica: recorre un tercio de lo que haría a esa velocidad.
  const travel = -(relSpeed * (base.settleAt - base.dropAt)) / 3;
  // Hacia atrás: dónde tiene que estar al soltarse para terminar justo en su casilla.
  const relAtDrop = pocket * POCKET_ANGLE - travel;
  const atDrop = screenAngle(relAtDrop, shownStep(base, base.dropAt));
  return { ...base, travel, ballStart: mod(atDrop + base.orbit, TAU) };
}

export type BallPhase = 'track' | 'fall' | 'bounce' | 'rest';

export interface SpinView {
  /** El fotograma de la rueda (0 … ROULETTE_FRAMES − 1). */
  frame: number;
  /** La bola, respecto del centro de la rueda (px, con decimales: la escena redondea). */
  ball: Pt;
  phase: BallPhase;
  /** Rebotes terminados (al cambiar, suena el "tic"). */
  hops: number;
  /** Ya quedó en su casilla. */
  landed: boolean;
  /** La rueda ya frenó. */
  done: boolean;
}

const at = (angle: number, radius: number): Pt => ({
  x: Math.cos(angle) * radius,
  y: Math.sin(angle) * radius,
});

export function rouletteSpinAt(spin: SpinPlan, t: number): SpinView {
  const step = shownStep(spin, t);
  const frame = mod(step, ROULETTE_FRAMES);
  const done = t >= spin.endAt;
  const { ballTrack, ringInner, ballRest } = ROULETTE_GEOM;
  if (t < spin.dropAt) {
    return {
      frame,
      ball: at(ballOnTrack(spin, Math.max(0, t)), ballTrack),
      phase: 'track',
      hops: 0,
      landed: false,
      done,
    };
  }
  const rel0 = spin.pocket * POCKET_ANGLE - spin.travel;
  if (t >= spin.settleAt) {
    return {
      frame,
      ball: at(screenAngle(spin.pocket * POCKET_ANGLE, step), ballRest),
      phase: 'rest',
      hops: spin.hops.length,
      landed: true,
      done,
    };
  }
  const s = (t - spin.dropAt) / (spin.settleAt - spin.dropAt);
  const rel = rel0 + spin.travel * (1 - (1 - s) ** 3);
  const angle = screenAngle(rel, step);
  const top = ringInner + 1;
  if (s < FALL_PART) {
    const k = s / FALL_PART;
    return {
      frame,
      ball: at(angle, ballTrack - (ballTrack - top) * k * k),
      phase: 'fall',
      hops: 0,
      landed: false,
      done,
    };
  }
  // Rebotes: arcos cada vez más bajos; en el último baja hasta el fondo de la casilla.
  const total = spin.hops.reduce((a, h) => a + h.length, 0) || 1;
  let left = ((s - FALL_PART) / (1 - FALL_PART)) * total;
  let hop = 0;
  while (hop < spin.hops.length - 1 && left >= (spin.hops[hop]?.length ?? 0)) {
    left -= spin.hops[hop]?.length ?? 0;
    hop++;
  }
  const current = spin.hops[hop] ?? { height: 0, length: 1 };
  const u = Math.min(1, left / current.length);
  const last = hop === spin.hops.length - 1;
  const floor = last ? top - (top - ballRest) * u * u : top;
  return {
    frame,
    ball: at(angle, floor + current.height * 4 * u * (1 - u)),
    phase: 'bounce',
    hops: hop,
    landed: false,
    done,
  };
}

/** El primer rebote salta entre esta parte y la otra del hondo de las casillas (px). */
const HOP_HEIGHT = { min: 0.44, extra: 0.25 } as const;

/** Rebotes al azar: de 2 a 4, cada uno más bajo y más corto que el anterior. */
export function rouletteHops(
  random: () => number,
  reduced: boolean,
): { height: number; length: number }[] {
  const depth = ROULETTE_GEOM.ringInner - ROULETTE_GEOM.floorInner;
  const count = reduced ? 2 : 2 + Math.floor(random() * 3);
  return Array.from({ length: count }, (_, i) => ({
    height: depth * (HOP_HEIGHT.min + random() * HOP_HEIGHT.extra) * 0.62 ** i,
    length: 0.7 ** i,
  }));
}
