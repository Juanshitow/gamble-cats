/** Página 1: la calle. Salen las hojas de la puerta, los párpados del edificio, el cartel apagado y tus patitas. */
import type { Page } from 'playwright';
import {
  alignTo,
  cut,
  difference,
  patch,
  trim,
  withShadow,
  type Layer,
  type Rect,
} from '../lib/layers.ts';
import { H, open, sceneOf, W, type Scene } from './kit.ts';

/** El hueco de la puerta: entre los marcos, del toldo al piso. `mid` es donde se juntan las dos hojas. */
const DOOR = { x: 669, y: 528, w: 458, h: 307, mid: 897 } as const;

export async function street(page: Page): Promise<Scene> {
  const arms: Rect = { x: 520, y: 640, w: 760, h: 368 };
  const noArms = await open(page, 'escena1-b');
  const main = alignTo(noArms, await open(page, 'escena1-a'), [arms]);
  const closed = alignTo(noArms, await open(page, 'escena1-c'), [
    arms,
    { x: 520, y: 80, w: 760, h: 330 },
  ]);
  const opened = alignTo(noArms, await open(page, 'escena1-d'), [
    { x: 540, y: 520, w: 720, h: 488 },
  ]);

  // Dónde termina el toldo en cada columna: ahí empieza a cambiar la imagen cuando la puerta no está.
  const bottom = DOOR.y + DOOR.h;
  const raw = Array.from({ length: DOOR.w }, (_, k) => {
    const changed = (y: number): boolean => {
      const i = (y * W + DOOR.x + k) * 4;
      let d = 0;
      for (let c = 0; c < 3; c++)
        d += Math.abs((opened.data[i + c] ?? 0) - (noArms.data[i + c] ?? 0));
      return d > 50;
    };
    for (let y = DOOR.y; y < DOOR.y + 60; y++)
      if (Array.from({ length: 10 }, (_, j) => changed(y + j)).filter(Boolean).length >= 8)
        return y;
    return DOOR.y + 32;
  });
  const top = raw.map((_, k) => {
    const near = raw.slice(Math.max(0, k - 4), k + 5).sort((a, b) => a - b);
    return near[Math.floor(near.length / 2)] ?? DOOR.y;
  });
  const inDoor = (x: number, y: number): boolean =>
    x >= DOOR.x && x < DOOR.x + DOOR.w && y < bottom && y >= (top[x - DOOR.x] ?? 0);

  // Las hojas, completas hacia arriba: al girar se les ve el borde que ahora tapa el toldo.
  const doors = { ...noArms, data: noArms.data.slice() };
  for (let k = 0; k < DOOR.w; k++) {
    const from = (top[k] ?? 0) + 10;
    const i = (from * W + DOOR.x + k) * 4;
    for (let y = DOOR.y; y < from; y++) doors.data.copyWithin((y * W + DOOR.x + k) * 4, i, i + 4);
  }
  const { x, y, w, h, mid } = DOOR;
  const paws = difference(main, noArms, arms);
  const half = (left: boolean): Layer =>
    trim(cut(sceneOf(paws), arms, (px) => (left === px < W / 2 ? 1 : 0)));
  return {
    street: cut(noArms, { x: 0, y: 0, w: W, h: H }, (px, py) => (inDoor(px, py) ? 0 : 1)),
    hall: cut(opened, DOOR),
    door_left: cut(doors, { x, y, w: mid - x, h }),
    door_right: cut(doors, { x: mid, y, w: x + w - mid, h }),
    floor_lit: patch(noArms, opened, { x: 460, y: bottom, w: 880, h: H - bottom }, 14),
    lids: patch(noArms, closed, { x: 520, y: 196, w: 752, h: 212 }, 10),
    sign_off: patch(noArms, closed, { x: 744, y: 84, w: 312, h: 160 }, 10),
    paw_left: withShadow(half(true), 7, 6, 0.55),
    paw_right: withShadow(half(false), 7, 6, 0.55),
  };
}
