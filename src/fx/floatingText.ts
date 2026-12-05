/**
 * Textos flotantes ("+1"): aparecen con un "pop", suben desviándose un poco y se desvanecen.
 *
 * Usan un *pool*: en vez de crear y destruir un texto en cada click (lo que a la larga da tirones),
 * se reutilizan siempre los mismos 40 (regla de rendimiento #9). Si los 40 están en uso, el texto
 * nuevo no sale.
 */
import type { Scene } from 'phaser';
import { FONT_SMALL } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import type { Rng } from '../core/rng';
import type { FloatStyle } from './math';

export const MAX_FLOATING = 40;
// Suben rápido al principio (Cubic.easeOut): con clicks seguidos, cada "+1" ya dejó libre su lugar
// cuando nace el siguiente, y no se amontonan sobre la cara de Mamá.
const RISE_PX = 46;
const JITTER_PX = 10;
const DRIFT_PX = 12;
const POP_SCALE = 1.3;
const LIFE_MS = 700;
const FADE_MS = 220;
const POP_MS = 110;

export class FloatingTexts {
  private pool: Phaser.GameObjects.BitmapText[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly rng: Rng,
    private readonly depth: number,
  ) {}

  show(value: string, x: number, y: number, style: FloatStyle): void {
    const text = this.take();
    if (!text) return;
    const sx = Math.round(x + this.rng.int(-JITTER_PX, JITTER_PX));
    const sy = Math.round(y);
    text
      .setText(value)
      .setTint(paletteInt(style.color))
      .setPosition(sx, sy)
      .setAlpha(1)
      .setScale(style.scale * POP_SCALE)
      .setVisible(true)
      .setActive(true);

    const tweens = this.scene.tweens;
    tweens.killTweensOf(text);
    // "Pop": nace más grande y se asienta con un rebote.
    tweens.add({ targets: text, scale: style.scale, duration: POP_MS, ease: 'Back.easeOut' });
    tweens.add({
      targets: text,
      x: sx + this.rng.int(-DRIFT_PX, DRIFT_PX),
      y: sy - RISE_PX,
      duration: LIFE_MS,
      ease: 'Cubic.easeOut',
    });
    tweens.add({
      targets: text,
      alpha: 0,
      delay: LIFE_MS - FADE_MS,
      duration: FADE_MS,
      onComplete: () => text.setVisible(false).setActive(false),
    });
  }

  /** Un texto libre del pool (o uno nuevo, si todavía no hay 40). */
  private take(): Phaser.GameObjects.BitmapText | null {
    const free = this.pool.find((t) => !t.active);
    if (free) return free;
    if (this.pool.length >= MAX_FLOATING) return null;
    const text = this.scene.add
      .bitmapText(0, 0, FONT_SMALL.key, '', FONT_SMALL.size)
      .setOrigin(0.5, 1)
      .setDepth(this.depth)
      .setDropShadow(1, 1, paletteInt('ink'), 1);
    this.pool.push(text);
    return text;
  }
}
