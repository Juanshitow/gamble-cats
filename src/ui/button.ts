/**
 * Comportamiento de botón (GDD §9.3): al pasar el mouse sube 1 px, al apretar baja y hace "click".
 * Sirve para cualquier objeto con posición (texto, sprite, contenedor).
 */
import { Geom, type Scene } from 'phaser';
import type { PaletteName } from '../../art/palette';
import { sfx } from '../audio';
import { panel, pixelText } from './pixel';

type Pressable = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform & {
    setInteractive(config?: Phaser.Types.Input.InputConfiguration): unknown;
  };

export function makeButton(obj: Pressable, onPress: () => void): void {
  const restY = obj.y;
  obj.setInteractive({ useHandCursor: true });
  obj.on('pointerover', () => obj.setY(restY - 1));
  obj.on('pointerout', () => obj.setY(restY));
  obj.on('pointerdown', () => {
    obj.setY(restY + 1);
    sfx().play('click_pop', { pitch: 1.6, volume: 0.5, vary: false });
    onPress();
  });
  obj.on('pointerup', () => obj.setY(restY - 1));
}

/** De arriba de la línea de texto al medio de las mayúsculas (lo de arriba es para los acentos). */
const TEXT_MIDDLE = 6;

/** Botón con marco dorado: `content` va encima, en coordenadas del botón. */
export function panelButton(
  scene: Scene,
  { x, y, w, h }: { x: number; y: number; w: number; h: number },
  content: readonly Phaser.GameObjects.GameObject[],
  onPress: () => void,
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y, [panel(scene, 0, 0, w, h), ...content]);
  c.setSize(w, h);
  c.setInteractive({
    hitArea: new Geom.Rectangle(w / 2, h / 2, w, h),
    hitAreaCallback: Geom.Rectangle.Contains,
    useHandCursor: true,
  });
  makeButton(c, onPress);
  return c;
}

/** Botón con marco dorado y un texto en el centro. */
export function textButton(
  scene: Scene,
  rect: { x: number; y: number; w: number; h: number },
  label: string,
  color: PaletteName,
  onPress: () => void,
): Phaser.GameObjects.Container {
  const { w, h } = rect;
  const y = Math.round(h / 2) - TEXT_MIDDLE;
  const text = pixelText(scene, w / 2, y, label, color).setOrigin(0.5, 0);
  return panelButton(scene, rect, [text], onPress);
}
