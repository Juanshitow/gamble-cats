/**
 * Fichas del renacer que todavía no llegaron volando al contador. Es solo presentación: el core
 * ya las sumó. RebirthScene lo anota antes de renacer, así la UIScene que se reconstruye muestra
 * el contador sin ellas y las ve llegar (FX_EVENTS.rebirthRevealed).
 */
let pending = 0;
/**
 * El primer renacer regala el Rasca y Gana, pero la puerta de la Sala VIP espera cerrada a que veas
 * el Árbol Cósmico: se abre al volver al escenario. También es solo presentación.
 */
let loungePremiere = false;

export function startRebirthCelebration(chips: number, opensLounge: boolean): void {
  pending = chips;
  loungePremiere = opensLounge;
}

export function loungePremierePending(): boolean {
  return loungePremiere;
}

export function endLoungePremiere(): void {
  loungePremiere = false;
}

export function pendingRebirthChips(): number {
  return pending;
}

export function endRebirthCelebration(): void {
  pending = 0;
}
