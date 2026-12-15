/**
 * Habilidades activas (docs/GDD.md §5.1): se compran una vez en la Tienda y después se usan cuando
 * están listas; al usarlas empieza su espera (cooldown). Se pierden al renacer, como las mejoras.
 *
 * Añadir una habilidad = un objeto aquí + textos `ability.<id>.name` en i18n + ícono
 * `ability_<id>` en art/sprites/upgrades.ts. Un efecto de tipo nuevo necesita código en el core.
 */
import type { RarityId } from './rarities.ts';

/** Lo que un buff multiplica mientras dura. */
export type BuffStat = 'money' | 'clickPower';

export type AbilityEffect =
  /** Multiplica algo durante un rato (Hora Feliz). */
  | { kind: 'buff'; stat: BuffStat; mult: number; durationMs: number }
  /** Caen huevos ya mismo, aunque la canasta esté llena (Lluvia de Huevos). */
  | { kind: 'eggRain'; eggs: number }
  /** El próximo huevo que caiga es como mínimo de esta rareza (Todo al Rojo). */
  | { kind: 'minRarityNext'; rarity: RarityId };

export interface AbilityDef {
  id: string;
  price: number;
  cooldownMs: number;
  effect: AbilityEffect;
}

const MINUTE = 60_000;

export const ABILITIES: readonly AbilityDef[] = [
  {
    id: 'happy_hour',
    price: 10_000,
    cooldownMs: 5 * MINUTE,
    effect: { kind: 'buff', stat: 'money', mult: 7, durationMs: 30_000 },
  },
  {
    id: 'egg_rain',
    price: 50_000,
    cooldownMs: 8 * MINUTE,
    effect: { kind: 'eggRain', eggs: 10 },
  },
  {
    id: 'all_on_red',
    price: 250_000,
    cooldownMs: 15 * MINUTE,
    effect: { kind: 'minRarityNext', rarity: 'epic' },
  },
];

const BY_ID = new Map(ABILITIES.map((a) => [a.id, a]));

export function getAbility(id: string): AbilityDef | undefined {
  return BY_ID.get(id);
}
