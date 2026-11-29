/**
 * Piezas de interfaz. Los paneles son "9-slice": la imagen se corta en 9 partes; las 4 esquinas
 * se dibujan tal cual, los bordes se estiran en una dirección y el centro en ambas. Así un mismo
 * dibujo de 18×18 sirve para paneles de cualquier tamaño sin deformar las esquinas.
 */
import { art, defineSprite } from './dsl.ts';

/** Tamaño de las esquinas del 9-slice (ARTE_Y_SONIDO.md §2). */
export const PANEL_CORNER = 6;

// Marco dorado biselado (luz arriba-izquierda) con remaches en las esquinas y fondo night_2.
const panel = art`
  ..kkkkkkkkkkkkkk..
  .kyyyyyyyyyyyyyyk.
  kyYYYYYYYYYYYYYYUk
  kyYUUUUUUUUUUUUYUk
  kyYUly222222lyUYUk
  kyYUyY222222yYUYUk
  kyYU2222222222UYUk
  kyYU2222222222UYUk
  kyYU2222222222UYUk
  kyYU2222222222UYUk
  kyYU2222222222UYUk
  kyYU2222222222UYUk
  kyYUly222222lyUYUk
  kyYUyY222222yYUYUk
  kyYUUUUUUUUUUUUYUk
  kyYYYYYYYYYYYYYYUk
  .kUUUUUUUUUUUUUUk.
  ..kkkkkkkkkkkkkk..
`;

export const uiPanel = defineSprite({
  id: 'ui_panel',
  group: 'interfaz',
  size: [18, 18],
  animations: { default: { fps: 1, loop: false, frames: [panel] } },
});

export const UI_SPRITES = [uiPanel];
