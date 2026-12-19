/**
 * La Tragamonedas grande (176×202): gabinete rojo con molduras doradas, marquesina, la ventana de
 * los tres rodillos (agujeros transparentes: giran por detrás), la pantallita y la bandeja de
 * monedas. Las bombitas, la palanca y los símbolos los pone el juego (src/minigames/slotsModal.ts).
 */
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import {
  SLOTS_DISPLAY,
  SLOTS_LINE_Y,
  SLOTS_MACHINE,
  SLOTS_MARQUEE,
  SLOTS_WINDOW,
} from './slotsLayout.ts';

/** Caja con las esquinas recortadas `r` px y contorno de tinta; devuelve el hueco de adentro. */
function box(
  c: PixelCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  row: (y: number, x: number, w: number) => void,
): void {
  for (let i = 0; i < h; i++) {
    const edge = Math.min(i, h - 1 - i);
    const cut = edge < r ? Math.round(r - Math.sqrt(r * r - (r - edge) * (r - edge))) : 0;
    c.hline(x + cut, y + i, w - cut * 2, 'ink');
    if (edge > 0) row(y + i, x + cut + 1, w - cut * 2 - 2);
  }
}

function drawCabinet(c: PixelCanvas): void {
  const { w, h } = SLOTS_MACHINE;
  const top = 24;
  // Gabinete: rojo, con luz a la izquierda, sombra a la derecha y cantos dorados.
  box(c, 0, top, w, h - top - 8, 12, (y, x, rw) => {
    c.hline(x, y, rw, 'velvet_2');
    c.hline(x, y, 3, 'gold_3');
    c.hline(x + 3, y, 1, 'gold_1');
    c.hline(x + 4, y, 4, 'velvet_3');
    c.hline(x + rw - 3, y, 3, 'gold_2');
    c.hline(x + rw - 4, y, 1, 'ink');
    c.hline(x + rw - 9, y, 5, 'velvet_1');
  });
  c.ditherOver(9, top + 14, 4, h - top - 40, 'velvet_3', 7);
  c.ditherOver(w - 15, top + 14, 5, h - top - 40, 'velvet_1', 7);

  // Zócalo dorado.
  c.rect(4, h - 12, w - 8, 12, 'ink');
  c.rect(5, h - 11, w - 10, 10, 'gold_2');
  c.hline(5, h - 11, w - 10, 'gold_4');
  c.hline(5, h - 10, w - 10, 'gold_3');
  c.rect(5, h - 4, w - 10, 3, 'gold_1');
}

function drawMarqueeBox(c: PixelCanvas): void {
  const { x, y, w, h } = SLOTS_MARQUEE;
  box(c, x, y, w, h, 9, (ry, rx, rw) => {
    const t = ry - y;
    c.hline(rx, ry, rw, t < 3 ? 'gold_4' : t < h - 4 ? 'gold_2' : 'gold_1');
    c.set(rx, ry, 'gold_3');
    c.set(rx + rw - 1, ry, 'gold_1');
  });
  const pad = 9;
  c.rect(x + pad, y + pad - 1, w - pad * 2, h - pad * 2 + 2, 'ink');
  c.rect(x + pad + 1, y + pad, w - pad * 2 - 2, h - pad * 2, 'velvet_1');
  c.ditherEllipse(x + w / 2, y + h / 2, w / 2 - 16, 8, 'velvet_2', 10);
}

/** Marco de la ventana y sus tres huecos, con sombra arriba y abajo para que se vean cilindros. */
function drawWindow(c: PixelCanvas): void {
  const { x, y, reelW, gap, h } = SLOTS_WINDOW;
  const w = reelW * 3 + gap * 2;
  c.rect(x - 6, y - 6, w + 12, h + 12, 'ink');
  c.rect(x - 5, y - 5, w + 10, h + 10, 'gold_2');
  c.rect(x - 5, y - 5, w + 10, 2, 'gold_4');
  c.vline(x - 5, y - 5, h + 10, 'gold_3');
  c.vline(x - 4, y - 5, h + 10, 'gold_3');
  c.rect(x - 5, y + h + 3, w + 10, 2, 'gold_1');
  c.vline(x + w + 4, y - 5, h + 10, 'gold_1');
  c.rect(x - 2, y - 2, w + 4, h + 4, 'ink');
  for (let i = 0; i < 3; i++) {
    const rx = x + i * (reelW + gap);
    c.rect(rx, y, reelW, h, null);
    // La sombra se dibuja encima del hueco: los símbolos pasan por debajo.
    const bands: [number, number, 'ink' | 'night_2', number][] = [
      [0, 3, 'ink', 14],
      [3, 4, 'ink', 9],
      [7, 6, 'night_2', 6],
      [13, 7, 'night_2', 3],
    ];
    for (const [from, size, color, level] of bands) {
      c.ditherOver(rx, y + from, reelW, size, color, level);
      c.ditherOver(rx, y + h - from - size, reelW, size, color, level);
    }
    c.vline(rx, y, h, 'night_3');
    c.vline(rx + reelW - 1, y, h, 'night_3');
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

/** Pantallita oscura para el texto y, abajo, la bandeja con monedas. */
function drawFront(c: PixelCanvas): void {
  const { x, y, w, h } = SLOTS_DISPLAY;
  c.rect(x - 1, y - 1, w + 2, h + 2, 'ink');
  c.rect(x, y, w, h, 'gold_1');
  c.hline(x, y, w, 'gold_3');
  c.rect(x + 2, y + 2, w - 4, h - 4, 'ink');
  c.rect(x + 3, y + 3, w - 6, h - 6, 'night_1');
  for (let i = 0; i < h - 6; i += 2) c.hline(x + 3, y + 3 + i, w - 6, 'night_2');

  const ty = y + h + 3;
  const tx = 42;
  const tw = SLOTS_MACHINE.w - tx * 2;
  c.rect(tx, ty, tw, 14, 'ink');
  c.rect(tx + 2, ty + 1, tw - 4, 12, 'night_1');
  for (let i = 0; i < 9; i++) {
    const cx = tx + 12 + i * 8 + (i % 2);
    const cy = ty + 9 - (i % 3 === 1 ? 2 : 0);
    c.ellipse(cx, cy, 5, 4, 'ink');
    c.ellipse(cx, cy, 4, 3, 'gold_3');
    c.hline(cx - 1, cy - 2, 2, 'gold_4');
    c.hline(cx - 1, cy + 1, 2, 'gold_2');
  }
  c.rect(tx - 2, ty + 11, tw + 4, 5, 'ink');
  c.rect(tx - 1, ty + 12, tw + 2, 3, 'gold_2');
  c.hline(tx - 1, ty + 12, tw + 2, 'gold_4');
  // Remaches a los costados.
  for (const rx of [18, 28, SLOTS_MACHINE.w - 31, SLOTS_MACHINE.w - 21]) {
    c.rect(rx, ty + 5, 3, 3, 'ink');
    c.rect(rx, ty + 5, 2, 2, 'gold_3');
  }
}

export const slotsMachineBackground = defineBackground({
  id: 'bg_slots_machine',
  size: [SLOTS_MACHINE.w, SLOTS_MACHINE.h],
  transparent: true,
  draw: (c) => {
    drawCabinet(c);
    drawMarqueeBox(c);
    drawWindow(c);
    drawFront(c);
  },
});
