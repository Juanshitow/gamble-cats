/** Página 7: el contrato. La patita con la pluma sale de la ficha de patitas, que tiene el fondo liso. */
import type { Page } from 'playwright';
import { blank, cut, withShadow, type Layer } from '../lib/layers.ts';
import { FULL, open, ORIGINAL, type Scene } from './kit.ts';

/** Dónde está en la ficha, y la punta de la pluma. */
const PAW = { x: 527, y: 834, w: 700, h: 678, nib: { x: 534, y: 1323 } } as const;
/** Dónde queda la punta en la escena; la misma medida está en src/scenes/intro/contract.ts. */
const NIB = { x: 700, y: 735 } as const;
/** El brazo se alarga para abajo, siguiendo su inclinación: en la ficha termina justo en el borde. */
const LONGER = 90;
const SLANT = 0.55;

export async function contract(page: Page): Promise<Scene> {
  const table = await open(page, 'escena7-a');
  const sheet = await open(page, 'patitas', ORIGINAL.w, ORIGINAL.h);
  const corner = (PAW.y * sheet.width + PAW.x) * 4;
  const sky = [0, 1, 2].map((c) => sheet.data[corner + c] ?? 0);
  const image = blank(PAW.w + Math.round(LONGER * SLANT), PAW.h + LONGER);
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      const last = PAW.h - 2;
      const from = Math.round(x - Math.max(0, y - last) * SLANT);
      if (from < 0 || from >= PAW.w) continue;
      const i = ((PAW.y + Math.min(y, last)) * sheet.width + PAW.x + from) * 4;
      const j = (y * image.width + x) * 4;
      const far = Math.hypot(...sky.map((v, c) => (sheet.data[i + c] ?? 0) - v));
      image.data.set(sheet.data.subarray(i, i + 3), j);
      image.data[j + 3] = Math.min(255, Math.max(0, (far - 28) * 6));
    }
  // Solo es fondo lo que llega hasta el borde: adentro, las sombras de la patita son casi del mismo color.
  const outside = new Uint8Array(image.width * image.height);
  const edge: number[] = [];
  const visit = (x: number, y: number): void => {
    const p = y * image.width + x;
    if (x < 0 || y < 0 || x >= image.width || y >= image.height || outside[p]) return;
    outside[p] = 1;
    if ((image.data[p * 4 + 3] ?? 0) < 128) edge.push(p);
  };
  for (let x = 0; x < image.width; x++) visit(x, 0);
  for (let y = 0; y < image.height; y++) {
    visit(0, y);
    visit(image.width - 1, y);
  }
  for (let p = edge.pop(); p !== undefined; p = edge.pop()) {
    const [x, y] = [p % image.width, Math.floor(p / image.width)];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const)
      visit(x + dx, y + dy);
  }
  outside.forEach((out, p) => {
    if (!out) image.data[p * 4 + 3] = 255;
  });
  const paw: Layer = {
    x: NIB.x - (PAW.nib.x - PAW.x),
    y: NIB.y - (PAW.nib.y - PAW.y),
    w: image.width,
    h: image.height,
    image,
  };
  return { table: cut(table, FULL), paw: withShadow(paw, 9, 8, 0.45) };
}
