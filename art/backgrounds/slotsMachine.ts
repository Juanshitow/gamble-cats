/**
 * La Tragamonedas grande (176×202), con forma de gato: orejas a los lados de la marquesina, el
 * gabinete de esmalte rojo con tubos de neón, la ventana de los tres rodillos (agujeros
 * transparentes: giran por detrás), la pantallita, la bandeja de monedas (la boca, con su nariz y sus
 * bigotes) y dos patitas en la base. Las bombitas, la palanca y los símbolos los pone el juego
 * (src/minigames/slotsModal.ts).
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND } from '../sprites/dsl.ts';
import { PAW_FOOT } from '../sprites/objectKit.ts';
import { mod, roundedBox } from './pieces.ts';
import {
  SLOTS_DISPLAY,
  SLOTS_LINE_Y,
  SLOTS_MACHINE,
  SLOTS_MARQUEE,
  SLOTS_WINDOW,
} from './slotsLayout.ts';

const { w: W, h: H } = SLOTS_MACHINE;
/** Dónde empieza el gabinete (las orejas y la marquesina sobresalen). */
const TOP = 28;

/** Orejas: el lado de afuera casi derecho; la marquesina tapa el de adentro. */
function drawEars(c: PixelCanvas): void {
  const [y0, y1] = [0, TOP + 14];
  for (const side of [-1, 1] as const) {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0);
      const from = Math.round(3 - t * 3);
      const to = Math.round(4 + t * 30);
      for (let k = from; k <= to; k++) {
        const x = side < 0 ? k : W - 1 - k;
        const edge = k === from || k === to || y === y0;
        const gold: PaletteName = side < 0 ? 'gold_3' : 'gold_2';
        const lining = k > from + 3 && k < to - 3;
        const depth: PaletteName = k < from + 5 ? 'plum_2' : 'plum_3';
        c.set(x, y, edge ? 'ink' : lining ? depth : k === from + 1 && side < 0 ? 'gold_4' : gold);
      }
    }
  }
}

function drawCabinet(c: PixelCanvas): void {
  // Esmalte rojo entre dos cantos de oro: luz a la izquierda, sombra a la derecha.
  roundedBox(c, 0, TOP, W, H - TOP - 6, 12, (y, x, rw) => {
    c.hline(x, y, rw, 'velvet_2');
    (['gold_4', 'gold_3', 'gold_1', 'ink', 'velvet_3', 'velvet_3'] as const).forEach((color, i) =>
      c.set(x + i, y, color),
    );
    (['gold_1', 'gold_2', 'gold_1', 'ink', 'velvet_1', 'velvet_1'] as const).forEach((color, i) =>
      c.set(x + rw - 1 - i, y, color),
    );
  });
  // Un tubo de neón rosa por costado, con su brillo sobre el esmalte.
  for (const x of [7, W - 10]) {
    c.vline(x - 1, TOP + 14, H - TOP - 42, 'plum_3');
    c.vline(x + 3, TOP + 14, H - TOP - 42, 'plum_3');
    c.vline(x, TOP + 13, H - TOP - 40, 'rare_mythic');
    c.vline(x + 1, TOP + 13, H - TOP - 40, 'pink');
    c.vline(x + 2, TOP + 13, H - TOP - 40, 'rare_mythic');
    for (const y of [TOP + 11, H - 29]) {
      c.rect(x - 1, y, 5, 3, 'ink');
      c.hline(x, y + 1, 3, 'gold_3');
    }
  }
}

