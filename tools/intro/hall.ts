/** Página 2: el salón. Los cuatro invitados se separan del fondo, y las lamparitas de las máquinas se apagan por turnos. */
import type { Page } from 'playwright';
import {
  alignTo,
  bulbs,
  cut,
  difference,
  silhouette,
  trim,
  type Layer,
  type Rect,
  type Shape,
} from '../lib/layers.ts';
import { FULL, open, type Scene } from './kit.ts';
import { MONOCLE, ORANGE, SIAMESE } from './outlines.ts';

const LEFT: Rect = { x: 290, y: 420, w: 480, h: 540 };
const RIGHT: Rect = { x: 1030, y: 420, w: 430, h: 520 };
/** Los arcos de luces de las máquinas, de la más cercana a la más lejana. */
const SIGNS: readonly Rect[] = [
  { x: 36, y: 240, w: 186, h: 200 },
  { x: 248, y: 314, w: 140, h: 170 },
  { x: 402, y: 364, w: 106, h: 120 },
  { x: 1572, y: 240, w: 190, h: 200 },
  { x: 1406, y: 314, w: 142, h: 170 },
  { x: 1286, y: 364, w: 106, h: 120 },
];
/** El tapado claro se distingue solo: alcanza con dejar afuera la patita del de galera, que casi lo toca. */
const COAT: Shape = (x, y) => (x < (y < 650 ? 1213 : 1198) || y > 916 ? -99 : -1);

export async function hall(page: Page): Promise<Scene> {
  const empty = await open(page, 'escena2-b');
  const main = alignTo(empty, await open(page, 'escena2-a'), [LEFT, RIGHT]);
  const guest = (r: Rect, shape: Shape): Layer => trim(difference(main, empty, r, { shape }));
  const [off1, off2] = bulbs(empty, SIGNS, [8, 220]);
  return {
    room: cut(empty, FULL),
    off1,
    off2,
    orange: guest(LEFT, silhouette(ORANGE)),
    siamese: guest(LEFT, silhouette(SIAMESE)),
    monocle: guest(RIGHT, silhouette(MONOCLE)),
    coat: guest(RIGHT, COAT),
  };
}
