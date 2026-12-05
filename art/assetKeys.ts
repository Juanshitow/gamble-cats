/**
 * Nombres y rutas de los archivos que genera `npm run art`. Los comparten el generador
 * (tools/build-sprites.ts), el juego (PreloadScene) y la galería, para que nunca se desincronicen.
 * Rutas relativas a `public/assets/generated/` (en el juego: `assets/generated/`).
 */
export const GENERATED_DIR = 'assets/generated/';

/** Atlas: todos los sprites en una sola textura. */
export const ATLAS = { key: 'sprites', image: 'atlas.png', data: 'atlas.json' } as const;

/** Animaciones en el formato de Phaser (`this.load.animation`). */
export const ANIMS = { key: 'anims', data: 'anims.json' } as const;

/** Índice para la galería: qué sprites hay, sus animaciones, fps y duración de cada frame. */
export const MANIFEST = 'manifest.json';

/** Fuente bitmap principal. `size` = alto de su celda; pasarlo tal cual a bitmapText dibuja a 1×. */
export const FONT_SMALL = {
  key: 'gc_small',
  image: 'fonts/gc_small.png',
  data: 'fonts/gc_small.xml',
  size: 12,
} as const;

export const BACKGROUNDS = {
  casino: { key: 'bg_casino', image: 'bg_casino.png' },
  casinoTop: { key: 'bg_casino_top', image: 'bg_casino_top.png' },
} as const;

/** Tamaño de las esquinas del panel 9-slice `ui_panel` (ARTE_Y_SONIDO.md §2). */
export const PANEL_CORNER = 6;

/** Nombre de un frame dentro del atlas. */
export function frameName(spriteId: string, anim: string, index: number): string {
  return `${spriteId}/${anim}/${index}`;
}

/** Clave de una animación en Phaser. */
export function animKey(spriteId: string, anim: string): string {
  return `${spriteId}/${anim}`;
}

export function silhouetteName(spriteId: string): string {
  return `${spriteId}/silhouette`;
}
