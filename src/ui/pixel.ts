/**
 * Piezas básicas de interfaz con el estilo aprobado (docs/ARTE_Y_SONIDO.md §8): texto con la
 * fuente pixel teñido de un color de la paleta con sombra de tinta, y paneles 9-slice dorados.
 */
import type { Scene } from 'phaser';
import { ATLAS, FONT_SMALL, PANEL_CORNER, frameName } from '../../art/assetKeys';
import { paletteInt, type PaletteName } from '../../art/palette';

/** Texto con la fuente pixel, teñido con un color de la paleta y sombra de 1 px en tinta. */
export function pixelText(
  scene: Scene,
  x: number,
  y: number,
  value: string,
  color: PaletteName,
  scale = 1,
): Phaser.GameObjects.BitmapText {
  return scene.add
    .bitmapText(Math.round(x), Math.round(y), FONT_SMALL.key, value, FONT_SMALL.size * scale)
    .setTint(paletteInt(color))
    .setDropShadow(scale, scale, paletteInt('ink'), 1);
}

/** Panel con marco dorado (9-slice): las esquinas no se deforman al estirarlo. */
export function panel(
  scene: Scene,
  x: number,
  y: number,
  w: number,
  h: number,
): Phaser.GameObjects.NineSlice {
  return scene.add
    .nineslice(
      Math.round(x),
      Math.round(y),
      ATLAS.key,
      frameName('ui_panel', 'default', 0),
      w,
      h,
      PANEL_CORNER,
      PANEL_CORNER,
      PANEL_CORNER,
      PANEL_CORNER,
    )
    .setOrigin(0, 0);
}
