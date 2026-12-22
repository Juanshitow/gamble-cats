/**
 * La mesa de Blackjack (`bg_blackjack_table`, 516×284): una media luna, recta del lado de la casa y
 * redonda del tuyo, con la misma baranda de terciopelo y canto dorado que la Ruleta y los Dados.
 *
 * Sobre el tapete: el halo del foco, el zapato de madera con las cartas (por donde salen), la bandeja
 * de las cartas usadas, una línea fina de tiza donde van las cartas de la casa y el círculo dorado de
 * la apuesta. Los textos ("BLACKJACK PAGA 3 A 2"…) los escribe el juego en curva, en cada idioma.
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import {
  BET_CIRCLE,
  BLACKJACK_DISCARD,
  BLACKJACK_SHOE,
  BLACKJACK_SPOT,
  BLACKJACK_TABLE,
  insideTable,
} from './blackjackLayout.ts';

const { w: W, h: H, rim: RIM } = BLACKJACK_TABLE;

/** Qué tan adentro está un punto: 0 en el borde, crece hacia el centro (hasta `max`). */
function depthAt(x: number, y: number, max: number): number {
  let d = 0;
  while (d < max && insideTable(x, y, d + 1)) d++;
  return d;
}

/** Baranda: canto dorado afuera y terciopelo abombado (claro arriba, oscuro abajo); después el tapete. */
function drawRail(c: PixelCanvas): void {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!insideTable(x, y)) continue;
      const d = depthAt(x, y, RIM + 1);
      // Del lado del jugador la luz pega arriba de la baranda; abajo queda en sombra.
      const lower = y > BLACKJACK_TABLE.arc.cy + 40;
      let color: PaletteName;
      if (d === 0) color = 'ink';
      else if (d === 1) color = 'gold_3';
      else if (d === 2) color = lower ? 'gold_2' : 'gold_4';
      else if (d === 3) color = 'ink';
      else if (d < RIM - 1) {
        const t = (d - 4) / (RIM - 5);
        color = t < 0.35 ? 'velvet_3' : t < 0.75 ? 'velvet_2' : 'velvet_1';
        if (lower && t < 0.35 && (x + y) % 2 === 0) color = 'velvet_2';
      } else if (d === RIM - 1) color = 'ink';
      else color = 'felt_2';
      c.set(x, y, color);
    }
  }
  // Sombra de la baranda sobre el tapete (tramada).
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!insideTable(x, y, RIM)) continue;
      const d = depthAt(x, y, RIM + 5);
      if (d < RIM + 3 && (x + y) % 2 === 0) c.set(x, y, 'felt_1');
      else if (d < RIM + 5 && (x * 3 + y) % 4 === 0) c.set(x, y, 'felt_1');
    }
  }
}

/** Tapete más claro en el medio y el halo del foco sobre las cartas. */
function drawFelt(c: PixelCanvas): void {
  const inFelt = (x: number, y: number): boolean => insideTable(x, y, RIM + 5);
  const dither = (cx: number, cy: number, rx: number, ry: number, level: number): void => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny > 1 || !inFelt(x, y)) continue;
        // Bayer 4×4: lo mismo que ditherEllipse, sin pisar la baranda.
        const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y % 4) * 4 + (x % 4)];
        if ((bayer ?? 0) < level) c.set(x, y, 'felt_3');
      }
    }
  };
  const { x, y, rx, ry } = BLACKJACK_SPOT;
  dither(x, y, rx, ry, 3);
  dither(x - 2, y + 4, rx - 56, ry - 36, 6);
}

/** Un dorso de carta (rojo con rombos) en el rectángulo dado, sin contorno. */
function cardBack(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  c.rect(x, y, w, h, 'velvet_2');
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const u = (xx - x + yy - y) % 4;
      const v = (xx - x - (yy - y) + 40) % 4;
      if (u === 0 || v === 0) c.set(xx, yy, 'velvet_1');
    }
  }
  c.hline(x, y, w, 'velvet_3');
}

/**
 * El zapato: caja de madera vista desde arriba, con el mazo adentro (se ve el dorso de la carta de
 * arriba por la ventana) y la boca a la izquierda, por donde asoma la próxima carta.
 */
