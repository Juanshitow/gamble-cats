/**
 * La mesa de Blackjack (`bg_blackjack_table`, 516×284), vista en primera persona: sentado a la mesa,
 * con el Crupier enfrente (va suelto: art/sprites/blackjackDealer.ts).
 *
 * De arriba hacia abajo: el techo con la araña y dos focos, la pared de terciopelo con su dibujo, las
 * columnas de madera con apliques encendidos, las cortinas recogidas a los costados y el zócalo; la
 * mesa de media luna con el zapato (a tu derecha), la bandeja de las cartas usadas (a tu izquierda),
 * el tapete con el halo del foco, las dos líneas doradas de las frases, el círculo de la apuesta y la
 * baranda de madera con lamparitas. Alrededor, el marco con canto dorado (las bombitas van sueltas).
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import {
  BET_CIRCLE,
  BLACKJACK_DISCARD,
  BLACKJACK_FELT,
  BLACKJACK_SHOE,
  BLACKJACK_TABLE,
  FELT_LINES,
  insideTable,
} from './blackjackLayout.ts';

const { w: W, h: H, rim: RIM, r: R } = BLACKJACK_TABLE;
const F = BLACKJACK_FELT;
/** Donde termina el techo (la moldura) y empieza el zócalo de madera. */
const CEILING = 30;
const WAINSCOT = 114;
/** Las columnas de madera (su centro) y las cortinas (ancho arriba). */
const PILLARS = [76, 166, 350, 440] as const;
const CURTAIN_W = 46;

/** ¿(x, y) cae dentro del rectángulo redondeado? */
function inRound(x: number, y: number, x0: number, y0: number, w: number, h: number, r: number) {
  if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
  const cx = Math.min(Math.max(x + 0.5, x0 + r), x0 + w - r);
  const cy = Math.min(Math.max(y + 0.5, y0 + r), y0 + h - r);
  return Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r;
}

/** Qué tan adentro del marco está un punto: -1 afuera, 0..RIM-1 en la baranda, RIM adentro. */
function frameDepth(x: number, y: number): number {
  if (!inRound(x, y, 0, 0, W, H, R)) return -1;
  let k = 0;
  while (k < RIM && inRound(x, y, k + 1, k + 1, W - 2 * k - 2, H - 2 * k - 2, R - k - 1)) k++;
  return k;
}

/** Un píxel tramado: pinta `color` según el patrón (`level` 0..16, como `dither`). */
function dot(c: PixelCanvas, x: number, y: number, color: PaletteName, level: number): void {
  c.ditherOver(x, y, 1, 1, color, level);
}

function inEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean {
  const ex = (x + 0.5 - cx) / rx;
  const ey = (y + 0.5 - cy) / ry;
  return ex * ex + ey * ey <= 1;
}

// ---- El salón ----------------------------------------------------------------------------------

function drawCeiling(c: PixelCanvas): void {
  c.rect(0, 0, W, CEILING, 'night_1');
  for (let x = 24; x < W; x += 48) c.vline(x, 0, CEILING - 4, 'night_2');
  // El brillo de la araña en el techo.
  for (let y = 0; y < CEILING; y++)
    for (let x = 200; x < 316; x++) {
      if (inEllipse(x, y, 258, 18, 56, 16)) dot(c, x, y, 'night_3', 3);
      if (inEllipse(x, y, 258, 18, 30, 10)) dot(c, x, y, 'gold_1', 4);
    }
  // La moldura.
  c.hline(0, CEILING - 4, W, 'gold_1');
  c.hline(0, CEILING - 3, W, 'gold_3');
  c.hline(0, CEILING - 2, W, 'gold_2');
  c.hline(0, CEILING - 1, W, 'ink');
  for (let x = 4; x < W; x += 8) c.set(x, CEILING - 2, 'gold_1');
}

