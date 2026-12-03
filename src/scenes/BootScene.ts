import { Scene } from 'phaser';

/**
 * Primera escena en arrancar. Más adelante mostrará un logo mínimo; por ahora pasa directo
 * a Preload, que carga los assets.
 */
export class BootScene extends Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.scene.start('Preload');
  }
}
