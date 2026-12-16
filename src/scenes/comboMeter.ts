/**
 * Medidor de combo (GDD §2.1, Hito 5): una barrita debajo de la barra de Mamá que se llena con los
 * clicks rápidos seguidos, con una llamita en la punta que crece con el combo y el multiplicador a
 * la derecha. Aparece con el primer nivel de Racha Gatuna (antes el combo no multiplica nada).
 * Cada 10 de combo suena un "blip"; al perderlo, la barrita se vacía y la llama se apaga en humo.
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey } from '../../art/assetKeys';
import { COMBO_METER } from '../../art/backgrounds/casinoLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import type { GameEvents } from '../core/events';
import { effectsReduced } from '../fx/effects';
import type { Particles } from '../fx/particles';
import { t } from '../i18n';
import type { Session } from '../session';
import { pixelText } from '../ui/pixel';

/** Cada cuántos clicks de combo suena el "blip" (y cuánto sube su tono cada vez). */
const COMBO_STEP_SOUND = 10;
const COMBO_SOUND_PITCH = 0.08;
const FILL_MS = 90;
const DRAIN_MS = 220;
/** Tamaño de la llama: con combo 1 y con el combo al máximo. */
const FLAME_SCALE = { min: 0.8, max: 1.5 } as const;
/** El texto de la fuente tiene las mayúsculas de la fila 3 a la 9: así queda centrado. */
const TEXT_DY = -5;

export class ComboMeter {
  private readonly container: Phaser.GameObjects.Container;
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly shine: Phaser.GameObjects.Rectangle;
  private readonly flame: Phaser.GameObjects.Sprite;
  private readonly mult: Phaser.GameObjects.BitmapText;
  /** Fracción llena que se está mostrando (0–1). */
  private shown = 0;
  private fillTween: Phaser.Tweens.Tween | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly particles: Particles,
    depth: number,
  ) {
    const { x, y, w, h } = COMBO_METER;
    const s = scene;
    const frame = s.add.rectangle(-1, -1, w + 2, h + 2, paletteInt('ink')).setOrigin(0, 0);
    const back = s.add.rectangle(0, 0, w, h, paletteInt('night_2')).setOrigin(0, 0);
    this.fill = s.add.rectangle(0, 0, 0, h, paletteInt('neon_orange')).setOrigin(0, 0);
    this.shine = s.add.rectangle(0, 0, 0, 1, paletteInt('gold_3')).setOrigin(0, 0);
    this.flame = s.add
      .sprite(0, h, ATLAS.key)
      .setOrigin(0.5, 1)
      .play(animKey('fx_flame', 'default'))
      .setVisible(false);
    const label = pixelText(s, -5, TEXT_DY, t('combo.label'), 'grey_2').setOrigin(1, 0);
    this.mult = pixelText(s, w + 5, TEXT_DY, '', 'grey_2');
    this.container = s.add
      .container(x, y, [frame, back, this.fill, this.shine, this.flame, label, this.mult])
      .setDepth(depth);
    this.sync(false);
  }

  /** Vuelve a leer el combo del core (al crear la escena o al comprar Racha Gatuna). */
  sync(animate: boolean): void {
    const { count, mult, max } = this.session.core.combo();
    const wasVisible = this.container.visible;
    this.container.setVisible(max > 0);
    if (max > 0 && !wasVisible && animate) this.popIn();
    this.paint(count, mult, max, false);
  }

  onChanged(e: GameEvents['combo:changed']): void {
    if (e.max > 0 && !this.container.visible) this.sync(true);
    if (e.max <= 0) {
      this.container.setVisible(false);
      return;
    }
    if (e.lost) {
      this.drain();
      this.paint(0, 1, e.max, true);
      return;
    }
    if (e.count > 0 && e.count <= e.max && e.count % COMBO_STEP_SOUND === 0) {
      const step = e.count / COMBO_STEP_SOUND;
      sfx().play('combo_up', { pitch: 1 + (step - 1) * COMBO_SOUND_PITCH, vary: false });
      this.flameBurst();
    }
    this.paint(e.count, e.mult, e.max, true);
  }

  private paint(count: number, mult: number, max: number, animate: boolean): void {
    const target = max > 0 ? Math.min(1, count / max) : 0;
    const atMax = max > 0 && count >= max;
    this.fill.setFillStyle(paletteInt(atMax ? 'gold_3' : 'neon_orange'));
    this.shine.setFillStyle(paletteInt(atMax ? 'gold_4' : 'gold_3'));
    this.mult
      .setText(count > 0 ? t('catdex.mult', { mult: this.session.number(round2(mult)) }) : '')
      .setTint(paletteInt(atMax ? 'neon_orange' : 'gold_3'));
    if (count > 0) this.tweenFill(target, animate ? FILL_MS : 0);
    this.flame
      .setVisible(count > 0)
      .setScale(FLAME_SCALE.min + (FLAME_SCALE.max - FLAME_SCALE.min) * target);
  }

  private tweenFill(to: number, ms: number): void {
    this.fillTween?.stop();
    if (ms === 0) {
      this.shown = to;
      this.applyFill();
      return;
    }
    this.fillTween = this.scene.tweens.addCounter({
      from: this.shown,
      to,
      duration: ms,
      ease: 'Quad.easeOut',
      onUpdate: (tw) => {
        this.shown = tw.getValue() ?? to;
        this.applyFill();
      },
    });
  }

  private applyFill(): void {
    const w = Math.round(COMBO_METER.w * this.shown);
    this.fill.setSize(w, COMBO_METER.h);
    this.shine.setSize(w, 1);
    this.flame.setX(Math.max(2, w));
  }

  /** Se perdió el combo: la barrita se vacía y la llama se apaga en humo. */
  private drain(): void {
    if (this.flame.visible) {
      const p = this.flame.getWorldTransformMatrix();
      this.particles.burst('puff', p.tx, p.ty - 5, 2);
    }
    this.tweenFill(0, DRAIN_MS);
  }

  /** Cada 10 de combo la llama da un salto y suelta chispas. */
  private flameBurst(): void {
    const p = this.flame.getWorldTransformMatrix();
    this.particles.burst('sparkle', p.tx, p.ty - 6, 3, {
      tint: [paletteInt('neon_orange'), paletteInt('gold_4')],
    });
    if (effectsReduced()) return;
    this.scene.tweens.add({
      targets: this.mult,
      scale: 1.4,
      duration: 80,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => this.mult.setScale(1),
    });
  }

  private popIn(): void {
    this.container.setScale(0.2);
    this.scene.tweens.add({
      targets: this.container,
      scale: 1,
      duration: 260,
      ease: 'Back.easeOut',
    });
  }
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