function drawShoe(c: PixelCanvas): void {
  const { x, y, w, h } = BLACKJACK_SHOE;
  c.ditherOver(x + 3, y + h - 1, w, 4, 'felt_1', 10);
  c.rect(x, y, w, h, 'ink');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'fur_orange_1');
  c.hline(x + 1, y + 1, w - 2, 'gold_3');
  c.hline(x + 1, y + 2, w - 2, 'gold_2');
  c.vline(x + 1, y + 2, h - 3, 'gold_2');
  c.hline(x + 1, y + h - 2, w - 2, 'velvet_1');
  c.vline(x + w - 2, y + 2, h - 3, 'velvet_1');
  // La ventana con el mazo: el dorso de arriba y, abajo, el canto crema de las cartas.
  c.rect(x + 9, y + 5, w - 14, h - 10, 'ink');
  cardBack(c, x + 10, y + 6, w - 16, h - 15);
  for (let i = 0; i < 3; i++) c.hline(x + 10, y + h - 9 + i, w - 16, i === 1 ? 'grey_2' : 'cream');
  // La boca: una rampa oscura con la próxima carta que asoma.
  c.rect(x - 1, y + 7, 10, h - 14, 'ink');
  c.rect(x, y + 8, 8, h - 16, 'night_1');
  cardBack(c, x - 3, y + 9, 7, h - 18);
  c.vline(x - 4, y + 9, h - 18, 'ink');
  c.hline(x - 3, y + h - 9, 7, 'ink');
  c.hline(x - 3, y + 8, 7, 'ink');
  // Remaches dorados en las esquinas.
  for (const [rx, ry] of [
    [x + 3, y + 4],
    [x + w - 4, y + 4],
    [x + 3, y + h - 4],
    [x + w - 4, y + h - 4],
  ] as const) {
    c.set(rx, ry, 'gold_4');
  }
}

/** La bandeja de las cartas usadas: una pila de dorsos un poco desparejos, en una caja oscura. */
function drawDiscard(c: PixelCanvas): void {
  const { x, y, w, h } = BLACKJACK_DISCARD;
  c.ditherOver(x + 3, y + h - 1, w, 4, 'felt_1', 10);
  c.rect(x, y, w, h, 'ink');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'night_2');
  c.hline(x + 1, y + 1, w - 2, 'night_3');
  c.rect(x + 3, y + 3, w - 6, h - 6, 'night_1');
  for (const [dx, dy] of [
    [1, 2],
    [-1, 1],
    [0, 0],
  ] as const) {
    const cx = x + 6 + dx;
    const cy = y + 5 + dy;
    c.rect(cx - 1, cy - 1, w - 10, h - 10, 'ink');
    cardBack(c, cx, cy, w - 12, h - 12);
  }
  c.hline(x + 1, y + h - 2, w - 2, 'night_1');
}

/** Donde la casa pone sus cartas: una línea fina de tiza (como las marcas de un tapete de verdad). */
function drawDealerMark(c: PixelCanvas): void {
  const y = 98;
  for (let x = 190; x < 327; x++) if (x % 4 < 2) c.set(x, y, 'felt_3');
}

/** El círculo de la apuesta: anillo dorado con brillo arriba a la izquierda y el centro un poco más oscuro. */
function drawCircle(c: PixelCanvas): void {
  const { x, y, rx, ry } = BET_CIRCLE;
  c.ditherEllipse(x + 1, y + 2, rx + 1, ry + 1, 'felt_1', 9);
  c.ellipse(x, y, rx + 0.5, ry + 0.5, 'ink');
  for (let py = Math.floor(y - ry); py <= y + ry; py++) {
    for (let px = Math.floor(x - rx); px <= x + rx; px++) {
      const nx = (px + 0.5 - x) / rx;
      const ny = (py + 0.5 - y) / ry;
      const d = Math.hypot(nx, ny);
      if (d > 0.97) continue;
      const lit = nx + ny < -0.4;
      if (d > 0.8) c.set(px, py, lit ? 'gold_4' : ny > 0.3 ? 'gold_2' : 'gold_3');
      else if (d > 0.72) c.set(px, py, 'ink');
      else c.set(px, py, (px + py) % 2 === 0 ? 'felt_1' : 'felt_2');
    }
  }
}

export const blackjackTableBackground = defineBackground({
  id: 'bg_blackjack_table',
  size: [W, H],
  transparent: true,
  draw: (c) => {
    drawRail(c);
    drawFelt(c);
    drawDealerMark(c);
    drawShoe(c);
    drawDiscard(c);
    drawCircle(c);
  },
});
