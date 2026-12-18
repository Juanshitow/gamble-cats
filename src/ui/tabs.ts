/**
 * Pestañas: una fila de títulos; la activa en dorado y subrayada, las otras en gris (se iluminan al
 * pasar el mouse). Al elegir una se llama `onSelect` con su índice.
 */
import type { Scene } from 'phaser';
import { paletteInt } from '../../art/palette';
import { makeButton } from './button';
import { pixelText } from './pixel';

const GAP = 12;
const UNDERLINE_Y = 10;

export interface TabsOptions {
  x: number;
  y: number;
  labels: readonly string[];
  active: number;
  onSelect: (index: number) => void;
}

export class Tabs {
  readonly container: Phaser.GameObjects.Container;
  /** Centro de cada pestaña, relativo al contenedor (para los puntos de `npm run snap`). */
  readonly centers: { x: number; y: number }[] = [];
  private readonly texts: Phaser.GameObjects.BitmapText[] = [];
  private readonly underline: Phaser.GameObjects.Rectangle;
  private active: number;

  constructor(scene: Scene, opts: TabsOptions) {
    this.active = opts.active;
    this.container = scene.add.container(opts.x, opts.y);
    let x = 0;
    opts.labels.forEach((label, i) => {
      const text = pixelText(scene, x, 0, label, 'grey_1');
      this.texts.push(text);
      this.centers.push({ x: x + Math.round(text.width / 2), y: 4 });
      text.on('pointerover', () => {
        if (i !== this.active) text.setTint(paletteInt('cream'));
      });
      text.on('pointerout', () => this.paint());
      makeButton(text, () => {
        if (i === this.active) return;
        this.active = i;
        this.paint();
        opts.onSelect(i);
      });
      x += Math.ceil(text.width) + GAP;
    });
    this.underline = scene.add
      .rectangle(0, UNDERLINE_Y, 1, 1, paletteInt('gold_3'))
      .setOrigin(0, 0);
    this.container.add([...this.texts, this.underline]);
    this.paint();
  }

  /** Cambia la pestaña activa desde afuera (sin avisar a `onSelect`). */
  select(index: number): void {
    this.active = index;
    this.paint();
  }

  private paint(): void {
    this.texts.forEach((text, i) =>
      text.setTint(paletteInt(i === this.active ? 'gold_3' : 'grey_1')),
    );
    const current = this.texts[this.active];
    if (current) this.underline.setPosition(current.x, UNDERLINE_Y).setSize(current.width, 1);
  }
}
