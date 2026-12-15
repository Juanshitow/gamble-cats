/**
 * Secuencias de revelación por rareza (docs/GDD.md §9.2): cuánto dura cada una y qué efectos
 * lleva. Es contenido (datos): la presentación (src/fx/revealSequence.ts) solo lo lee.
 *
 * Duraciones del GDD: Común 0,4 s · Poco común 0,6 · Especial 0,9 · Épico 1,5 · Legendario 2,5 ·
 * Mítico 3,5 · Cósmico 5. Son el tiempo desde el último toque hasta que la tarjeta terminó de
 * aparecer (su "pop" dura CARD_POP_MS): por eso `cardAtMs` = duración − CARD_POP_MS.
 * Cada rareza suma efectos a los de la anterior.
 */
// Con extensión .ts: este archivo también lo lee `npm run snap` (tools/, Node directo).
import type { SfxId } from '../../art/assetKeys.ts';
import type { RarityId } from './rarities.ts';

/** Lo que tarda la tarjeta en aparecer (de chica a su tamaño, con rebote). */
export const CARD_POP_MS = 260;

/** Qué hay detrás mientras se revela: nada, tramado oscuro, negro total o la galaxia. */
export type Backdrop = 'none' | 'dim' | 'black' | 'galaxy';

/** Rayos de luz giratorios detrás del huevo/tarjeta: del color de la rareza, dorados o arcoíris. */
export type RaysStyle = 'none' | 'rarity' | 'gold' | 'rainbow';

export interface RevealTier {
  /** Cuándo aparece la tarjeta (ms desde el último toque). */
  cardAtMs: number;
  /**
   * El huevo sube al centro de la pantalla, crece y se rompe ahí con suspenso (Épico en
   * adelante). Si no, se rompe en el piso y enseguida sale la tarjeta.
   */
  center: boolean;
  /** Cuándo se rompe el huevo en el centro (solo si `center`). */
  burstAtMs: number;
  backdrop: Backdrop;
  /** Latidos de suspenso antes de romperse: suena "pum-pum" y el huevo late. */
  heartbeats: number;
  /** Destellos del color de la rareza al romperse. */
  sparkles: number;
  /** Confeti del color de la rareza al romperse. */
  confetti: number;
  rays: RaysStyle;
  /** Temblor de pantalla al romperse, en px (0 = nada). "Reducir efectos" lo apaga. */
  shakePx: number;
  /** Destello blanco de pantalla al romperse. "Reducir efectos" lo apaga. */
  flash: boolean;
  /** Cámara lenta: los pedazos del huevo vuelan despacio un instante. */
  slowMo: boolean;
  /** Llueven monedas desde arriba. */
  coinRain: boolean;
  /** Banner gigante con la rareza ("¡LEGENDARIO!") arriba de la pantalla. */
  banner: boolean;
  /** Partículas por toda la pantalla, no solo en el huevo. */
  screenParticles: boolean;
  /** Al cobrar, el contador de dinero "explota" (crece, brilla y suelta destellos). */
  counterBlast: boolean;
  /** Sonido de la revelación (Épico en adelante suena al romperse; antes, con la tarjeta). */
  sound: SfxId;
}

const BASE: RevealTier = {
  cardAtMs: 140,
  center: false,
  burstAtMs: 0,
  backdrop: 'none',
  heartbeats: 0,
  sparkles: 5,
  confetti: 0,
  rays: 'none',
  shakePx: 0,
  flash: false,
  slowMo: false,
  coinRain: false,
  banner: false,
  screenParticles: false,
  counterBlast: false,
  sound: 'reveal_common',
};

export const REVEAL_TIERS: Readonly<Record<RarityId, RevealTier>> = {
  // Pop, humo y tarjeta.
  common: BASE,
  // + destellos verdes.
  uncommon: { ...BASE, cardAtMs: 340, sparkles: 14, sound: 'reveal_uncommon' },
  // + rayos de luz detrás, temblor leve.
  special: {
    ...BASE,
    cardAtMs: 640,
    sparkles: 14,
    rays: 'rarity',
    shakePx: 2,
    sound: 'reveal_special',
  },
  // + el fondo se oscurece, el huevo sube, tiembla y brilla; fanfarria; confeti morado.
  epic: {
    ...BASE,
    cardAtMs: 1240,
    center: true,
    burstAtMs: 1000,
    backdrop: 'dim',
    sparkles: 16,
    confetti: 30,
    rays: 'rarity',
    shakePx: 3,
    sound: 'reveal_epic',
  },
  // + cámara lenta, rayos dorados, lluvia de monedas, banner "¡LEGENDARIO!".
  legendary: {
    ...BASE,
    cardAtMs: 2240,
    center: true,
    burstAtMs: 1650,
    backdrop: 'dim',
    sparkles: 18,
    confetti: 30,
    rays: 'gold',
    shakePx: 4,
    slowMo: true,
    coinRain: true,
    banner: true,
    sound: 'reveal_legendary',
  },
  // + pantalla en negro con latido, destello, temblor fuerte, coro, partículas por todos lados.
  mythic: {
    ...BASE,
    cardAtMs: 3240,
    center: true,
    burstAtMs: 2500,
    backdrop: 'black',
    heartbeats: 3,
    sparkles: 20,
    confetti: 40,
    rays: 'rarity',
    shakePx: 6,
    flash: true,
    slowMo: true,
    coinRain: true,
    banner: true,
    screenParticles: true,
    sound: 'reveal_mythic',
  },
  // + el fondo se vuelve galaxia, todos los colores ciclan, el contador explota al cobrar.
  cosmic: {
    ...BASE,
    cardAtMs: 4740,
    center: true,
    burstAtMs: 3900,
    backdrop: 'galaxy',
    heartbeats: 4,
    sparkles: 24,
    confetti: 50,
    rays: 'rainbow',
    shakePx: 6,
    flash: true,
    slowMo: true,
    coinRain: true,
    banner: true,
    screenParticles: true,
    counterBlast: true,
    sound: 'reveal_cosmic',
  },
};

export function revealTier(rarity: RarityId): RevealTier {
  return REVEAL_TIERS[rarity];
}
