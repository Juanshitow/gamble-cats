/**
 * Aviso corto ("toast"): un panel que entra desde abajo, se queda unos segundos y se va.
 */
import type { Scene } from 'phaser';
import type { PaletteName } from '../../art/palette';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { panel, pixelText } from './pixel';

const TOAST_W = 300;
const PADDING = 8;
const LINE_H = 12;
const MARGIN_BOTTOM = 8;

export function showToast(
  scene: Scene,
  message: string,
  color: PaletteName = 'cream',
  ms = 5000,
  depth = 3000,
): void {
  const text = pixelText(scene, PADDING, PADDING, message, color).setMaxWidth(
    TOAST_W - 2 * PADDING,
  );
  const lines = Math.max(1, Math.round(text.height / LINE_H));
  const h = lines * LINE_H + 2 * PADDING - 2;
  const x = Math.round((SCREEN.width - TOAST_W) / 2);
  const restY = SCREEN.height - h - MARGIN_BOTTOM;
  const box = scene.add
    .container(x, SCREEN.height + 4, [panel(scene, 0, 0, TOAST_W, h), text])
    .setDepth(depth);
  scene.tweens.chain({
    targets: box,
    tweens: [
      { y: restY, duration: 260, ease: 'Back.easeOut' },
      { y: SCREEN.height + 4, delay: ms, duration: 220, ease: 'Cubic.easeIn' },
    ],
    onComplete: () => box.destroy(),
  });
}
