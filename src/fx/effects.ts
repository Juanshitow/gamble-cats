/**
 * Efectos de cámara: temblor y destello. Los dos se apagan con "Reducir efectos" (fotosensibilidad
 * y mareo, GDD §9.3).
 */
import type { Scene } from 'phaser';
import { PALETTE, type PaletteName } from '../../art/palette';
import { getSession } from '../session';

export function effectsReduced(): boolean {
  return getSession().core.state.settings.reduceEffects;
}

/**
 * Temblor de pantalla: la cámara se sacude `px` píxeles durante `ms`. Solo la cámara de la escena
 * que se pasa: si es el casino, el HUD de arriba se queda quieto.
 */
export function shake(scene: Scene, px: number, ms: number): void {
  if (effectsReduced()) return;
  const cam = scene.cameras.main;
  // Phaser mide la intensidad como fracción del tamaño de la cámara.
  cam.shake(ms, px / cam.width, true);
}

/** Temblor de todas las escenas activas a la vez (el escenario y el HUD con la tarjeta). */
export function shakeAll(scene: Scene, px: number, ms: number): void {
  for (const s of scene.game.scene.getScenes(true)) shake(s, px, ms);
}

/** Destello de pantalla completa del color dado, que se desvanece en `ms`. */
export function flash(scene: Scene, ms: number, color: PaletteName = 'white'): void {
  if (effectsReduced()) return;
  const hex = PALETTE[color];
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  scene.cameras.main.flash(ms, r, g, b, true);
}
