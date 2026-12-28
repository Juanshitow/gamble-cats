/**
 * Ventana en el centro de la pantalla, sobre un velo que atrapa los clicks: textos centrados y una
 * fila de botones abajo. La usan la confirmación del renacer y las de guardar, cargar y borrar.
 */
import { Scenes, type Scene } from 'phaser';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import type { PaletteName } from '../../art/palette';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { textButton } from './button';
import { dimLayer, panel, pixelText } from './pixel';

const PAD = 12;
const BUTTON = { w: 108, h: 22, gap: 12, bottom: 10 } as const;

/** Las ventanas en pantalla (el tutorial espera a que las cierres). */
const openDialogs = new Set<Dialog>();

export function isDialogOpen(): boolean {
  return openDialogs.size > 0;
}

export interface DialogOptions {
  /** Los puntos de `npm run snap` de sus botones empiezan con `<id>_`. */
  id: string;
  w: number;
  h: number;
  depth: number;
  /** Con la tecla Esc (si no se pasa, Esc no hace nada). */
  onEsc?: () => void;
}

export interface DialogButton {
  id: string;
  label: string;
  color: PaletteName;
  onPress: () => void;
}

export class Dialog {
  /** El panel: lo que se agregue va relativo a su esquina de arriba a la izquierda. */
  readonly box: Phaser.GameObjects.Container;
  /** Esquina del panel, en pantalla. */
  readonly x: number;
  readonly y: number;
  private readonly root: Phaser.GameObjects.Container;

  constructor(
    private readonly scene: Scene,
    private readonly opts: DialogOptions,
  ) {
    const { w, h, depth, onEsc } = opts;
    openDialogs.add(this);
    scene.events.once(Scenes.Events.SHUTDOWN, () => openDialogs.delete(this));
    this.x = Math.round((SCREEN.width - w) / 2);
    this.y = Math.round((SCREEN.height - h) / 2);
    this.box = scene.add.container(this.x, this.y, [panel(scene, 0, 0, w, h)]);
    this.root = scene.add
      .container(0, 0, [dimLayer(scene).setInteractive(), this.box])
      .setDepth(depth);
    // Entra con un saltito (como las tarjetas).
    this.box.setScale(0.9);
    scene.tweens.add({ targets: this.box, scale: 1, duration: 160, ease: 'Back.easeOut' });
    if (onEsc) scene.input.keyboard?.on('keydown-ESC', onEsc);
  }

  /** El pedazo de pantalla que ocupa el panel ahora mismo. */
  get area(): { x: number; y: number; w: number; h: number } {
    const { w, h } = this.opts;
    const { x, y, scale } = this.box;
    return { x, y, w: Math.ceil(w * scale), h: Math.ceil(h * scale) };
  }

  /** Texto centrado; si no entra en el ancho, sigue en otra línea. */
  line(y: number, text: string, color: PaletteName, scale = 1): Phaser.GameObjects.BitmapText {
    const { w } = this.opts;
    const txt = pixelText(this.scene, w / 2, y, text, color, scale)
      .setOrigin(0.5, 0)
      .setMaxWidth(w - 2 * PAD)
      .setCenterAlign();
    this.box.add(txt);
    return txt;
  }

  /** La fila de botones de abajo, centrada. */
  buttons(list: readonly DialogButton[]): void {
    const { id, w, h } = this.opts;
    const y = h - BUTTON.bottom - BUTTON.h;
    const step = BUTTON.w + BUTTON.gap;
    const left = Math.round((w - (list.length * step - BUTTON.gap)) / 2);
    list.forEach((b, i) => {
      const x = left + i * step;
      const size = { w: BUTTON.w, h: BUTTON.h };
      this.box.add(textButton(this.scene, { x, y, ...size }, b.label, b.color, b.onPress));
      registerSnapPoint(`${id}_${b.id}`, this.x + x + BUTTON.w / 2, this.y + y + BUTTON.h / 2);
    });
  }

  destroy(): void {
    openDialogs.delete(this);
    const { id, onEsc } = this.opts;
    if (onEsc) this.scene.input.keyboard?.off('keydown-ESC', onEsc);
    removeSnapPoints(`${id}_`);
    this.scene.tweens.killTweensOf(this.box);
    this.root.destroy();
  }
}
