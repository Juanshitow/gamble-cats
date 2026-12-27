/** Página 8: encerrado. La puerta sin cadenas, cada candado con la suya, y Mamá triste. */
import type { Page } from 'playwright';
import { alignTo, cut, difference, patch, trim, type Rect } from '../lib/layers.ts';
import { FULL, open, type Scene } from './kit.ts';

const DOOR: Rect = { x: 334, y: 372, w: 238, h: 278 };
const MOM: Rect = { x: 776, y: 412, w: 270, h: 274 };
const LOCKS = 5;
/** Alto de cada candado con su cadena, y dónde empieza el primero. */
const ROW = { x: 338, y: 385, w: 230, h: 51, every: 50.5 } as const;

export async function locked(page: Page): Promise<Scene> {
  const main = await open(page, 'escena8-a');
  const free = alignTo(main, await open(page, 'escena8-b'), [DOOR]);
  const sad = alignTo(main, await open(page, 'escena8-d'), [MOM]);
  const locks = Array.from({ length: LOCKS }, (_, i) => {
    const row = { ...ROW, y: Math.round(ROW.y + i * ROW.every) };
    return [
      `lock${i + 1}`,
      trim(difference(main, free, row, { minSize: 400, sure: 110 })),
    ] as const;
  });
  return {
    casino: cut(main, FULL),
    door: patch(main, free, DOOR, 8),
    ...Object.fromEntries(locks),
    mom_sad: patch(main, sad, MOM, 10),
  };
}