/** La araña, colgando sobre la cabeza del Crupier. */
function drawChandelier(c: PixelCanvas): void {
  const cx = 258;
  c.vline(cx, 0, 13, 'gold_2');
  c.vline(cx + 1, 0, 13, 'gold_1');
  c.rect(cx - 3, 12, 8, 3, 'gold_2');
  c.hline(cx - 3, 12, 8, 'gold_3');
  // Los brazos: una curva que sube a las puntas, con una vela en cada una.
  for (let dx = -22; dx <= 22; dx++) {
    const y = 20 - Math.round((dx * dx) / 160);
    c.set(cx + dx, y, 'gold_2');
    c.set(cx + dx, y + 1, 'gold_1');
  }
  for (const dx of [-22, -11, 0, 11, 22]) {
    const y = 20 - Math.round((dx * dx) / 160);
    c.rect(cx + dx - 1, y - 2, 3, 2, 'gold_3');
    c.rect(cx + dx, y - 6, 1, 4, 'cream');
    c.set(cx + dx, y - 7, 'gold_4');
    c.set(cx + dx, y - 8, 'white');
    // Las caireles: gotitas que cuelgan.
    c.set(cx + dx, y + 2, 'gold_4');
    c.set(cx + dx, y + 3, 'white');
    c.set(cx + dx, y + 4, dx === 0 ? 'gold_4' : 'pastel_blue');
  }
  c.rect(cx - 1, 21, 3, 4, 'gold_2');
  c.set(cx, 25, 'gold_4');
  c.set(cx, 26, 'white');
  c.set(cx, 27, 'pastel_blue');
}

/** Un foco del techo, con su luz que baja tramada por la pared. */
function drawCeilingSpot(c: PixelCanvas, cx: number): void {
  for (let y = CEILING; y < WAINSCOT; y++) {
    const half = 6 + (y - CEILING) * 0.42;
    for (let x = Math.floor(cx - half); x <= cx + half; x++) {
      const t = Math.abs(x + 0.5 - cx) / half;
      dot(c, x, y, 'velvet_3', t < 0.55 ? 3 : 1);
    }
  }
  c.rect(cx - 5, CEILING - 6, 11, 3, 'gold_2');
  c.hline(cx - 4, CEILING - 3, 9, 'gold_4');
  c.hline(cx - 3, CEILING - 2, 7, 'white');
}

/** El terciopelo con su dibujo (una flor de lis chiquita, en filas corridas). */
const DAMASK = ['...#...', '..###..', '.#.#.#.', '###.###', '.#.#.#.', '..###..', '...#...'];

function drawWall(c: PixelCanvas): void {
  c.rect(0, CEILING, W, WAINSCOT - CEILING, 'velvet_2');
  for (let row = 0, y = CEILING + 4; y < WAINSCOT; row++, y += 14) {
    for (let x = (row % 2) * 10 - 4; x < W; x += 20) {
      DAMASK.forEach((line, dy) =>
        [...line].forEach((ch, dx) => {
          if (ch === '#') c.set(x + dx, y + dy, 'velvet_1');
        }),
      );
    }
  }
  // La luz detrás del Crupier y la sombra bajo la moldura.
  for (let y = CEILING; y < WAINSCOT; y++)
    for (let x = 140; x < 376; x++) {
      if (inEllipse(x, y, 258, 74, 112, 52)) dot(c, x, y, 'velvet_3', 2);
      if (inEllipse(x, y, 258, 70, 70, 36)) dot(c, x, y, 'velvet_3', 4);
    }
  c.ditherOver(0, CEILING, W, 5, 'velvet_1', 9);
  c.ditherOver(0, CEILING + 5, W, 3, 'velvet_1', 4);
}

/** Una columna de madera con su aplique encendido. */
function drawPillar(c: PixelCanvas, cx: number): void {
  const x = cx - 7;
  c.rect(x, CEILING, 14, WAINSCOT - CEILING, 'gold_1');
  c.vline(x, CEILING, WAINSCOT - CEILING, 'ink');
  c.vline(x + 13, CEILING, WAINSCOT - CEILING, 'ink');
  c.vline(x + 1, CEILING, WAINSCOT - CEILING, 'fur_orange_1');
  c.vline(x + 2, CEILING, WAINSCOT - CEILING, 'gold_2');
  c.vline(x + 12, CEILING, WAINSCOT - CEILING, 'velvet_1');
  // Las acanaladuras.
  for (const dx of [5, 8]) c.vline(x + dx, CEILING + 8, WAINSCOT - CEILING - 14, 'velvet_1');
  // El capitel.
  c.rect(x - 2, CEILING, 18, 5, 'gold_2');
  c.hline(x - 2, CEILING, 18, 'gold_3');
  c.hline(x - 2, CEILING + 5, 18, 'ink');
  // El aplique: una placa, un brazo y la vela con su resplandor.
  const ly = 60;
  for (let y = ly - 16; y < ly + 10; y++)
    for (let xx = cx - 16; xx <= cx + 16; xx++) {
      if (inEllipse(xx, y, cx, ly - 6, 15, 13)) dot(c, xx, y, 'gold_3', 2);
      if (inEllipse(xx, y, cx, ly - 6, 8, 7)) dot(c, xx, y, 'gold_4', 3);
    }
  c.rect(cx - 2, ly, 5, 9, 'gold_2');
  c.set(cx, ly + 4, 'gold_4');
  c.rect(cx - 4, ly - 2, 9, 2, 'gold_3');
  c.hline(cx - 4, ly, 9, 'gold_1');
  c.rect(cx - 1, ly - 7, 3, 5, 'cream');
  c.set(cx, ly - 8, 'gold_4');
  c.set(cx, ly - 9, 'gold_4');
  c.set(cx, ly - 10, 'white');
}

