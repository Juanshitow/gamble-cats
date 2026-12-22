/**
 * Paleta oficial de Gamble Cats (ver docs/ARTE_Y_SONIDO.md §3).
 * Ningún sprite usa colores fuera de esta paleta. Si se amplía, documentarlo también en ese archivo.
 */
export const PALETTE = {
  ink: '#140f1f',
  night_1: '#1d1530',
  night_2: '#2e2147',
  night_3: '#4a3a6b',
  felt_1: '#0f3d2e',
  felt_2: '#17694a',
  felt_3: '#2fa36b',
  velvet_1: '#4a0e1f',
  velvet_2: '#8c1c32',
  velvet_3: '#d33a4b',
  gold_1: '#6b4a12',
  gold_2: '#b8860b',
  gold_3: '#f2c14e',
  gold_4: '#fff2a8',
  cream: '#f7ead7',
  white: '#ffffff',
  grey_1: '#5a5870',
  grey_2: '#9a98b0',
  fur_orange_1: '#c47a4a',
  fur_orange_2: '#e8b07a',
  fur_cream: '#f3e1c7',
  fur_black: '#3a3340',
  pink: '#ff9bc0',
  rare_common: '#c8c8d4',
  rare_uncommon: '#7dff6a',
  rare_special: '#3ee6ff',
  rare_epic: '#9b5cff',
  rare_legendary: '#f2c14e',
  rare_mythic: '#ff4fa3',
  neon_orange: '#ff9a3c',
  // Pastel (melena del Gaticornio; el rosa y el amarillo pastel ya están: pink y gold_4).
  pastel_blue: '#9fd8ff',
  pastel_lilac: '#c4a6ff',
  pastel_mint: '#a6f0c4',
  // Prueba de estilo "art déco felino con neón": sombras que cambian de tono (hacia el violeta) y
  // tonos intermedios para que la luz de neón tiña lo que toca.
  velvet_0: '#2b0a22',
  gold_0: '#43261f',
  felt_0: '#0a2630',
  felt_lit: '#22835a',
  plum_1: '#3b1a4a',
  plum_2: '#652a68',
  plum_3: '#a3448a',
  teal_1: '#173a58',
  teal_2: '#22788f',
  fur_cream_1: '#e3bfa8',
  fur_cream_0: '#b58799',
  fur_orange_0: '#8a4545',
  fur_black_1: '#64577a',
  line_warm: '#4b2238',
} as const;

export type PaletteName = keyof typeof PALETTE;

/** Lista de nombres en el orden del documento de arte. */
export const PALETTE_NAMES = Object.keys(PALETTE) as PaletteName[];

/** Color como número 0xRRGGBB (el formato que usa Phaser para rellenos y tintes). */
export function paletteInt(name: PaletteName): number {
  return Number.parseInt(PALETTE[name].slice(1), 16);
}
