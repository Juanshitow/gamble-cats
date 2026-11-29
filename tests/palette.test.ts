import { describe, expect, it } from 'vitest';
import { PALETTE, PALETTE_NAMES, paletteInt } from '../art/palette';

// La paleta es la base de todo el arte: si un color se corrompe, todos los sprites cambian.
describe('paleta oficial', () => {
  it('tiene los 30 colores de docs/ARTE_Y_SONIDO.md', () => {
    expect(PALETTE_NAMES).toHaveLength(30);
  });

  it('todos los colores son hex de 6 dígitos en minúscula', () => {
    for (const name of PALETTE_NAMES) {
      expect(PALETTE[name], name).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('los contornos usan ink, nunca negro puro', () => {
    expect(PALETTE.ink).not.toBe('#000000');
    expect(Object.values(PALETTE)).not.toContain('#000000');
  });

  it('paletteInt convierte a número 0xRRGGBB', () => {
    expect(paletteInt('white')).toBe(0xffffff);
    expect(paletteInt('ink')).toBe(0x140f1f);
  });
});
