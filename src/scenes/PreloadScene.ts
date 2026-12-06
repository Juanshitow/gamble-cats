import { Scene } from 'phaser';
import {
  ANIMS,
  ATLAS,
  BACKGROUNDS,
  FONT_SMALL,
  GENERATED_DIR,
  SFX_IDS,
  sfxFile,
} from '../../art/assetKeys';
import { initAudio } from '../audio';
import { reportLoadedAudio } from '../debug/snapHooks';
import { addDitheredCopies } from '../fx/dither';

/**
 * Carga todo lo que genera `npm run art`: el atlas de sprites, sus animaciones, la fuente bitmap,
 * los fondos y los efectos de sonido (`npm run sfx`). En Phaser, lo que se carga en `preload()`
 * queda en cachés globales que cualquier escena puede usar después.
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
    for (const id of SFX_IDS) this.load.audio(id, sfxFile(id));
  }

  create(): void {
    // La galaxia del Cósmico aparece en pasos tramados: sus copias se arman aquí, en memoria.
    addDitheredCopies(this.textures, BACKGROUNDS.galaxy.key);
    initAudio(this.sound);
    reportLoadedAudio(SFX_IDS.filter((id) => this.cache.audio.exists(id)));
    this.scene.start('Casino');
  }
}
