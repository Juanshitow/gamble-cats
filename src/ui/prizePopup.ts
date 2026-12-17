/**
 * Cartel del premio de la Ficha Dorada: un panel con el ícono, el nombre y lo que dio, que salta
 * donde estaba la ficha, sube un poco y se va.
 */
import type { Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { panel, pixelText } from './pixel';

const PAD = 6;
const ICON = 16;
const STAY_MS = 1700;

export function showPrize(
  scene: Scene,
  at: { x: number; y: number },
  icon: string,
  title: string,
  detail: string,
  depth: number,
): void {
  const name = pixelText(scene, PAD + ICON + 5, PAD - 1, title, 'gold_3');
  const info = pixelText(scene, PAD + ICON + 5, PAD + 11, detail, 'cream');
  const w = Math.ceil(Math.max(name.width, info.width)) + ICON + 5 + PAD * 2 + 2;
  const h = 34;
  const x = Math.round(Math.min(SCREEN.width - w - 4, Math.max(4, at.x - w / 2)));
  const y = Math.round(Math.min(SCREEN.height - h - 40, Math.max(30, at.y - h - 12)));
  const img = scene.add
    .image(PAD + 1, Math.round((h - ICON) / 2), ATLAS.key, frameName(icon, 'default', 0))
    .setOrigin(0, 0);
  // El contenedor va en el centro del cartel: así el "pop" crece desde el medio.
  const cx = x + Math.round(w / 2);
  const cy = y + Math.round(h / 2);
  const parts = [panel(scene, 0, 0, w, h), img, name, info];
  for (const p of parts) p.setPosition(p.x - Math.round(w / 2), p.y - Math.round(h / 2));
  const box = scene.add.container(cx, cy, parts);
  box.setDepth(depth).setScale(0.4);
  scene.tweens.chain({
    targets: box,
    tweens: [
      { scale: 1, duration: 260, ease: 'Back.easeOut' },
      { y: cy - 14, delay: STAY_MS, duration: 260, ease: 'Cubic.easeIn' },
      { scale: 0, duration: 140, ease: 'Cubic.easeIn' },
    ],
    onComplete: () => box.destroy(),
  });
}