function drawMarqueeBox(c: PixelCanvas): void {
  const { x, y, w, h } = SLOTS_MARQUEE;
  roundedBox(c, x, y, w, h, 9, (ry, rx, rw) => {
    const t = ry - y;
    c.hline(rx, ry, rw, t < 2 ? 'gold_4' : t < 3 ? 'gold_3' : t < h - 3 ? 'gold_2' : 'gold_1');
    c.set(rx, ry, 'gold_4');
    c.set(rx + rw - 1, ry, 'gold_1');
  });
  // Fondo de terciopelo con un sol déco que sale de abajo.
  const pad = 9;
  const [ix, iy, iw, ih] = [x + pad, y + pad - 1, w - pad * 2, h - pad * 2 + 2];
  c.rect(ix, iy, iw, ih, 'ink');
  const cx = x + w / 2 - 0.5;
  for (let yy = iy + 1; yy < iy + ih - 1; yy++) {
    for (let xx = ix + 1; xx < ix + iw - 1; xx++) {
      const a = Math.atan2(iy + ih + 5 - yy, (xx - cx) * 0.45) / Math.PI;
      c.set(xx, yy, mod(Math.floor(a * 19), 2) === 0 ? 'velvet_1' : 'velvet_0');
    }
  }
}

/** Marco de la ventana y sus tres huecos, con sombra arriba y abajo para que se vean cilindros. */
function drawWindow(c: PixelCanvas): void {
  const { x, y, reelW, gap, h } = SLOTS_WINDOW;
  const w = reelW * 3 + gap * 2;
  c.rect(x - 6, y - 6, w + 12, h + 12, 'ink');
  for (const [d, light, dark] of [
    [5, 'gold_4', 'gold_1'],
    [4, 'gold_3', 'gold_2'],
    [3, 'gold_1', 'gold_3'],
  ] as const) {
    c.hline(x - d, y - d, w + d * 2, light);
    c.vline(x - d, y - d, h + d * 2, light);
    c.hline(x - d, y + h + d - 1, w + d * 2, dark);
    c.vline(x + w + d - 1, y - d, h + d * 2, dark);
  }
  for (let i = 0; i < 3; i++) {
    const rx = x + i * (reelW + gap);
    // Separador: columnita de oro.
    if (i > 0) {
      c.vline(rx - 3, y, h, 'gold_3');
      c.vline(rx - 2, y, h, 'gold_1');
    }
    c.rect(rx, y, reelW, h, null);
    // La curva del cilindro son líneas cada vez más separadas: los símbolos pasan por debajo.
    for (const [at, size, color] of [
      [0, 4, 'ink'],
      [5, 1, 'ink'],
      [8, 1, 'night_3'],
    ] as const) {
      c.rect(rx, y + at, reelW, size, color);
      c.rect(rx, y + h - at - size, reelW, size, color);
    }
    c.vline(rx, y, h, 'night_2');
    c.vline(rx + reelW - 1, y, h, 'night_2');
  }
  // Flechas de la línea que paga, a los costados.
  for (let i = 0; i < 6; i++) {
    const half = 5 - i;
    c.vline(x - 6 + i, SLOTS_LINE_Y - half - 1, half * 2 + 2, 'ink');
    c.vline(x + w + 5 - i, SLOTS_LINE_Y - half - 1, half * 2 + 2, 'ink');
    if (half < 1) continue;
    c.vline(x - 6 + i, SLOTS_LINE_Y - half, half * 2, i < 1 ? 'white' : 'rare_special');
    c.vline(x + w + 5 - i, SLOTS_LINE_Y - half, half * 2, i < 1 ? 'white' : 'rare_special');
  }
}

