/**
 * El botón ♻ del borde derecho, debajo de la Tienda (GDD §10): abre el Árbol Cósmico. Aparece cuando
 * el canje ya daría alguna ficha (o si ya renaciste) y a su izquierda muestra el avance (`52/150`);
 * late y suena "ding" cuando se puede renacer.
 */
import { Geom, type Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import type { ChipsSummary } from '../core/rebirth';
import { registerSnapPoint } from '../debug/snapHooks';
import { MIN_CHIPS_TO_REBIRTH } from '../data/rebirth';
import { effectsReduced } from '../fx/effects';
import type { Session } from '../session';
import { makeButton } from './button';
import { DRAWER_BUTTON } from './drawer';
import { panel, pixelText } from './pixel';

const EDGE = 4;
const BUTTON_Y = 56;
/** El avance (52/150) a la izquierda del botón. */
const PROGRESS = { w: 64, h: 22 } as const;

/** Lo que se recuerda aunque la escena se reconstruya (al renacer o cambiar de idioma). */
const memory = { shown: false, ready: false };

export class RebirthButton {
  private readonly button: Phaser.GameObjects.Container;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly progress: Phaser.GameObjects.Container;
  private readonly progressText: Phaser.GameObjects.BitmapText;
  private pulse: Phaser.Tweens.Tween | null = null;
  private summary: ChipsSummary;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    depth: number,
    onPress: () => void,
  ) {
    this.summary = session.core.chips();
    const size = DRAWER_BUTTON;
    const x = SCREEN.width - EDGE - size;
    this.icon = scene.add.image(
      size / 2,
      size / 2,
      ATLAS.key,
      frameName('icon_rebirth', 'default', 0),
    );
    this.button = scene.add
      .container(x, BUTTON_Y, [panel(scene, 0, 0, size, size), this.icon])
      .setDepth(depth);
    this.button.setSize(size, size);
    this.button.setInteractive({
      hitArea: new Geom.Rectangle(size / 2, size / 2, size, size),
      hitAreaCallback: Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    makeButton(this.button, onPress);
    registerSnapPoint('rebirth', x + size / 2, BUTTON_Y + size / 2);

    this.progressText = pixelText(scene, 20, 7, '', 'cream');
    this.progress = scene.add
      .container(x - 4 - PROGRESS.w, BUTTON_Y, [
        panel(scene, 0, 0, PROGRESS.w, PROGRESS.h),
        scene.add.image(11, 11, ATLAS.key, frameName('lucky_chip', 'spin', 0)),
        this.progressText,
      ])
      .setDepth(depth);
    this.refresh(true);
  }

  /** Vuelve a calcular el canje (cuando cambian los gatos o las fichas). */
  refresh(initial = false): void {
    this.summary = this.session.core.chips();
    const s = this.session.core.state;
    const show = this.summary.total > 0 || s.stats.rebirths > 0 || s.chips > 0;
    const appeared = show && !memory.shown;
    memory.shown = show;
    this.button.setVisible(show);
    this.progress.setVisible(show);
    if (!show) return;
    if (appeared && !initial) {
      // Aparece con un saltito: hay algo nuevo que mirar.
      this.button.setScale(0);
      this.scene.tweens.add({
        targets: this.button,
        scale: 1,
        duration: 320,
        ease: 'Back.easeOut',
      });
      sfx().play('ability_ready', { vary: false });
    }

    const ready = this.summary.canRebirth;
    this.progressText
      .setText(`${this.summary.total}/${MIN_CHIPS_TO_REBIRTH}`)
      .setTint(paletteInt(ready ? 'gold_3' : 'cream'));
    if (ready && !memory.ready && !initial) sfx().play('ability_ready', { vary: false });
    memory.ready = ready;

    if (ready && !this.pulse) {
      this.icon.setScale(1);
      this.pulse = this.scene.tweens.add({
        targets: this.icon,
        scale: effectsReduced() ? 1.08 : 1.2,
        duration: 380,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.icon.setTint(paletteInt('gold_4'));
    } else if (!ready && this.pulse) {
      this.pulse.stop();
      this.pulse = null;
      this.icon.setScale(1).clearTint();
    }
  }
}