/** Ancho de la cortina a cada altura: recogida con un cordón dorado. */
function curtainWidth(y: number): number {
  const tie = 104;
  if (y < tie) return Math.round(CURTAIN_W - ((y - CEILING) / (tie - CEILING)) ** 1.6 * 22);
  return Math.round(24 + Math.min(1, (y - tie) / 30) * 12);
}

function drawCurtains(c: PixelCanvas): void {
  for (let y = CEILING; y < H; y++) {
    const cw = curtainWidth(y);
    for (let i = 0; i < cw; i++) {
      // Los pliegues: se van juntando hacia el cordón.
      const fold = Math.floor((i * 46) / cw) % 9;
      const color: PaletteName =
        fold === 0 ? 'velvet_1' : fold < 3 ? 'velvet_3' : fold === 8 ? 'velvet_1' : 'velvet_2';
      c.set(i, y, color);
      c.set(W - 1 - i, y, color);
    }
    c.set(cw, y, 'ink');
    c.set(W - 1 - cw, y, 'ink');
  }
  for (const side of [0, 1]) {
    const tie = 104;
    const cw = curtainWidth(tie);
    for (let i = 0; i <= cw + 1; i++) {
      const x = side === 0 ? i : W - 1 - i;
      c.set(x, tie - 1, 'gold_1');
      c.set(x, tie, i % 2 === 0 ? 'gold_3' : 'gold_4');
      c.set(x, tie + 1, 'gold_2');
      c.set(x, tie + 2, 'ink');
    }
    // La borla.
    const bx = side === 0 ? cw - 2 : W - 1 - cw - 2;
    c.rect(bx, tie + 2, 5, 3, 'gold_3');
    c.rect(bx + 1, tie + 5, 3, 7, 'gold_2');
    c.vline(bx + 2, tie + 5, 7, 'gold_4');
    c.hline(bx, tie + 12, 5, 'gold_1');
  }
}

/** El zócalo de madera, con su moldura y sus paneles. */
function drawWainscot(c: PixelCanvas): void {
  c.rect(0, WAINSCOT, W, F.edge - WAINSCOT, 'gold_1');
  c.hline(0, WAINSCOT - 2, W, 'ink');
  c.hline(0, WAINSCOT - 1, W, 'gold_3');
  c.hline(0, WAINSCOT, W, 'gold_2');
  c.hline(0, WAINSCOT + 1, W, 'fur_orange_1');
  c.hline(0, WAINSCOT + 2, W, 'ink');
  for (let x = 6; x < W; x += 40) {
    const y = WAINSCOT + 7;
    const h = F.edge - y - 6;
    c.rect(x, y, 32, h, 'velvet_1');
    c.hline(x, y, 32, 'ink');
    c.vline(x, y, h, 'ink');
    c.hline(x, y + h, 33, 'fur_orange_1');
    c.vline(x + 32, y, h + 1, 'fur_orange_1');
    c.rect(x + 3, y + 3, 26, h - 5, 'gold_1');
  }
}

// ---- La mesa -----------------------------------------------------------------------------------

/** Cuántos píxeles afuera del tapete está un punto (0 = el borde; hasta `rail` = la baranda). */
function railDepth(x: number, y: number): number {
  for (let k = 0; k <= F.rail; k++) {
    if (inEllipse(x, y, F.cx, F.edge, F.rx + k, F.ry + k)) return k;
  }
  return F.rail + 1;
}

