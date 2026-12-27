/**
 * Piezas básicas de interfaz con el estilo aprobado (docs/ARTE_Y_SONIDO.md §8): texto con la
 * fuente pixel teñido de un color de la paleta con sombra de tinta, y paneles 9-slice dorados.
 */
import type { Scene } from 'phaser';
import { ATLAS, FONT_SMALL, PANEL_CORNER, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';

/** Cuánto oscurece el velo que va detrás de las ventanas (elegido por el dueño: 60 %). */
export const DIM_ALPHA = 0.6;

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

/**
 * Velo liso que oscurece toda la pantalla detrás de una ventana. Es la única transparencia parcial del
 * juego: el tramado de 1 px ensuciaba lo que tapaba y cambiaba de color al escalar la pantalla.
 */
export function dimLayer(scene: Scene): Phaser.GameObjects.Rectangle {
  return scene.add
    .rectangle(0, 0, SCREEN.width, SCREEN.height, paletteInt('ink'), DIM_ALPHA)
    .setOrigin(0, 0);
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

/**
 * Texto curvo: cada letra baja `drop(dx)` px según su distancia al centro (carteles en arco). Las
 * letras no se giran, así los píxeles quedan enteros. `x`, `y` = centro del texto.
 */
export function curvedText(
  scene: Scene,
  x: number,
  y: number,
  value: string,
  color: PaletteName,
  scale: number,
  drop: (dx: number) => number,
): Phaser.GameObjects.Container {
  const measure = scene.add.bitmapText(0, 0, FONT_SMALL.key, value, FONT_SMALL.size * scale);
  const total = measure.width;
  const letters = [...value].map((ch, i) => {
    const start = i === 0 ? 0 : measure.setText(value.slice(0, i)).width + scale;
    const letter = pixelText(scene, 0, 0, ch, color, scale).setOrigin(0, 0.5);
    const left = Math.round(start - total / 2);
    return letter.setPosition(left, drop(left + letter.width / 2));
  });
  measure.destroy();
  return scene.add.container(Math.round(x), Math.round(y), letters);
}

/**
 * Texto con contorno de 1 px (por la escala) alrededor de cada letra: se lee sobre fondos claros,
 * como el oro del renacer y sus rayos. `originX`/`originY` como en `setOrigin`.
 */
export function outlinedText(
  scene: Scene,
  x: number,
  y: number,
  value: string,
  color: PaletteName,
  outline: PaletteName,
  scale = 1,
  originX = 0.5,
  originY = 0,
): Phaser.GameObjects.Container {
  const make = (dx: number, dy: number, tint: PaletteName): Phaser.GameObjects.BitmapText =>
    scene.add
      .bitmapText(dx * scale, dy * scale, FONT_SMALL.key, value, FONT_SMALL.size * scale)
      .setTint(paletteInt(tint))
      .setOrigin(originX, originY);
  const parts: Phaser.GameObjects.BitmapText[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) if (dx !== 0 || dy !== 0) parts.push(make(dx, dy, outline));
  parts.push(make(0, 0, color));
  return scene.add.container(Math.round(x), Math.round(y), parts);
}
