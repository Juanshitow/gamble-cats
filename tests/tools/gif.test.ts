import { describe, expect, it } from 'vitest';
import { buildPalette, encodeGif } from '../../tools/lib/gif';
import { createImage, type RgbaImage } from '../../tools/lib/image';
import { createRng } from '../../src/core/rng';

function decompress(data: number[]): number[] {
  const [clear, end] = [256, 257];
  const out: number[] = [];
  let table: number[][] = [];
  let [width, at] = [9, 0];
  let last: number[] | null = null;
  const read = (): number => {
    let code = 0;
    for (let i = 0; i < width; i++, at++) code |= (((data[at >> 3] ?? 0) >> (at & 7)) & 1) << i;
    return code;
  };
  for (;;) {
    const code = read();
    if (code === end) return out;
    if (code === clear) {
      table = Array.from({ length: 258 }, (_, n) => (n < 256 ? [n] : []));
      [width, last] = [9, null];
      continue;
    }
    const known: number[] | undefined = table[code];
    const word: number[] = known ?? [...(last ?? []), (last ?? [])[0] ?? -1];
    if (!known && code !== table.length) throw new Error(`Código imposible: ${code}`);
    out.push(...word);
    if (last && table.length < 4096) table.push([...last, word[0] ?? -1]);
    if (table.length === 1 << width && width < 12) width++;
    last = word;
  }
}

/** Lee un GIF como lo haría un navegador: cómo queda la pantalla después de cada cuadro, y cuánto dura. */
function play(gif: Uint8Array): { screens: number[][]; ms: number[] } {
  const u16 = (i: number): number => (gif[i] ?? 0) | ((gif[i + 1] ?? 0) << 8);
  const [width, height] = [u16(6), u16(8)];
  const color = (n: number): number =>
    ((gif[13 + n * 3] ?? 0) << 16) | ((gif[14 + n * 3] ?? 0) << 8) | (gif[15 + n * 3] ?? 0);
  const screen = new Array<number>(width * height).fill(-1);
  const [screens, ms]: [number[][], number[]] = [[], []];
  let at = 13 + 768;
  while (gif[at] !== 59) {
    if (gif[at] === 33) {
      if (gif[at + 1] === 249) ms.push(u16(at + 4) * 10);
      at += 2;
      while (gif[at]) at += (gif[at] ?? 0) + 1;
      at++;
      continue;
    }
    const [x, y, w, h] = [u16(at + 1), u16(at + 3), u16(at + 5), u16(at + 7)];
    at += 11;
    const data: number[] = [];
    while (gif[at]) {
      const size = gif[at] ?? 0;
      data.push(...gif.subarray(at + 1, at + 1 + size));
      at += size + 1;
    }
    at++;
    decompress(data).forEach((n, i) => {
      if (n !== 255) screen[(y + Math.floor(i / w)) * width + x + (i % w)] = color(n);
    });
    expect(w * h).toBeGreaterThan(0);
    screens.push([...screen]);
  }
  return { screens, ms };
}

function picture(width: number, height: number, at: (x: number, y: number) => number): RgbaImage {
  const img = createImage(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const rgb = at(x, y);
      img.data.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], (y * width + x) * 4);
    }
  return img;
}
const colorsOf = (img: RgbaImage): number[] =>
  Array.from(
    { length: img.width * img.height },
    (_, p) =>
      ((img.data[p * 4] ?? 0) << 16) |
      ((img.data[p * 4 + 1] ?? 0) << 8) |
      (img.data[p * 4 + 2] ?? 0),
  );

describe('GIF', () => {
  it('con pocos colores, cada cuadro queda idéntico al original', () => {
    // Ruido de 200 colores: llena la tabla de la compresión varias veces.
    const rng = createRng(7);
    const noise = (): RgbaImage => picture(120, 90, () => Math.floor(rng.next() * 200) * 0x010203);
    const images = [noise(), noise(), noise()];
    const { screens } = play(encodeGif(images.map((image) => ({ image, ms: 60 }))));
    expect(screens).toHaveLength(3);
    images.forEach((img, i) => expect(screens[i]).toEqual(colorsOf(img)));
  });

  it('si nada cambia, el cuadro anterior dura más; y los tiempos suman lo pedido', () => {
    const a = picture(8, 8, () => 0x102030);
    const b = picture(8, 8, (x) => (x === 3 ? 0xffffff : 0x102030));
    const { screens, ms } = play(encodeGif([a, a, b, b, b].map((image) => ({ image, ms: 25 }))));
    expect(screens).toHaveLength(2);
    expect(ms.reduce((sum, t) => sum + t, 0)).toBe(130);
    expect(screens[1]).toEqual(colorsOf(b));
  });

  it('con demasiados colores, los reduce a 255 parecidos', () => {
    const img = picture(64, 64, (x, y) => (x * 4 * 65536) | (y * 4 * 256) | 90);
    const [screen] = play(encodeGif([{ image: img, ms: 100 }])).screens;
    const worst = colorsOf(img).map((rgb, p) => {
      const got = screen?.[p] ?? 0;
      return Math.max(
        Math.abs((rgb >> 16) - (got >> 16)),
        Math.abs(((rgb >> 8) & 255) - ((got >> 8) & 255)),
      );
    });
    expect(Math.max(...worst)).toBeLessThan(24);
    expect(new Set(screen).size).toBeLessThanOrEqual(255);
  });

  it('la paleta no repite trabajo si los colores entran', () => {
    expect(
      buildPalette(
        new Map([
          [1, 5],
          [2, 1],
        ]),
      ),
    ).toEqual([1, 2]);
  });
});
