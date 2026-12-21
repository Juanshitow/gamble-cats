/**
 * Dónde va cada cosa del Árbol Cósmico (640×360). Lo comparten el arte (`npm run art`) y la escena
 * (src/scenes/VipScene.ts), así la ruleta dibujada y los nodos del juego coinciden.
 *
 * La ruleta se centra en el cuerpo de Mamá (que se queda en su lugar del casino). Cada rama ocupa
 * una esquina: ♦ arriba a la izquierda, ♠ arriba a la derecha, ♥ abajo a la izquierda y ♣ abajo a
 * la derecha. Los nodos de las cuatro ramas usan los mismos lugares, espejados.
 */
import type { VipGroup, VipSuit } from '../../src/data/vip.ts';
import { FRONT } from './casinoLayout.ts';

export interface Pt {
  x: number;
  y: number;
}

/** Centro de la ruleta: el cuerpo de Mamá. */
export const VIP_CENTER: Pt = { x: FRONT.mom.x, y: FRONT.mom.y - 47 };

export const VIP_ROULETTE = {
  /** Radio de la parte que gira (casillas, cono y remaches). */
  spin: 90,
  /** El aro fijo de madera dorada, por fuera de las casillas. */
  rimInner: 90,
  rimOuter: 105,
  /** Fotogramas del giro: entre los 8 la ruleta avanza dos casillas y vuelve a empezar igual. */
  frames: 8,
  /** Casillas rojas y negras alternadas (sin el cero verde, así el giro se repite cada dos). */
  pockets: 36,
  /** Fotogramas por segundo del giro (una vuelta ≈ 18 s). */
  fps: 8,
} as const;

/** Tamaño de cada fotograma de la parte que gira y del aro fijo. */
export const VIP_SPIN_SIZE = VIP_ROULETTE.spin * 2 + 2;
export const VIP_RIM_SIZE = VIP_ROULETTE.rimOuter * 2 + 2;

/** Esquina de cada rama: signo de x e y respecto del centro. */
export const SUIT_SIDE: Record<VipSuit, Pt> = {
  diamonds: { x: -1, y: -1 },
  spades: { x: 1, y: -1 },
  hearts: { x: -1, y: 1 },
  clubs: { x: 1, y: 1 },
};

/**
 * Lugares de una rama (distancia al centro, hacia afuera de su esquina): la raíz R junto a la
 * ruleta, sus hijos A (más vertical) y B (más horizontal), los nietos A2 y B2, y un X de más.
 */
export const VIP_SLOTS = {
  R: { x: 118, y: 60 },
  A: { x: 172, y: 118 },
  B: { x: 186, y: 46 },
  A2: { x: 236, y: 136 },
  B2: { x: 252, y: 72 },
  X: { x: 290, y: 22 },
} as const satisfies Record<string, Pt>;

export type VipSlot = keyof typeof VIP_SLOTS;

/** El lugar de cada nodo del árbol (mejoras y mesas que vienen). */
export const VIP_NODE_SLOT: Readonly<Record<string, VipSlot>> = {
  feline_legacy: 'R',
  seed_money: 'A',
  better_rate: 'B',
  slots_table: 'A2',
  high_roller: 'B2',
  deep_pockets: 'X',
  veteran_mom: 'R',
  feline_strength: 'A',
  sharp_claw: 'B',
  inherited_paw: 'A2',
  eternal_combo: 'B2',
  blackjack_table: 'X',
  generous_nest: 'R',
  golden_glow: 'A',
  auto_opener: 'B',
  scratch_table: 'A2',
  inherited_sweep: 'B2',
  born_lucky: 'R',
  golden_lure: 'A',
  regular_client: 'B',
  telescope: 'A2',
  dice_table: 'B2',
  friendly_dealer: 'X',
};

/** El cero verde (la Ruleta): arriba del aro, donde estaría el 0 de una ruleta de verdad. */
export const VIP_ZERO: Pt = { x: VIP_CENTER.x, y: VIP_CENTER.y - (VIP_ROULETTE.rimOuter - 6) };

/** Centro de un nodo en la pantalla. */
export function vipNodePoint(id: string, suit: VipGroup): Pt {
  if (suit === 'zero') return VIP_ZERO;
  const slot = VIP_SLOTS[VIP_NODE_SLOT[id] ?? 'X'];
  const side = SUIT_SIDE[suit];
  return { x: VIP_CENTER.x + side.x * slot.x, y: VIP_CENTER.y + side.y * slot.y };
}

/** Donde nace cada rama: el medallón de su palo en el aro, mirando a la raíz. */
export function suitBadgePoint(suit: VipSuit, radius = VIP_ROULETTE.rimOuter - 6): Pt {
  const side = SUIT_SIDE[suit];
  const root = VIP_SLOTS.R;
  const len = Math.hypot(root.x, root.y);
  return {
    x: Math.round(VIP_CENTER.x + (side.x * root.x * radius) / len),
    y: Math.round(VIP_CENTER.y + (side.y * root.y * radius) / len),
  };
}

/** La barra de abajo (fichas del canje, Ver canje y RENACER). */
export const VIP_BAR = { x: 210, y: 314, w: 220, h: 34 } as const;
