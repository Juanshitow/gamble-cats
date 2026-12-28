/**
 * Lienzo de píxeles para dibujos grandes (el fondo de 640×360 no se escribe carácter por carácter).
 * Se dibuja con primitivas (rellenos, líneas, tramados) y "estampando" piezas hechas con el DSL.
 * Solo acepta nombres de la paleta, así que es imposible salirse de ella.
 */
import type { PaletteName } from '../palette.ts';
import { TRANSPARENT, type Legend, type Rows } from './dsl.ts';

export type Pixel = PaletteName | null;

/** Patrones de tramado (dither) 4×4 de Bayer: con `level` 0..16 se elige cuántos píxeles llevan el color B. */
const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

export class PixelCanvas {
  readonly width: number;
  readonly height: number;
  private readonly pixels: Pixel[];

  constructor(width: number, height: number, fillWith: Pixel = null) {
    this.width = width;
    this.height = height;
    this.pixels = new Array<Pixel>(width * height).fill(fillWith);
  }

  get(x: number, y: number): Pixel {
    if (!this.inside(x, y)) return null;
    return this.pixels[y * this.width + x] ?? null;
  }

  set(x: number, y: number, color: Pixel): void {
    if (!this.inside(x, y)) return;
    this.pixels[Math.trunc(y) * this.width + Math.trunc(x)] = color;
  }

  fill(color: Pixel): void {
    this.pixels.fill(color);
  }

  rect(x: number, y: number, w: number, h: number, color: Pixel): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, color);
  }

  hline(x: number, y: number, w: number, color: Pixel): void {
    this.rect(x, y, w, 1, color);
  }

  vline(x: number, y: number, h: number, color: Pixel): void {
    this.rect(x, y, 1, h, color);
  }

  /**
   * Tramado ordenado: mezcla dos colores en un rectángulo. `level` va de 0 (todo `a`) a 16 (todo `b`).
   * Es la forma retro de hacer degradados sin salirse de la paleta.
   */
  dither(x: number, y: number, w: number, h: number, a: Pixel, b: Pixel, level: number): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        this.set(xx, yy, bayer(xx, yy) < level ? b : a);
      }
    }
  }

  /** Igual que `dither`, pero solo pinta `b` (deja ver lo que ya había donde iría `a`). */
  ditherOver(x: number, y: number, w: number, h: number, b: Pixel, level: number): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        if (bayer(xx, yy) < level) this.set(xx, yy, b);
      }
    }
  }

  /** Elipse rellena (centro cx,cy y radios rx,ry). */
  ellipse(cx: number, cy: number, rx: number, ry: number, color: Pixel): void {
    this.ellipseWith(cx, cy, rx, ry, () => color);
  }

  /** Elipse tramada: `level` 0..16 como en `dither`, solo pinta `b`. */
  ditherEllipse(cx: number, cy: number, rx: number, ry: number, b: Pixel, level: number): void {
    this.ellipseWith(cx, cy, rx, ry, (x, y) => (bayer(x, y) < level ? b : undefined));
  }

  /** Copia un dibujo del DSL (con su leyenda). Los píxeles transparentes no tapan nada. */
  stamp(rows: Rows, legend: Legend, x: number, y: number): void {
    rows.forEach((row, ry) => {
      [...row].forEach((ch, rx) => {
        if (ch === TRANSPARENT) return;
        const color = legend[ch];
        if (color === undefined) throw new Error(`stamp: "${ch}" no está en la leyenda`);
        if (color !== null) this.set(x + rx, y + ry, color);
      });
    });
  }

  /** Recorre todos los píxeles (para convertir a PNG o validar). */
  forEach(fn: (x: number, y: number, color: Pixel) => void): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) fn(x, y, this.pixels[y * this.width + x] ?? null);
    }
  }

  private inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  private ellipseWith(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    colorAt: (x: number, y: number) => Pixel | undefined,
  ): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny > 1) continue;
        const color = colorAt(x, y);
        if (color !== undefined) this.set(x, y, color);
      }
    }
  }
}

function bayer(x: number, y: number): number {
  return BAYER_4[((y % 4) + 4) % 4]?.[((x % 4) + 4) % 4] ?? 0;
}

export interface BackgroundDef {
  id: string;
  size: readonly [width: number, height: number];
  draw: (canvas: PixelCanvas) => void;
  /** Tiene partes transparentes a propósito (la Rueda es redonda). Si no, no puede tener huecos. */
  transparent?: boolean;
  /** Cuántas veces más grande se guarda (lo que se ve afuera del juego, donde nadie lo agranda). */
  scale?: number;
}

export function defineBackground(def: BackgroundDef): BackgroundDef {
  return def;
}
