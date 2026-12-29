/**
 * Arma un GIF animado. Un GIF tiene a lo sumo 256 colores y se comprime buscando repeticiones, así que pesa menos cuanto menos
 * cambia de un cuadro al otro: de cada uno se guarda solo el rectángulo que cambió, con lo que sigue igual en transparente.
 * El formato es GIF89a. Lógica pura (sin disco), para poder testearla.
 */
import type { RgbaImage } from './image.ts';

export interface GifFrame {
  image: RgbaImage;
  ms: number;
}

/** El último lugar de la paleta es "queda como estaba". */
const KEEP = 255;
/** Con la paleta reducida, un cambio más chico que esto no se ve y solo pesa (distancia al cuadrado entre dos colores). */
const SAME = 160;

const rgbAt = (data: Uint8Array, i: number): number =>
  ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
const channel = (rgb: number, c: number): number => (rgb >> (16 - c * 8)) & 255;
function distance(a: number, b: number): number {
  let sum = 0;
  for (let c = 0; c < 3; c++) sum += (channel(a, c) - channel(b, c)) ** 2;
  return sum;
}

/** Los colores que mejor representan a todos: se parte el grupo más disperso por la mitad hasta tener 255 (corte mediano). */
export function buildPalette(counts: ReadonlyMap<number, number>, size = KEEP): number[] {
  if (counts.size <= size) return [...counts.keys()];
  // Un fondo enorme no puede quedarse con todos los colores: la cantidad de píxeles pesa menos cuanto más hay.
  const colors = [...counts].map(([rgb, n]) => ({ rgb, weight: Math.sqrt(n) }));
  interface Box {
    colors: typeof colors;
    axis: number;
    score: number;
  }
  const box = (list: typeof colors): Box => {
    let [axis, spread, total] = [0, -1, 0];
    for (const { weight } of list) total += weight;
    for (let c = 0; c < 3; c++) {
      let mean = 0;
      for (const { rgb, weight } of list) mean += (channel(rgb, c) * weight) / total;
      let variance = 0;
      for (const { rgb, weight } of list) variance += (channel(rgb, c) - mean) ** 2 * weight;
      if (variance > spread) [axis, spread] = [c, variance];
    }
    return { colors: list, axis, score: list.length > 1 ? spread : -1 };
  };
  const boxes = [box(colors)];
  while (boxes.length < size) {
    let widest = 0;
    boxes.forEach((b, i) => {
      if (b.score > (boxes[widest]?.score ?? 0)) widest = i;
    });
    const picked = boxes[widest] as Box;
    if (picked.score <= 0) break;
    const sorted = picked.colors.sort(
      (a, b) => channel(a.rgb, picked.axis) - channel(b.rgb, picked.axis),
    );
    const half = sorted.reduce((sum, { weight }) => sum + weight, 0) / 2;
    let [cut, seen] = [0, 0];
    while (cut < sorted.length - 1 && seen < half) seen += sorted[cut++]?.weight ?? 0;
    boxes.splice(widest, 1, box(sorted.slice(0, cut)), box(sorted.slice(cut)));
  }
  return boxes.map(({ colors: list }) => {
    const total = list.reduce((sum, { weight }) => sum + weight, 0);
    return [0, 1, 2].reduce((rgb, c) => {
      const mean = list.reduce((sum, e) => sum + channel(e.rgb, c) * e.weight, 0) / total;
      return (rgb << 8) | Math.round(mean);
    }, 0);
  });
}

