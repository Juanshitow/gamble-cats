import { Scene } from 'phaser';
import { ANIMS, ATLAS, BACKGROUNDS, FONT_SMALL, GENERATED_DIR } from '../../art/assetKeys';

/**
 * Carga todo lo que genera `npm run art`: el atlas de sprites, sus animaciones, la fuente bitmap
 * y el fondo. En Phaser, lo que se carga en `preload()` queda en cachés globales que cualquier
 * escena puede usar después.
 */
export class PreloadScene extends Scene {
  constructor() {
    super('Preload');
  }

  preload(): void {
    this.load.setPath(GENERATED_DIR);
    this.load.atlas(ATLAS.key, ATLAS.image, ATLAS.data);
    // Las animaciones se registran solas al terminar la carga (necesitan el atlas ya cargado).
    this.load.animation(ANIMS.key, ANIMS.data);
    this.load.bitmapFont(FONT_SMALL.key, FONT_SMALL.image, FONT_SMALL.data);
    for (const bg of Object.values(BACKGROUNDS)) this.load.image(bg.key, bg.image);
  }

  create(): void {
    this.scene.start('Casino');
  }
}