function drawTable(c: PixelCanvas): void {
  // El canto de madera del lado de la casa.
  c.hline(0, F.edge - 4, W, 'ink');
  c.hline(0, F.edge - 3, W, 'fur_orange_1');
  c.hline(0, F.edge - 2, W, 'gold_2');
  c.hline(0, F.edge - 1, W, 'gold_1');
  for (let y = F.edge; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (insideTable(x, y)) {
        c.set(x, y, 'felt_2');
        // Sombra del canto, halo del foco y el borde más oscuro junto a la baranda.
        if (y < F.edge + 8) dot(c, x, y, 'felt_1', 12 - (y - F.edge) * 1.5);
        if (inEllipse(x, y, F.cx, 204, 178, 58)) dot(c, x, y, 'felt_3', 3);
        if (inEllipse(x, y, F.cx, 204, 112, 36)) dot(c, x, y, 'felt_3', 5);
        if (!insideTable(x, y, 4)) dot(c, x, y, 'felt_1', 8);
        continue;
      }
      const k = railDepth(x, y);
      if (k <= F.rail) {
        const color: PaletteName =
          k === 0
            ? 'ink'
            : k === 1
              ? 'gold_1'
              : k < 4
                ? 'fur_orange_2'
                : k < 7
                  ? 'fur_orange_1'
                  : k < 11
                    ? 'gold_1'
                    : k < F.rail
                      ? 'velvet_1'
                      : 'ink';
        c.set(x, y, color);
        continue;
      }
      // El piso alfombrado, afuera de la mesa.
      c.set(x, y, 'velvet_1');
      if ((x + y) % 6 === 0 || (x - y) % 6 === 0) c.set(x, y, 'night_1');
    }
  }
  // Las lamparitas de la baranda.
  for (let i = 1; i < 14; i++) {
    const a = Math.PI * (i / 14);
    const x = Math.round(F.cx - Math.cos(a) * (F.rx + 6));
    const y = Math.round(F.edge + Math.sin(a) * (F.ry + 6));
    if (y >= H - RIM - 1) continue;
    c.rect(x - 1, y - 1, 3, 3, 'gold_2');
    c.set(x, y, 'gold_4');
    c.set(x, y - 1, 'white');
  }
  drawFeltPrint(c);
}

/** Las dos líneas doradas de las frases (cerradas a los costados) y el círculo de la apuesta. */
function drawFeltPrint(c: PixelCanvas): void {
  const [top, bottom] = FELT_LINES.lines;
  const half = FELT_LINES.half;
  const lift = (dx: number): number => Math.round((dx * dx) / FELT_LINES.curve);
  for (let dx = -half; dx <= half; dx++) {
    c.set(F.cx + dx, top - lift(dx), 'gold_2');
    c.set(F.cx + dx, bottom - lift(dx), 'gold_2');
  }
  for (const dx of [-half, half]) {
    const y0 = top - lift(dx);
    c.vline(F.cx + dx, y0, bottom - top + 1, 'gold_2');
    c.set(F.cx + dx + (dx < 0 ? -2 : 2), y0 + (bottom - top) / 2, 'gold_3');
  }
  const { x: bx, y: by, rx, ry } = BET_CIRCLE;
  for (let y = by - ry - 1; y <= by + ry + 1; y++)
    for (let x = bx - rx - 1; x <= bx + rx + 1; x++) {
      const outer = inEllipse(x, y, bx, by, rx, ry);
      const inner = inEllipse(x, y, bx, by, rx - 2, ry - 1.5);
      if (outer && !inner) c.set(x, y, y < by ? 'gold_3' : 'gold_2');
      else if (inner && !inEllipse(x, y, bx, by, rx - 3, ry - 2.5)) dot(c, x, y, 'felt_1', 8);
    }
  c.hline(bx - 4, by - ry, 9, 'gold_4');
}

/** Una carta de dorso, chiquita (en el zapato y en la bandeja). */
function cardBack(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  c.rect(x, y, w, h, 'cream');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'velvet_2');
  for (let yy = y + 2; yy < y + h - 2; yy++)
    for (let xx = x + 2; xx < x + w - 2; xx++) if ((xx + yy) % 3 === 0) c.set(xx, yy, 'velvet_3');
}

