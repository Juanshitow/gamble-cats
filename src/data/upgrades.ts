/**
 * Mejoras de la Tienda (docs/GDD.md §5): se compran con dinero y se pierden al renacer.
 *
 * Añadir una mejora = añadir un objeto aquí + sus textos `upgrade.<id>.name` en i18n + su ícono
 * `upgrade_<id>` en art/sprites/shop.ts. El efecto se elige de la lista de `UpgradeEffect`; un
 * efecto de tipo nuevo sí necesita código en src/core/upgrades.ts (con su test).
 */

/**
 * Qué cambia cada nivel. Los "aditivos" suman `perLevel` por nivel; los "multiplicativos" (marcados
 * ×) multiplican por `perLevel` una vez por nivel.
 */
export type UpgradeEffect =
  /** +perLevel progreso por click. */
  | 'clickPower'
  /** × clicks requeridos para llenar la barra. */
  | 'barMult'
  /** × dinero de cada gato. */
  | 'moneyMult'
  /** × probabilidad de que el gato salga dorado. */
  | 'goldenMult'
  /** +perLevel huevos por barra. */
  | 'eggsPerBar'
  /** +perLevel probabilidad de crítico (0–1). */
  | 'critChance'
  /** +perLevel niveles de suerte. */
  | 'luck'
  /** +perLevel al combo máximo. */
  | 'comboMax'
  /** +perLevel clicks automáticos por segundo. */
  | 'autoClicks'
  /**
   * +perLevel rarezas (desde Común) cuyos huevos se abren con solo pasar el mouse por encima
   * (Patita Barredora). Solo rarezas de un toque: ver SWEEP_MAX_RARITIES en core/economy.ts.
   */
  | 'sweepRarities'
  /** × frecuencia de la Ficha Dorada (la espera entre fichas se divide por esto). */
  | 'chipFrequency';

export const MULTIPLICATIVE_EFFECTS: ReadonlySet<UpgradeEffect> = new Set([
  'barMult',
  'moneyMult',
  'goldenMult',
  'chipFrequency',
]);

export interface UpgradeDef {
  id: string;
  effect: UpgradeEffect;
  /** Lo que suma (efectos aditivos) o multiplica (multiplicativos) cada nivel. */
  perLevel: number;
  /** Costo del primer nivel. El nivel `n` (desde 0) cuesta `baseCost × costGrowth^n`. */
  baseCost: number;
  costGrowth: number;
  /** Nivel máximo; `Infinity` = sin tope. */
  maxLevel: number;
}

/**
 * En el orden en que aparecen en la Tienda (docs/GDD.md §5). Las mejoras de click encarecen rápido
 * para que no vuelvan trivial la barra: con más dinero por nivel de Mamá (2026-12-24), Patitas,
 * Zarpazo y Nido suben más de precio o cada click daría un huevo. Se ajustan con `npm run sim`.
 */
export const UPGRADES: readonly UpgradeDef[] = [
  {
    id: 'strong_paws',
    effect: 'clickPower',
    perLevel: 1,
    baseCost: 8,
    costGrowth: 2,
    maxLevel: Infinity,
  },
  {
    id: 'express_bar',
    effect: 'barMult',
    perLevel: 0.93,
    baseCost: 50,
    costGrowth: 2.2,
    maxLevel: 15,
  },
  {
    id: 'golden_milk',
    effect: 'moneyMult',
    perLevel: 1.25,
    baseCost: 100,
    costGrowth: 1.9,
    maxLevel: Infinity,
  },
  {
    id: 'midas_touch',
    effect: 'goldenMult',
    perLevel: 1.15,
    baseCost: 500,
    costGrowth: 2,
    maxLevel: 10,
  },
  // Imán de Fichas (Hito 6): la Ficha Dorada sale 10% más seguido por nivel (×2,6 al máximo).
  {
    id: 'chip_magnet',
    effect: 'chipFrequency',
    perLevel: 1.1,
    baseCost: 5000,
    costGrowth: 2.2,
    maxLevel: 10,
  },
  {
    id: 'extra_nest',
    effect: 'eggsPerBar',
    perLevel: 1,
    baseCost: 5000,
    costGrowth: 10,
    maxLevel: 9,
  },
  {
    id: 'crit_swipe',
    effect: 'critChance',
    perLevel: 0.02,
    baseCost: 300,
    costGrowth: 2.6,
    maxLevel: 25,
  },
  {
    id: 'four_leaf',
    effect: 'luck',
    perLevel: 1,
    baseCost: 500,
    costGrowth: 1.8,
    maxLevel: 50,
  },
  {
    id: 'cat_streak',
    effect: 'comboMax',
    perLevel: 10,
    baseCost: 1000,
    costGrowth: 3,
    maxLevel: 10,
  },
  {
    id: 'robo_paw',
    effect: 'autoClicks',
    perLevel: 0.25,
    baseCost: 10000,
    costGrowth: 2.6,
    maxLevel: 20,
  },
  // Nv. 1: abre los Comunes al pasar el mouse; Nv. 2: también los Poco comunes; Nv. 3: los Especiales.
  // $1K, $10K y $100K: con el ritmo del sim se alcanzan hacia los minutos 12, 25 y 40.
  {
    id: 'sweeping_paw',
    effect: 'sweepRarities',
    perLevel: 1,
    baseCost: 1000,
    costGrowth: 10,
    maxLevel: 3,
  },
];

const BY_ID = new Map(UPGRADES.map((u) => [u.id, u]));

export function getUpgrade(id: string): UpgradeDef | undefined {
  return BY_ID.get(id);
}
