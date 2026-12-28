import { Core, Loader, Scene } from 'phaser';
import {
  ANIMS,
  ATLAS,
  BACKGROUNDS,
  FONT_SMALL,
  GENERATED_DIR,
  SFX_IDS,
  sfxFile,
} from '../../art/assetKeys';
import { initAudio, music } from '../audio';
import { reportLoadedAudio } from '../debug/snapHooks';
import { VIP_ROULETTE, VIP_SPIN_SIZE } from '../../art/backgrounds/vipLayout';
import {
  ROULETTE_FRAMES,
  ROULETTE_FRAME_SIZE,
  rouletteFrameAt,
} from '../../art/backgrounds/rouletteLayout';
import { BARON_FRAME, baronFrames } from '../../art/backgrounds/baronLayout';
import { GUIDE_FRAME, guideFrames } from '../../art/backgrounds/guideLayout';
import { addDitheredCopies } from '../fx/dither';
import { getSession, startsInCasino } from '../session';
import { endLoading, showProgress } from '../ui/loadingScreen';
import { loadLayers } from './intro/stage';
import { menuPicture } from './MenuScene';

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
    this.load.on(Loader.Events.PROGRESS, showProgress);
    this.load.setPath(GENERATED_DIR);
    this.load.atlas(ATLAS.key, ATLAS.image, ATLAS.data);
    // Las animaciones se registran solas al terminar la carga (necesitan el atlas ya cargado).
    this.load.animation(ANIMS.key, ANIMS.data);
    this.load.bitmapFont(FONT_SMALL.key, FONT_SMALL.image, FONT_SMALL.data);
    for (const bg of Object.values(BACKGROUNDS)) this.load.image(bg.key, bg.image);
    for (const id of SFX_IDS) this.load.audio(id, sfxFile(id));
    if (!startsInCasino()) void loadLayers(menuPicture());
  }

  create(): void {
    // La galaxia del Cósmico aparece en pasos tramados: sus copias se arman aquí, en memoria.
    addDitheredCopies(this.textures, BACKGROUNDS.galaxy.key);
    // El Árbol Cósmico aparece igual; su ruleta viene en una tira: cada fotograma es un cuadro con nombre.
    addDitheredCopies(this.textures, BACKGROUNDS.vip.key);
    const spin = this.textures.get(BACKGROUNDS.vipSpin.key);
    for (let i = 0; i < VIP_ROULETTE.frames; i++)
      spin.add(String(i), 0, i * VIP_SPIN_SIZE, 0, VIP_SPIN_SIZE, VIP_SPIN_SIZE);
    // La rueda de la Ruleta: una hoja con todos sus fotogramas en filas.
    const wheel = this.textures.get(BACKGROUNDS.rouletteWheel.key);
    for (let i = 0; i < ROULETTE_FRAMES; i++) {
      const at = rouletteFrameAt(i);
      wheel.add(String(i), 0, at.x, at.y, ROULETTE_FRAME_SIZE, ROULETTE_FRAME_SIZE);
    }
    // El Crupier del tutorial: una fila por pose y una columna por cara.
    const guide = this.textures.get(BACKGROUNDS.crupierGuide.key);
    for (const f of guideFrames()) guide.add(f.name, 0, f.x, f.y, GUIDE_FRAME.w, GUIDE_FRAME.h);
    const baron = this.textures.get(BACKGROUNDS.baron.key);
    for (const f of baronFrames()) baron.add(f.name, 0, f.x, f.y, BARON_FRAME.w, BARON_FRAME.h);
    initAudio(this.sound);
    // La música es de todo el juego, no de una escena: mira la partida en cada cuadro.
    this.game.events.on(Core.Events.STEP, () => {
      const { buffs, settings } = getSession().core.state;
      music().update(buffs, settings.volume);
    });
    reportLoadedAudio(SFX_IDS.filter((id) => this.cache.audio.exists(id)));
    if (startsInCasino()) {
      this.scene.start('Casino');
      endLoading();
      return;
    }
    // El menú saca la pantalla de carga cuando tiene su dibujo.
    this.scene.start('Menu');
  }
}
