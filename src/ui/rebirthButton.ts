/**
 * El botón ♻ del borde derecho, debajo de la Tienda (GDD §10): abre el Árbol Cósmico. Se ve desde el
 * principio, apagado y con candado hasta que puedas renacer por primera vez (igual se puede entrar a
 * mirar); a su izquierda muestra el avance (`52/150`). Cuando se puede renacer, el candado salta, el
 * botón late y UIScene pone el aviso.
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

/** El candado, en la esquina de abajo a la derecha del botón. */
const LOCK_AT = DRAWER_BUTTON - 5;

export class RebirthButton {
  private readonly button: Phaser.GameObjects.Container;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly lock: Phaser.GameObjects.Image;
  private readonly progressText: Phaser.GameObjects.BitmapText;
  private pulse: Phaser.Tweens.Tween | null = null;
  private ready = false;
  private dropping = false;
  private summary: ChipsSummary;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    depth: number,
    onPress: () => void,
    /** Acaba de alcanzar para renacer (no al cargar una partida que ya podía). */
    private readonly onReady: (chips: number) => void,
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
    this.lock = scene.add.image(LOCK_AT, LOCK_AT, ATLAS.key, frameName('vip_lock', 'default', 0));
    this.button = scene.add
      .container(x, BUTTON_Y, [panel(scene, 0, 0, size, size), this.icon, this.lock])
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
    scene.add
      .container(x - 4 - PROGRESS.w, BUTTON_Y, [
        panel(scene, 0, 0, PROGRESS.w, PROGRESS.h),
        scene.add.image(11, 11, ATLAS.key, frameName('lucky_chip', 'spin', 0)),
        this.progressText,
      ])
      .setDepth(depth);
    this.refresh(true);
  }

  /** El botón con su avance, en pantalla (lo que ilumina el Crupier). */
  rect(): { x: number; y: number; w: number; h: number } {
    const w = DRAWER_BUTTON + 4 + PROGRESS.w;
    return { x: SCREEN.width - EDGE - w, y: BUTTON_Y, w, h: DRAWER_BUTTON };
  }

  /** Vuelve a calcular el canje (cuando cambian los gatos o las fichas). */
  refresh(initial = false): void {
    this.summary = this.session.core.chips();
    const { rebirths } = this.session.core.state.stats;
    const ready = this.summary.canRebirth;
    const locked = !ready && rebirths === 0;
    if (!locked && this.lock.visible && !initial) this.dropLock();
    else if (!this.dropping) this.lock.setVisible(locked);
    if (locked) this.icon.setTint(paletteInt('grey_2'));
    else if (!ready) this.icon.clearTint();
    this.progressText
      .setText(`${this.summary.total}/${MIN_CHIPS_TO_REBIRTH}`)
      .setTint(paletteInt(ready ? 'gold_3' : 'cream'));
    if (ready && !this.ready && !initial) {
      sfx().play('ability_ready', { vary: false });
      this.onReady(this.summary.total);
    }
    this.ready = ready;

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

  /** Ya se puede renacer por primera vez: el candado salta del botón y cae. */
  private dropLock(): void {
    if (this.dropping) return;
    if (effectsReduced()) {
      this.lock.setVisible(false);
      return;
    }
    this.dropping = true;
    this.scene.tweens.chain({
      targets: this.lock,
      tweens: [
        { y: LOCK_AT - 12, duration: 140, ease: 'Quad.easeOut' },
        { y: LOCK_AT + 26, alpha: 0, duration: 320, ease: 'Quad.easeIn' },
      ],
      onComplete: () => {
        this.dropping = false;
        this.lock.setVisible(false);
      },
    });
  }
}
