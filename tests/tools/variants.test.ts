import { describe, expect, it } from 'vitest';
import { CAT_SPRITES } from '../../art/sprites/cats/index';
import generated from '../../public/assets/generated/anims.json';
import { STD_LEGEND, type Rows } from '../../art/sprites/dsl';
import type { SourceAnim } from '../../tools/lib/atlas';
import { paletteErrors, renderRows, type RgbaImage } from '../../tools/lib/image';
import {
  colorRanks,
  goldenAnim,
  goldenColor,
  holoAnim,
  SHINE,
  toGolden,
  toHolo,
  withVariants,
} from '../../tools/lib/variants';

/** Gatito de prueba: contorno de tinta, pelaje en dos tonos, ojo blanco. */
const CAT: Rows = [
  '..........',
  '.kkkkkkkk.',
  '.kOOOOOOk.',
  '.kOwkOook.',
  '.kOOOoook.',
  '.kOOoooOk.',
  '.kkkkkkkk.',
  '..........',
];

const img = (rows: Rows) => renderRows(rows, STD_LEGEND);

function alphaMask(image: RgbaImage): number[] {
  const out: number[] = [];
  for (let i = 3; i < image.data.length; i += 4) out.push(image.data[i] ?? 0);
  return out;
}

function pixel(image: RgbaImage, x: number, y: number): number[] {
  const i = (y * image.width + x) * 4;
  return [...image.data.slice(i, i + 4)];
}

const idle: SourceAnim = {
  name: 'idle',
  fps: 4,
  loop: true,
  frames: [{ image: img(CAT), ms: 500 }, { image: img(CAT.map((r) => r.replace('w', 'k'))) }],
};

describe('npm run art: variantes de los gatos', () => {
  it('los colores más oscuros tienen menor rango y la tinta no cuenta', () => {
    const ranks = colorRanks([img(CAT)]);
    expect(ranks.size).toBe(3); // O, o y w (la tinta no)
    const [dark, mid, light] = [...ranks.values()].sort((a, b) => a - b);
    expect(dark).toBeLessThan(mid ?? 0);
    expect(mid).toBeLessThan(light ?? 0);
  });

  it('la rampa dorada va de gold_1 (lo más oscuro) a gold_4 (lo más claro)', () => {
    expect(goldenColor(0)).toBe('gold_1');
    expect(goldenColor(0.5)).toBe('gold_3');
    expect(goldenColor(1)).toBe('gold_4');
  });

  it('dorado y holo: misma silueta, la tinta intacta y solo colores de la paleta', () => {
    const base = img(CAT);
    const ranks = colorRanks([base]);
    for (const out of [toGolden(base, ranks), toHolo(base, ranks, 0), toHolo(base, ranks, 3)]) {
      expect(alphaMask(out)).toEqual(alphaMask(base));
      expect(pixel(out, 1, 1)).toEqual(pixel(base, 1, 1));
      expect(paletteErrors(out, 'variante')).toEqual([]);
    }
  });

  it('el dorado repite el idle con sus tiempos y suma el brillo al final', () => {
    const golden = goldenAnim(idle);
    expect(golden.name).toBe('golden');
    expect(golden.frames).toHaveLength(idle.frames.length + SHINE.steps);
    expect(golden.frames[0]?.ms).toBe(500);
    expect(golden.frames[1]?.ms).toBe(250); // sin `ms` propio: el de sus fps
    expect(golden.frames.at(-1)?.ms).toBe(SHINE.ms);
  });

  it('el holo da vueltas enteras al arcoíris (múltiplo de 7 frames) y las bandas avanzan', () => {
    const holo = holoAnim(idle);
    expect(holo.name).toBe('holo');
    expect(holo.frames.length % 7).toBe(0);
    const [a, b] = holo.frames;
    expect(a?.image.data).not.toEqual(b?.image.data);
    // Dura lo mismo que el idle (750 ms), redondeando cada frame.
    const total = holo.frames.reduce((t, f) => t + (f.ms ?? 0), 0);
    expect(Math.abs(total - 750)).toBeLessThanOrEqual(holo.frames.length);
  });

  it('sin idle no se pueden generar variantes', () => {
    const source = { id: 'x', group: 'gatos', width: 1, height: 1, silhouette: false };
    expect(() => withVariants({ ...source, animations: [] })).toThrow(/idle/);
    const anims = withVariants({ ...source, animations: [idle] }).animations.map((a) => a.name);
    expect(anims).toEqual(['idle', 'golden', 'holo']);
  });

  it('el atlas generado tiene las variantes de todos los gatos (¿falta correr npm run art?)', () => {
    const keys = new Set(generated.anims.map((a) => a.key));
    for (const def of CAT_SPRITES) {
      for (const anim of ['idle', 'golden', 'holo']) {
        expect(keys.has(`${def.id}/${anim}`), `${def.id}/${anim}`).toBe(true);
      }
    }
  });
});
