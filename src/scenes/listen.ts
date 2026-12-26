/**
 * Escuchar eventos del core desde una escena, dejando de escuchar sola cuando la escena se apaga
 * (al reiniciarla o cambiar de escena). Sin esto, una escena reiniciada seguiría recibiendo eventos
 * con objetos ya destruidos.
 */
import { Scenes, type Scene } from 'phaser';
import type { EventBus } from '../core/events';
import { onTextsChange } from '../i18n';

export function listen<Events extends object, K extends keyof Events>(
  scene: Scene,
  bus: EventBus<Events>,
  type: K,
  handler: (payload: Events[K]) => void,
): void {
  const off = bus.on(type, handler);
  scene.events.once(Scenes.Events.SHUTDOWN, off);
}

/**
 * Al cambiar el idioma o la notación de los números, la escena se reconstruye (así todos sus textos
 * se escriben otra vez).
 */
export function restartOnTextsChange(scene: Scene): void {
  const off = onTextsChange(() => scene.scene.restart());
  scene.events.once(Scenes.Events.SHUTDOWN, off);
}
