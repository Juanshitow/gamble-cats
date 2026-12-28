/**
 * La pantalla de carga: el casino a oscuras y Mamá dormida (art/backgrounds/loading.ts). Es HTML de index.html, porque tiene
 * que verse antes de que exista el juego. Acá se llena su barra y, al terminar, se va.
 */
import { PROGRESS_BAR, SCREEN } from '../../art/backgrounds/casinoLayout';

const { x, w, inset } = PROGRESS_BAR;
const FROM = x + inset;
const WIDTH = w - 2 * inset;

const screen = (): HTMLElement | null => document.getElementById('gc-loading');

/** Cuánto va, de 0 a 1. La barra se llena de a un píxel del juego, como la de Mamá. */
export function showProgress(done: number): void {
  const box = screen();
  if (!box) return;
  const filled = (100 * (FROM + Math.round(WIDTH * done))) / SCREEN.width;
  box.style.setProperty('--filled', `${filled}%`);
  box.setAttribute('aria-valuenow', String(Math.round(done * 100)));
}

/** Terminó: Mamá abre los ojos y se encienden las luces. El juego ya corre detrás. */
export function endLoading(): void {
  const box = screen();
  if (!box) return;
  showProgress(1);
  box.classList.add('gc-done');
  box.addEventListener('transitionend', () => box.remove(), { once: true });
}
