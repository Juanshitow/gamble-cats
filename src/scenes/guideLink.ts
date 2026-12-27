/**
 * Lo que el tutorial del Crupier (GuideScene) necesita de las otras escenas, sin que se conozcan entre
 * ellas: dónde está cada cosa que hay que iluminar y si la pantalla está libre. Al revés, las otras
 * preguntan si está hablando. Es solo presentación: qué lección toca lo decide core/tutorial.ts.
 */
import { Scenes, type Scene } from 'phaser';
import type { GuideTarget, Lesson } from '../data/tutorial';

/** Una zona de la pantalla para iluminar. */
export interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Redonda (Mamá, un huevo) o con forma de botón. */
  shape: 'round' | 'box';
}

type FindSpot = () => Spot | null;

const targets = new Map<GuideTarget, FindSpot>();
let stageFree: ((lesson: Lesson) => boolean) | null = null;
let talking = false;

/** La escena dice dónde está eso; `null` = ahora no se puede señalar (tapado, cayendo, cerrado). */
export function provideTarget(scene: Scene, target: GuideTarget, find: FindSpot): void {
  targets.set(target, find);
  scene.events.once(Scenes.Events.SHUTDOWN, () => {
    if (targets.get(target) === find) targets.delete(target);
  });
}

export function findTarget(target: GuideTarget): Spot | null {
  return targets.get(target)?.() ?? null;
}

/** UIScene dice si el escenario está libre para esa lección (sin tarjetas, mesas ni carteles). */
export function provideStage(scene: Scene, free: (lesson: Lesson) => boolean): void {
  stageFree = free;
  scene.events.once(Scenes.Events.SHUTDOWN, () => {
    if (stageFree === free) stageFree = null;
  });
}

export function isStageFree(lesson: Lesson): boolean {
  return stageFree?.(lesson) ?? false;
}

/** ¿El Crupier está en pantalla? Mientras tanto el reloj del juego se congela. */
export function isGuideTalking(): boolean {
  return talking;
}

export function setGuideTalking(on: boolean): void {
  talking = on;
}
