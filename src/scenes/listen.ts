/**
 * Escuchar eventos del core desde una escena, dejando de escuchar sola cuando la escena se apaga
 * (al reiniciarla o cambiar de escena). Sin esto, una escena reiniciada seguiría recibiendo eventos
 * con objetos ya destruidos.
 */
import { Scenes, type Scene } from 'phaser';
import type { EventBus } from '../core/events';
import { onLangChange } from '../i18n';

export function listen<Events extends object, K extends keyof Events>(
  scene: Scene,
  bus: EventBus<Events>,
  type: K,
  handler: (payload: Events[K]) => void,
): void {
  const off = bus.on(type, handler);
  scene.events.once(Scenes.Events.SHUTDOWN, off);
}

/** Al cambiar el idioma, la escena se reconstruye (así todos sus textos pasan otra vez por t()). */
export function restartOnLangChange(scene: Scene): void {
  const off = onLangChange(() => scene.scene.restart());
  scene.events.once(Scenes.Events.SHUTDOWN, off);
}