/** El zapato, a tu derecha: caja de madera inclinada, con la próxima carta asomando por la boca. */
function drawShoe(c: PixelCanvas): void {
  const { x, y, w, h } = BLACKJACK_SHOE;
  // Sombra en el tapete.
  c.ditherOver(x + 2, y + h, w - 2, 3, 'felt_1', 12);
  // La cara de arriba (inclinada hacia atrás) con la ventanita que deja ver las cartas.
  for (let i = 0; i < 12; i++) {
    const sx = x + 10 - Math.round(i / 2);
    c.hline(sx, y + i, w - 10, i < 2 ? 'gold_2' : 'fur_orange_1');
    c.set(sx, y + i, 'ink');
    c.set(sx + w - 11, y + i, 'ink');
  }
  c.hline(x + 10, y, w - 10, 'ink');
  cardBack(c, x + 18, y + 3, 26, 7);
  for (let i = 0; i < 26; i += 2) c.set(x + 18 + i, y + 10, 'rare_common');
  // El frente.
  c.rect(x + 4, y + 12, w - 4, h - 12, 'gold_1');
  c.hline(x + 4, y + 12, w - 4, 'gold_3');
  c.hline(x + 4, y + 13, w - 4, 'gold_2');
  c.rect(x + 4, y + h - 1, w - 4, 1, 'ink');
  c.vline(x + w - 1, y + 12, h - 12, 'ink');
  c.vline(x + w - 2, y + 14, h - 15, 'velvet_1');
  c.rect(x + 12, y + 18, w - 20, h - 24, 'velvet_1');
  c.rect(x + 13, y + 19, w - 22, h - 26, 'gold_1');
  for (const [rx, ry] of [
    [x + 7, y + 16],
    [x + w - 5, y + 16],
    [x + 7, y + h - 4],
    [x + w - 5, y + h - 4],
  ] as const)
    c.set(rx, ry, 'gold_3');
  // La boca, del lado del Crupier: oscura, con la carta asomando.
  c.rect(x, y + 14, 6, h - 15, 'ink');
  c.vline(x + 4, y + 12, h - 12, 'fur_orange_1');
  cardBack(c, x - 3, y + 20, 9, 12);
  c.vline(x - 4, y + 20, 12, 'ink');
}

/** La bandeja de las usadas, a tu izquierda: el respaldo, unas cartas de dorso y el frente bajo. */
function drawDiscard(c: PixelCanvas): void {
  const { x, y, w, h } = BLACKJACK_DISCARD;
  c.ditherOver(x + 2, y + h, w - 2, 3, 'felt_1', 12);
  c.rect(x + 3, y, w - 6, 18, 'gold_1');
  c.hline(x + 3, y, w - 6, 'ink');
  c.vline(x + 3, y, 18, 'ink');
  c.vline(x + w - 4, y, 18, 'ink');
  c.hline(x + 4, y + 1, w - 8, 'fur_orange_1');
  for (const [dx, dy] of [
    [6, 5],
    [10, 7],
    [15, 6],
  ] as const)
    cardBack(c, x + dx, y + dy, 20, 14);
  c.rect(x, y + 18, w, h - 18, 'gold_1');
  c.hline(x, y + 18, w, 'ink');
  c.hline(x, y + 19, w, 'gold_3');
  c.hline(x, y + 20, w, 'gold_2');
  c.hline(x, y + h - 1, w, 'ink');
  c.vline(x, y + 18, h - 18, 'ink');
  c.vline(x + w - 1, y + 18, h - 18, 'ink');
  c.vline(x + 1, y + 21, h - 22, 'fur_orange_1');
  c.rect(x + 6, y + 24, w - 12, h - 28, 'velvet_1');
  c.rect(x + 7, y + 25, w - 14, h - 30, 'gold_1');
}

// ---- El marco ----------------------------------------------------------------------------------

function drawFrame(c: PixelCanvas): void {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = frameDepth(x, y);
      if (k < 0) {
        c.set(x, y, null);
        continue;
      }
      if (k >= RIM) continue;
      const top = y < H / 2;
      const color: PaletteName =
        k === 0
          ? 'ink'
          : k === 1
            ? 'gold_3'
            : k === 2
              ? top
                ? 'gold_4'
                : 'gold_2'
              : k === 3
                ? 'gold_1'
                : k < 8
                  ? top
                    ? k === 4
                      ? 'velvet_3'
                      : 'velvet_2'
                    : k === 7
                      ? 'velvet_1'
                      : 'velvet_2'
                  : k === 8
                    ? 'gold_2'
                    : 'ink';
      c.set(x, y, color);
    }
  }
}

export const blackjackTableBackground = defineBackground({
  id: 'bg_blackjack_table',
  size: [W, H],
  transparent: true,
  draw(c) {
    drawCeiling(c);
    drawWall(c);
    drawCeilingSpot(c, 130);
    drawCeilingSpot(c, 386);
    for (const x of PILLARS) drawPillar(c, x);
    drawWainscot(c);
    drawCurtains(c);
    drawChandelier(c);
    drawTable(c);
    drawDiscard(c);
    drawShoe(c);
    drawFrame(c);
  },
});
