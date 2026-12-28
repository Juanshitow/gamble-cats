/** Página 4: la montaña de fichas. Salen tus brazos y las patas juntas de cada invitado, para que aplaudan. */
import type { Page } from 'playwright';
import {
  alignTo,
  cut,
  difference,
  patch,
  trim,
  withShadow,
  type Layer,
  silhouette,
  type Point,
  type Rect,
} from '../lib/layers.ts';
import { FULL, open, type Scene } from './kit.ts';
import { ARM_LEFT, ARM_RIGHT } from './outlines.ts';

const ARMS: Rect = { x: 170, y: 640, w: 1490, h: 368 };
/** Lo que cambia en cada invitado al juntar las patas. */
const CLAPS = {
  clap_siamese: { x: 190, y: 440, w: 262, h: 206 },
  clap_orange: { x: 434, y: 446, w: 300, h: 190 },
  clap_monocle: { x: 1086, y: 440, w: 262, h: 200 },
  clap_coat: { x: 1346, y: 430, w: 276, h: 216 },
} as const satisfies Record<string, Rect>;

export async function chips(page: Page): Promise<Scene> {
  const noArms = await open(page, 'escena4-c');
  const main = alignTo(noArms, await open(page, 'escena4-a'), [ARMS]);
  const together = alignTo(noArms, await open(page, 'escena4-b'), [ARMS, ...Object.values(CLAPS)]);
  const arm = (outline: readonly Point[]): Layer =>
    withShadow(trim(difference(main, noArms, ARMS, { shape: silhouette(outline) })), 8, 7, 0.5);
  const claps = Object.fromEntries(
    Object.entries(CLAPS).map(([name, r]) => [name, patch(noArms, together, r, 12)]),
  );
  return { table: cut(noArms, FULL), ...claps, arm_left: arm(ARM_LEFT), arm_right: arm(ARM_RIGHT) };
}
