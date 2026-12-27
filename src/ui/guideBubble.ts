/**
 * El cuadro de diálogo del Crupier y del Barón (docs/GDD.md §12b): marco con gemas, la placa con su nombre, SALTAR y la
 * flechita. El texto se escribe solo; la escena dice cuándo avanza.
 */
import type { Scene } from 'phaser';
import { ATLAS, FONT_SMALL, animKey, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import {
  GUIDE_BOX_AT,
  GUIDE_TEXT,
  guideTextWidth,
  type GuideBoxPlace,
} from '../../art/backgrounds/guideLayout';
import { GUIDE_BOX, GUIDE_PLATE } from '../../art/sprites/guideUi';
import { paletteInt } from '../../art/palette';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { t } from '../i18n';
import { pixelText } from './pixel';
import { Typewriter, wrapText } from './typewriter';

export type GuideSide = 'left' | 'right';

/** SALTAR va montado en el borde de arriba, como la placa. */
const SKIP = { y: -7, pad: 4 } as const;
const PLATE_Y = -6;

export class GuideBubble {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.BitmapText;
  private readonly next: Phaser.GameObjects.Sprite;
  private readonly ruler: Phaser.GameObjects.BitmapText;
  private frame: Phaser.GameObjects.Container | null = null;
  private place: GuideBoxPlace | null = null;
  private side: GuideSide = 'left';
  private name = '';
  private typing = new Typewriter('');
  /** Al terminar de escribir, la flechita (solo si el paso avanza con un click). */
  private waitsClick = false;

  constructor(
    private readonly scene: Scene,
    depth: number,
    private readonly onSkip: () => void,
  ) {
    this.ruler = scene.add.bitmapText(0, 0, FONT_SMALL.key, '', FONT_SMALL.size).setVisible(false);
    this.body = pixelText(scene, 0, 0, '', 'cream');
    this.next = scene.add.sprite(0, 0, ATLAS.key).setVisible(false);
    this.next.play(animKey('ui_guide_next', 'default'));
    this.root = scene.add.container(0, 0, [this.body, this.next]).setDepth(depth);
  }

  get done(): boolean {
    return this.typing.done;
  }

  get mouth(): Typewriter['mouth'] {
    return this.typing.mouth;
  }

  /** Dónde está el cuadro ahora, en pantalla. */
  rect(): { x: number; y: number; w: number; h: number } {
    const { x, y, w, h } = GUIDE_BOX_AT[this.place ?? 'bottom'];
    return { x: this.side === 'right' ? SCREEN.width - x - w : x, y, w, h };
  }

  /** `name` empieza a decir `text`. Devuelve si el cuadro cambió de lugar o de dueño. */
  say(
    name: string,
    text: string,
    place: GuideBoxPlace,
    side: GuideSide,
    waitsClick: boolean,
  ): boolean {
    const moved = place !== this.place || side !== this.side || name !== this.name;
    if (moved) {
      this.name = name;
      this.place = place;
      this.side = side;
      this.buildFrame();
    }
    const width = guideTextWidth(place);
    const measure = (line: string): number => this.ruler.setText(line).width;
    this.typing = new Typewriter(wrapText(text, width, measure));
    this.waitsClick = waitsClick;
    this.next.setVisible(false);
    this.body.setText('');
    return moved;
  }

  /** Avanza el texto; devuelve cuántos "miaus" suenan. */
  update(ms: number): number {
    if (this.typing.done) return 0;
    const blips = this.typing.advance(ms);
    this.body.setText(this.typing.visible);
    if (this.typing.done) this.finish();
    return blips;
  }

  /** Muestra el texto entero de una vez. */
  finish(): void {
    this.typing.finish();
    this.body.setText(this.typing.text);
    this.next.setVisible(this.waitsClick);
  }

  registerPoints(): void {
    const { x, y, w, h } = this.rect();
    registerSnapPoint('guide', x + w / 2, y + h - 8);
    const skip = this.skipCenter();
    registerSnapPoint('guide_skip', skip.x, skip.y);
  }

  removePoints(): void {
    removeSnapPoints('guide');
  }

  private skip: Phaser.GameObjects.Container | null = null;

  private skipCenter(): { x: number; y: number } {
    return { x: (this.skip?.x ?? 0) + (this.skip?.width ?? 0) / 2, y: (this.skip?.y ?? 0) + 7 };
  }

  private buildFrame(): void {
    const s = this.scene;
    const { x, y, w, h } = this.rect();
    const { behindCat } = GUIDE_BOX_AT[this.place ?? 'bottom'];
    const left = x + GUIDE_TEXT.pad + (this.side === 'left' ? behindCat : 0);
    const right = left + guideTextWidth(this.place ?? 'bottom') + GUIDE_TEXT.next;

    this.frame?.destroy();
    const { corner: c } = GUIDE_BOX;
    const box = s.add
      .nineslice(x, y, ATLAS.key, frameName('ui_guide_box', 'default', 0), w, h, c, c, c, c)
      .setOrigin(0, 0);
    const name = pixelText(s, left + GUIDE_PLATE.corner, y + PLATE_Y + 3, this.name, 'gold_4');
    const { corner: end, h: plateH } = GUIDE_PLATE;
    const plateW = Math.ceil(name.width) + end * 2;
    const plateFrame = frameName('ui_guide_plate', 'default', 0);
    const plate = s.add
      .nineslice(left, y + PLATE_Y, ATLAS.key, plateFrame, plateW, plateH, end, end, 0, 0)
      .setOrigin(0, 0);

    const label = pixelText(s, SKIP.pad, 1, t('guide.skip'), 'grey_2');
    const skipW = Math.ceil(label.width) + SKIP.pad * 2;
    const ground = s.add
      .rectangle(0, 0, skipW, 14, paletteInt('night_1'))
      .setOrigin(0, 0)
      .setStrokeStyle(1, paletteInt('night_3'));
    const skip = s.add.container(right - skipW, y + SKIP.y, [ground, label]);
    skip.setSize(skipW, 14);
    this.skip = skip;

    this.frame = s.add.container(0, 0, [box, plate, name, skip]);
    this.root.addAt(this.frame, 0);
    ground.setInteractive({ useHandCursor: true });
    ground.on('pointerover', () => label.setTint(paletteInt('gold_3')));
    ground.on('pointerout', () => label.setTint(paletteInt('grey_2')));
    ground.on('pointerdown', () => this.onSkip());

    this.body.setPosition(left, y + GUIDE_TEXT.y);
    this.next.setPosition(right - 5, y + h - 15);
  }
}
