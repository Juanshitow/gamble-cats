/**
 * Cuentas puras de las cartas del Blackjack (sin Phaser): dónde va cada carta de una mano, por dónde
 * vuela desde el zapato y qué cuadro mostrar mientras se da vuelta. Se prueban en tests/fx/.
 *
 * Darla vuelta sin rotar nada (rompería los píxeles): se achica el dorso, se ve de canto, se abre el
 * frente en blanco y aparece la carta. Es el truco de siempre del pixel art: cuadros dibujados.
 */
import { CARD, type CardSize } from '../../art/backgrounds/blackjackLayout';
import type { Pt } from './math';

/** Cuánto dura un vuelo y una vuelta (ms, a velocidad normal). */
export const CARD_FLIGHT_MS = 300;
export const CARD_FLIP_MS = 180;
/** Cuánto sube la carta sobre la recta al volar (px). */
export const CARD_LIFT = 10;

/** Los cuadros de la vuelta, del dorso al frente (el último lo pone la carta misma). */
export const FLIP_FRAMES = ['back', 'f0', 'f1', 'f2'] as const;
export type FlipFrame = (typeof FLIP_FRAMES)[number];

/**
 * La esquina de arriba a la izquierda de la carta `i` de una mano de `n`, centrada en `center` (las cartas se pisan:
 * cada una se corre `step` sobre la anterior, o menos si la mano no entra en `hand` px). En enteros.
 */
export function cardSlot(center: Pt, n: number, i: number, size: CardSize = CARD): Pt {
  const gaps = Math.max(0, n - 1);
  const step = gaps === 0 ? 0 : Math.min(size.step, Math.floor((size.hand - size.w) / gaps));
  const left = Math.round(center.x - (size.w + gaps * step) / 2);
  return { x: left + i * step, y: center.y };
}

/** Frena al llegar (sale rápido del zapato y se apoya despacio). */
function easeOut(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) * (1 - c) * (1 - c);
}

/**
 * La carta en vuelo, de `from` a `to`, con un arco chico hacia arriba que se va aplanando. `t` de 0
 * a 1 (a cualquier velocidad). En enteros para que no se desdibuje.
 */
export function cardFlightAt(from: Pt, to: Pt, t: number, lift = CARD_LIFT): Pt {
  const e = easeOut(t);
  const arc = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * lift;
  return {
    x: Math.round(from.x + (to.x - from.x) * e),
    y: Math.round(from.y + (to.y - from.y) * e - arc),
  };
}

/**
 * Qué se ve al darla vuelta (`t` de 0 a 1): los cuatro cuadros de la vuelta y después la cara
 * (`null`: ya se ve la carta). Hacia atrás (`toBack`) es el mismo camino al revés.
 */
export function flipFrameAt(t: number, toBack = false): FlipFrame | null {
  const c = Math.min(1, Math.max(0, t));
  const steps = FLIP_FRAMES.length + 1;
  const i = Math.min(steps - 1, Math.floor(c * steps));
  if (toBack) return i === steps - 1 ? 'back' : (FLIP_FRAMES[FLIP_FRAMES.length - 1 - i] ?? null);
  return FLIP_FRAMES[i] ?? null;
}
