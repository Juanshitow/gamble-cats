/** Página 5: la sombra. El Barón aparece sin ojos; los ojos y la sonrisa van aparte. */
import type { Page } from 'playwright';
import { alignTo, cut, erase, patch, type Picture, type Rect } from '../lib/layers.ts';
import { FULL, open, W, type Scene } from './kit.ts';

const BARON: Rect = { x: 480, y: 100, w: 840, h: 908 };
const FACE: Rect = { x: 760, y: 300, w: 280, h: 190 };
/** Donde empieza la mesa: de ahí para abajo, la sombra llega antes que él. */
const TABLE_Y = 712;
/** Su garra sobre la mesa: a la sombra se le borra, o llegaría antes que él. */
const PAW: Rect = { x: 640, y: TABLE_Y, w: 260, h: 78 };
const EYES = [
  { x: 826, y: 358, rx: 58, ry: 40 },
  { x: 964, y: 358, rx: 58, ry: 40 },
] as const;

/** Le tapa los ojos con el color del pelo, mezclando de arriba a abajo lo que hay justo afuera. */
function eyeless(from: Picture): Picture {
  const out = { ...from, data: from.data.slice() };
  for (const { x: cx, y: cy, rx, ry } of EYES)
    for (let x = Math.ceil(cx - rx); x < cx + rx; x++) {
      const reach = ry * Math.sqrt(1 - ((x - cx) / rx) ** 2);
      const [top, bottom] = [Math.round(cy - reach), Math.round(cy + reach)];
      for (let y = top; y <= bottom; y++) {
        const u = (y - top) / Math.max(1, bottom - top);
        for (let c = 0; c < 3; c++) {
          const at = (row: number): number => from.data[(row * W + x) * 4 + c] ?? 0;
          out.data[(y * W + x) * 4 + c] = Math.round(at(top) * (1 - u) + at(bottom) * u);
        }
      }
    }
  return out;
}

export async function shadow(page: Page): Promise<Scene> {
  const empty = await open(page, 'escena5-b');
  const main = alignTo(empty, await open(page, 'escena5-a'), [BARON]);
  const grin = alignTo(main, await open(page, 'escena5-c'), [FACE]);
  const dark = eyeless(main);
  const alone = erase(dark, PAW, (x) => x > PAW.x && x < PAW.x + PAW.w - 1);
  return {
    room: cut(empty, FULL),
    shade: cut(
      alone,
      { x: 0, y: TABLE_Y, w: W, h: FULL.h - TABLE_Y },
      (_x, y) => (y - TABLE_Y) / 10,
    ),
    baron: cut(dark, FULL),
    eyes: patch(dark, main, { x: 764, y: 316, w: 262, h: 84 }, 8),
    eyes_wide: patch(dark, grin, { x: 764, y: 308, w: 262, h: 92 }, 8),
    grin: patch(dark, grin, { x: 782, y: 392, w: 230, h: 90 }, 6),
  };
}
