/**
 * Variantes de gato (docs/GDD.md §3). Se tiran aparte de la rareza: cualquier gato puede salir
 * dorado u holográfico. `chance` es la probabilidad de cada una; "normal" es el resto.
 */
export const VARIANT_IDS = ['normal', 'golden', 'holo'] as const;

export type VariantId = (typeof VARIANT_IDS)[number];

export interface VariantDef {
  id: VariantId;
  chance: number;
  moneyMult: number;
}

export const VARIANTS: readonly VariantDef[] = [
  { id: 'golden', chance: 1 / 64, moneyMult: 5 },
  { id: 'holo', chance: 1 / 1024, moneyMult: 50 },
];

export function variantMoneyMult(id: VariantId): number {
  return VARIANTS.find((v) => v.id === id)?.moneyMult ?? 1;
}

export function isVariantId(value: unknown): value is VariantId {
  return typeof value === 'string' && (VARIANT_IDS as readonly string[]).includes(value);
}
