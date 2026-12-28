/** Lo que usan todas las escenas de la intro (tools/build-intro.ts): abrir una ilustración, dibujar un SVG y escribir WebP. */
import { existsSync, readFileSync } from 'node:fs';
import type { Page } from 'playwright';
import type { Layer, Picture } from '../lib/layers.ts';
import { decodePng, encodePng } from '../lib/png.ts';

const SOURCE = 'bocetos/gemini';
/** Tamaño de la escena: en una pantalla de 1080 líneas se ve casi a tamaño real. */
export const [W, H] = [1792, 1008];
export const FULL = { x: 0, y: 0, w: W, h: H } as const;
/** Las ilustraciones originales son una vez y media más grandes. */
export const ORIGINAL = { w: 2688, h: 1512 } as const;
const QUALITY = 0.86;

export type Scene = Record<string, Layer>;
/** Piezas que ya se hicieron para otra página: `nombre: 'página-pieza'`. No se guardan dos veces. */
export type Borrowed = Readonly<Record<string, `${string}-${string}`>>;

/** Dibuja una imagen con el navegador, al tamaño pedido. */
async function raster(page: Page, url: string, w: number, h: number): Promise<Picture> {
  const png = await page.evaluate(
    async ([url, w, h]) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [w, h];
      const ctx = c.getContext('2d') as CanvasRenderingContext2D;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      return c.toDataURL('image/png').split(',')[1] ?? '';
    },
    [url, w, h] as const,
  );
  return { ...decodePng(Buffer.from(png, 'base64')) };
}

/** Abre un JPEG, ya al tamaño de la escena. */
export function open(page: Page, name: string, w = W, h = H): Promise<Picture> {
  const file = `${SOURCE}/${name}.jpeg`;
  if (!existsSync(file)) throw new Error(`Falta ${file}`);
  return raster(page, `data:image/jpeg;base64,${readFileSync(file).toString('base64')}`, w, h);
}

export function drawSvg(page: Page, svg: string, w: number, h: number): Promise<Picture> {
  return raster(page, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, w, h);
}

export async function toWebp(page: Page, image: Picture): Promise<Buffer> {
  const png = encodePng({ ...image, data: Buffer.from(image.data) }).toString('base64');
  const webp = await page.evaluate(
    async ([url, quality]) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [img.width, img.height];
      (c.getContext('2d') as CanvasRenderingContext2D).drawImage(img, 0, 0);
      return c.toDataURL('image/webp', quality).split(',')[1] ?? '';
    },
    [`data:image/png;base64,${png}`, QUALITY] as const,
  );
  return Buffer.from(webp, 'base64');
}

/** Una capa puesta de nuevo en una imagen del tamaño de la escena. */
export function sceneOf(layer: Layer): Picture {
  const out: Picture = { width: W, height: H, data: new Uint8Array(W * H * 4) };
  for (let y = 0; y < layer.h; y++)
    out.data.set(
      layer.image.data.subarray(y * layer.w * 4, (y + 1) * layer.w * 4),
      ((layer.y + y) * W + layer.x) * 4,
    );
  return out;
}