/** La compresión del formato (LZW, códigos de 9 a 12 bits), ya cortada en tramos de 255 bytes. */
function compress(pixels: Uint8Array): number[] {
  const [clear, end] = [256, 257];
  const out: number[] = [];
  let [bits, held, width, next, round] = [0, 0, 9, 258, 1];
  // Por cada código y color siguiente, a qué código llevan. `round` evita vaciar la tabla cada vez que se llena.
  const table = compress.table;
  table.fill(0);
  const write = (code: number): void => {
    bits |= code << held;
    held += width;
    while (held >= 8) {
      out.push(bits & 255);
      bits >>>= 8;
      held -= 8;
    }
  };
  write(clear);
  let prefix = pixels[0] ?? 0;
  for (let i = 1; i < pixels.length; i++) {
    const color = pixels[i] as number;
    const slot = (prefix << 8) | color;
    const entry = table[slot] as number;
    if (entry >>> 12 === round) {
      prefix = entry & 4095;
      continue;
    }
    write(prefix);
    if (next === 4096) {
      write(clear);
      [width, next] = [9, 258];
      round++;
    } else {
      if (next === 1 << width) width++;
      table[slot] = (round << 12) | next++;
    }
    prefix = color;
  }
  write(prefix);
  if (next === 1 << width && width < 12) width++;
  write(end);
  if (held > 0) out.push(bits & 255);
  const blocks = [8];
  for (let at = 0; at < out.length; at += 255) {
    const block = out.slice(at, at + 255);
    blocks.push(block.length, ...block);
  }
  blocks.push(0);
  return blocks;
}
compress.table = new Uint32Array(4096 * 256);

const u16 = (n: number): number[] => [n & 255, n >> 8];
const ascii = (text: string): number[] => Array.from(text, (c) => c.charCodeAt(0));

export function encodeGif(frames: readonly GifFrame[]): Uint8Array {
  const first = frames[0]?.image;
  if (!first) throw new Error('Un GIF necesita al menos un cuadro');
  const { width, height } = first;
  const counts = new Map<number, number>();
  for (const { image } of frames)
    for (let i = 0; i < image.data.length; i += 4) {
      const rgb = rgbAt(image.data, i);
      counts.set(rgb, (counts.get(rgb) ?? 0) + 1);
    }
  const palette = buildPalette(counts);
  const exact = counts.size <= palette.length;
  const nearest = new Map(palette.map((rgb, n) => [rgb, n]));
  const indexOf = (rgb: number): number => {
    let best = nearest.get(rgb);
    if (best === undefined) {
      let least = Infinity;
      best = 0;
      for (const [n, other] of palette.entries()) {
        const d = distance(rgb, other);
        if (d < least) [least, best] = [d, n];
      }
      nearest.set(rgb, best);
    }
    return best;
  };

  const out = [...ascii('GIF89a'), ...u16(width), ...u16(height), 0xf7, 0, 0];
  for (let n = 0; n < 256; n++) for (let c = 0; c < 3; c++) out.push(channel(palette[n] ?? 0, c));
  // Que se repita para siempre.
  out.push(33, 255, 11, ...ascii('NETSCAPE2.0'), 3, 1, 0, 0, 0);

  const shown = new Uint8Array(width * height).fill(KEEP);
  const parts: { ms: number; body: number[] }[] = [];
  for (const { image, ms } of frames) {
    const next = new Uint8Array(width * height).fill(KEEP);
    let [x0, y0, x1, y1] = [width, height, -1, -1];
    for (let p = 0; p < next.length; p++) {
      const rgb = rgbAt(image.data, p * 4);
      const before = shown[p] as number;
      if (before !== KEEP && !exact && distance(rgb, palette[before] as number) < SAME) continue;
      const n = indexOf(rgb);
      if (n === before) continue;
      next[p] = shown[p] = n;
      const [x, y] = [p % width, Math.floor(p / width)];
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
    const last = parts.at(-1);
    if (x1 < 0 && last) {
      last.ms += ms; // no cambió nada: el anterior se queda más tiempo
      continue;
    }
    const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const crop = new Uint8Array(w * h);
    for (let y = 0; y < h; y++)
      crop.set(next.subarray((y0 + y) * width + x0, (y0 + y) * width + x0 + w), y * w);
    parts.push({ ms, body: [44, ...[x0, y0, w, h].flatMap(u16), 0, ...compress(crop)] });
  }
  // Los tiempos van en centésimas: lo que se redondea en un cuadro se arregla en el siguiente.
  let [time, written] = [0, 0];
  for (const { ms, body } of parts) {
    time += ms;
    const cs = Math.round(time / 10) - written;
    written += cs;
    out.push(33, 249, 4, 5, ...u16(cs), KEEP, 0);
    for (const byte of body) out.push(byte);
  }
  out.push(59);
  return Uint8Array.from(out);
}
