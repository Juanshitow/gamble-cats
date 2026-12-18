/**
 * Fichas del renacer que todavía no llegaron volando al contador. Es solo presentación: el core
 * ya las sumó. RebirthScene lo anota antes de renacer, así la UIScene que se reconstruye muestra
 * el contador sin ellas y las ve llegar (FX_EVENTS.rebirthRevealed).
 */
let pending = 0;

export function startRebirthCelebration(chips: number): void {
  pending = chips;
}

export function pendingRebirthChips(): number {
  return pending;
}

export function endRebirthCelebration(): void {
  pending = 0;
}