/** Pantallita oscura para el texto y, abajo, la boca: nariz, bigotes y la bandeja con monedas. */
function drawFront(c: PixelCanvas): void {
  const { x, y, w, h } = SLOTS_DISPLAY;
  c.rect(x - 1, y - 1, w + 2, h + 2, 'ink');
  c.rect(x, y, w, h, 'gold_2');
  c.hline(x, y, w, 'gold_4');
  c.vline(x, y, h, 'gold_3');
  c.hline(x, y + h - 1, w, 'gold_1');
  c.vline(x + w - 1, y, h, 'gold_1');
  c.rect(x + 2, y + 2, w - 4, h - 4, 'ink');
  c.rect(x + 3, y + 3, w - 6, h - 6, 'night_1');
  c.hline(x + 3, y + h - 4, w - 6, 'teal_1');

  const ty = y + h + 3;
  const tx = 46;
  const tw = W - tx * 2;
  // Bigotes a los costados de la boca.
  for (const [dy, from, to] of [
    [3, 14, 38],
    [7, 12, 39],
    [11, 14, 38],
  ] as const) {
    for (let k = from; k <= to; k++) {
      const drop = Math.round(((to - k) / (to - from)) * (dy - 7) * 0.5);
      for (const side of [-1, 1] as const) {
        const px = side < 0 ? k : W - 1 - k;
        c.set(px, ty + dy + drop + 1, 'velvet_1');
        c.set(px, ty + dy + drop, side < 0 ? 'gold_4' : 'gold_3');
      }
    }
  }
  // La boca, con las esquinas redondeadas.
  roundedBox(c, tx - 2, ty - 1, tw + 4, 17, 5, (ry, rx, rw) => {
    c.hline(rx, ry, rw, ry < ty + 2 ? 'gold_3' : 'gold_2');
    c.set(rx, ry, 'gold_4');
    c.set(rx + rw - 1, ry, 'gold_1');
  });
  roundedBox(c, tx + 1, ty + 1, tw - 2, 13, 4, (ry, rx, rw) => c.hline(rx, ry, rw, 'velvet_0'));
  const coins = Math.floor((tw - 14) / 8);
  for (let i = 0; i <= coins; i++) {
    const cx = tx + 8 + i * 8;
    const cy = ty + 10 - (i % 3 === 1 ? 2 : 0);
    c.ellipse(cx, cy, 5, 4, 'ink');
    c.ellipse(cx, cy, 4, 3, 'gold_3');
    c.hline(cx - 2, cy - 2, 3, 'gold_4');
    c.hline(cx - 2, cy + 2, 4, 'gold_1');
    c.hline(cx + 1, cy, 2, 'gold_2');
  }
  // Labio de abajo, por delante de las monedas.
  c.rect(tx + 1, ty + 12, tw - 2, 1, 'ink');
  c.rect(tx, ty + 13, tw, 1, 'gold_4');
  // Nariz: un triángulo rosado sobre el labio de arriba.
  c.stamp(
    [
      '.kkkkkkkkkkk.',
      'kwwppppppppPk',
      'kpppppppppPPk',
      '.kpppppppPPk.',
      '..kkpppPPkk..',
      '....kkkkk....',
    ],
    { '.': null, k: 'ink', w: 'white', p: 'pink', P: 'plum_3' },
    W / 2 - 6,
    ty - 3,
  );
}

/** Base escalonada de oro con dos patitas. */
function drawBase(c: PixelCanvas): void {
  c.rect(8, H - 11, W - 16, 5, 'ink');
  c.hline(9, H - 10, W - 18, 'gold_4');
  c.hline(9, H - 9, W - 18, 'gold_3');
  c.hline(9, H - 8, W - 18, 'gold_1');
  c.rect(4, H - 7, W - 8, 7, 'ink');
  c.hline(5, H - 6, W - 10, 'gold_3');
  c.rect(5, H - 5, W - 10, 2, 'gold_2');
  c.hline(5, H - 3, W - 10, 'gold_1');
  c.hline(5, H - 2, W - 10, 'gold_0');
  for (const x of [2, 18]) {
    c.stamp(PAW_FOOT, STD_LEGEND, x, H - 9);
    c.stamp(PAW_FOOT, STD_LEGEND, W - x - 15, H - 9);
  }
}

export const slotsMachineBackground = defineBackground({
  id: 'bg_slots_machine',
  size: [W, H],
  transparent: true,
  draw: (c) => {
    drawEars(c);
    drawCabinet(c);
    drawMarqueeBox(c);
    drawWindow(c);
    drawFront(c);
    drawBase(c);
  },
});
