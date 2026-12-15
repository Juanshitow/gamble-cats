/**
 * Cartelito de ayuda: un panel chico con líneas de texto que aparece al pasar el mouse sobre algo
 * (una mejora de la Tienda, una habilidad). Hay uno solo por escena: mostrar otro reemplaza al
 * anterior. No atrapa clicks.
 */
import type { Scene } from 'phaser';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import type { PaletteName } from '../../art/palette';
import { panel, pixelText } from './pixel';

export interface TooltipLine {
  text: string;
  color: PaletteName;
}

const PAD = { x: 7, y: 6 } as const;
const LINE_GAP = 2;
const MAX_TEXT_W = 150;
/** Distancia al objeto que lo muestra. */
const GAP = 4;
const MARGIN = 2;

export class Tooltip {
  private box: Phaser.GameObjects.Container | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly depth: number,
  ) {}

  /**
   * Lo muestra al costado de `anchor` (`side` = de qué lado del ancla), centrado en su alto y sin
   * salirse de la pantalla.
   */
  show(
    lines: readonly TooltipLine[],
    anchor: { x: number; y: number; w: number; h: number },
    side: 'left' | 'right',
  ): void {
    this.hide();
    const s = this.scene;
    const texts: Phaser.GameObjects.BitmapText[] = [];
    let y = PAD.y;
    let textW = 0;
    for (const line of lines) {
      const text = pixelText(s, PAD.x, y, line.text, line.color).setMaxWidth(MAX_TEXT_W);
      texts.push(text);
      textW = Math.max(textW, Math.ceil(text.width));
      y += Math.ceil(text.height) + LINE_GAP;
    }
    const w = textW + PAD.x * 2;
    const h = y - LINE_GAP + PAD.y;
    const x = side === 'left' ? anchor.x - GAP - w : anchor.x + anchor.w + GAP;
    const top = anchor.y + Math.round((anchor.h - h) / 2);
    const clampedX = Math.max(MARGIN, Math.min(SCREEN.width - MARGIN - w, x));
    const clampedY = Math.max(MARGIN, Math.min(SCREEN.height - MARGIN - h, top));
    this.box = s.add
      .container(clampedX, clampedY, [panel(s, 0, 0, w, h), ...texts])
      .setDepth(this.depth);
  }

  hide(): void {
    this.box?.destroy();
    this.box = null;
  }
}
