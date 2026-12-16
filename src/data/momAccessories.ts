/**
 * Accesorios de Mamá (docs/GDD.md §2.5): cada 5 niveles se pone uno nuevo, que reemplaza al
 * anterior. El dibujo es `mom_acc_<id>` y dónde va está en art/backgrounds/casinoLayout.ts.
 * Textos: `momAccessory.<id>`.
 */
import type { MomAccessoryId } from '../../art/backgrounds/casinoLayout.ts';

export interface MomAccessoryDef {
  id: MomAccessoryId;
  /** Nivel de Mamá desde el que lo lleva puesto. */
  level: number;
}

/** De menor a mayor nivel. */
export const MOM_ACCESSORIES: readonly MomAccessoryDef[] = [
  { id: 'clover_pin', level: 5 },
  { id: 'party_hat', level: 10 },
  { id: 'fedora', level: 15 },
  { id: 'top_hat', level: 20 },
  { id: 'tiara', level: 25 },
  { id: 'crown', level: 30 },
];

/** El accesorio que lleva Mamá en ese nivel (el último que alcanzó), o null antes del Nv. 5. */
export function accessoryForLevel(level: number): MomAccessoryDef | null {
  let current: MomAccessoryDef | null = null;
  for (const a of MOM_ACCESSORIES) if (level >= a.level) current = a;
  return current;
}
