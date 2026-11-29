import { Scene } from 'phaser';

/**
 * Primera escena en arrancar. Aquí irá la carga mínima (logo/barra de carga) antes de Preload.
 * En el Hito 0 solo pasa directo a la escena de prueba.
 */
export class BootScene extends Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.scene.start('Test');
  }
}
