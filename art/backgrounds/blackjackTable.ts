/**
 * La mesa de Blackjack (`bg_blackjack_table`, 516×284), vista en primera persona: sentado a la mesa,
 * con el Crupier enfrente (va suelto: art/sprites/blackjackDealer.ts).
 *
 * Es un rincón de la Sala VIP. De arriba hacia abajo: la cenefa, el papel tapiz de abanicos con dos carteles de neón
 * (cabezas de gato con una pica y un corazón), las columnas con capitel de gato, las cortinas recogidas y el zócalo; en
 * el medio, detrás del Crupier, un arco déco con rayos y su tubo de neón, que despega el pelaje negro de la pared.
 * Abajo, la mesa de media luna con el zapato (a tu derecha), la bandeja de las cartas usadas (a tu izquierda), el tapete
 * con los rayos del foco, las dos líneas doradas de las frases, el círculo de la apuesta (con orejas) y la baranda de
 * terciopelo. Alrededor, el mismo marco de las otras mesas (las bombitas van sueltas).
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND } from '../sprites/dsl.ts';
import { catMark } from '../sprites/objectKit.ts';
import {
  BET_CIRCLE,
  BLACKJACK_DISCARD,
  BLACKJACK_FELT,
  BLACKJACK_SHOE,
  BLACKJACK_TABLE,
  FELT_LINES,
  insideTable,
} from './blackjackLayout.ts';
import { SCREEN } from './casinoLayout.ts';
import { drawColumn, drawCurtain, drawFanWallpaper, drawSwags, type FanTones } from './deco.ts';
import { darkenFelt, GREEN_LIGHT, pathDistance, PINK_LIGHT, relight, type Path } from './light.ts';
import { neonCat, RED_FANS } from './lounge.ts';
import { feltTable, mod } from './pieces.ts';

const { w: W, h: H, rim: RIM, r: R } = BLACKJACK_TABLE;
const F = BLACKJACK_FELT;
/** Donde empieza el zócalo, y el borde de la mesa del lado de la casa. */
const WAINSCOT = 112;
const EDGE = F.edge - 4;
/** El arco de atrás del Crupier: centro, media anchura, y hasta dónde sube y baja la curva. */
const ARCH = { cx: F.cx, half: 82, top: 17, spring: 72 } as const;
/** Las columnas, a los costados del arco (su borde izquierdo y su ancho). */
const COLUMNS = { xs: [151, 349], w: 16 } as const;
/** Los carteles de neón, entre las cortinas y las columnas. */
const SIGNS = { xs: [104, 412], y: 72, size: 21 } as const;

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

function inEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean {
  const ex = (x + 0.5 - cx) / rx;
  const ey = (y + 0.5 - cy) / ry;
  return ex * ex + ey * ey <= 1;
}

// ---- El salón ----------------------------------------------------------------------------------

/** Dibuja algo pensado para la pantalla entera y lo trae centrado (`dy`: cuánto lo baja). */
function fromScreen(c: PixelCanvas, draw: (screen: PixelCanvas) => void, dy = 0): void {
  const screen = new PixelCanvas(SCREEN.width, H);
  draw(screen);
  const shift = SCREEN.width / 2 - F.cx;
  c.forEach((x, y) => {
    const color = screen.get(x + shift, y - dy);
    if (color !== null) c.set(x, y, color);
  });
}

/** Papel tapiz de abanicos, los carteles de neón y el zócalo de paneles escalonados. */
function drawWall(c: PixelCanvas): void {
  fromScreen(c, (s) => drawFanWallpaper(s, 0, WAINSCOT, RED_FANS));
  neonCat(c, SIGNS.xs[0], SIGNS.y, 'spade', SIGNS.size);
  neonCat(c, SIGNS.xs[1], SIGNS.y, 'heart', SIGNS.size);
  const trim: readonly PaletteName[] = ['ink', 'gold_3', 'gold_2', 'gold_1', 'ink'];
  trim.forEach((color, i) => c.hline(0, WAINSCOT + i, W, color));
  const top = WAINSCOT + trim.length;
  c.rect(0, top, W, EDGE - top, 'night_1');
  for (let i = -10; i < 10; i++) {
    const x = F.cx + i * 26 + 2;
    for (let k = 0; k < 3; k++) {
      const y = top + 3 + k * 3;
      c.vline(x + k * 3, y, EDGE - y, 'velvet_0');
      c.vline(x + 21 - k * 3, y, EDGE - y, 'velvet_0');
      c.hline(x + k * 3, y, 22 - k * 6, 'velvet_0');
    }
  }
}

/** El arco déco: rayos que salen de atrás del Crupier, el marco de oro escalonado y el tubo de neón. */
function drawArch(c: PixelCanvas): void {
  const { cx, half, top, spring } = ARCH;
  const curve = Array.from({ length: 41 }, (_, i) => {
    const a = Math.PI * (1 - i / 40);
    // Una curva con hombros (superelipse), más de los años veinte que un medio círculo.
    const bend = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.78;
    return [cx + bend(Math.cos(a)) * half, spring - bend(Math.sin(a)) * (spring - top)] as const;
  });
  const path: Path = [[cx - half, EDGE + 30], ...curve, [cx + half, EDGE + 30]];
  const field = (x: number, y: number): number => {
    const u = Math.abs(x + 0.5 - cx) / half;
    const v = Math.max(0, spring - y - 0.5) / (spring - top);
    const inside = u ** (1 / 0.39) + v ** (1 / 0.39) <= 1;
    return pathDistance([path], x + 0.5, y + 0.5) * (inside ? 1 : -1);
  };
  const box = [cx - half - 22, 8, cx + half + 22, EDGE] as const;
  const fields = new Map<number, number>();
  const at = (x: number, y: number): number => fields.get(y * W + x) ?? -99;
  const each = (tone: (x: number, y: number, d: number) => PaletteName | null): void => {
    for (let y = box[1]; y < box[3]; y++)
      for (let x = box[0]; x < box[2]; x++) {
        const color = tone(x, y, at(x, y));
        if (color) c.set(x, y, color);
      }
  };
  for (let y = box[1]; y < box[3]; y++)
    for (let x = box[0]; x < box[2]; x++) fields.set(y * W + x, field(x, y));

  // Los rayos, con un hilo de oro entre uno y otro, y la luz que se apaga hacia los bordes.
  const sunY = 84;
  each((x, y, d) => {
    if (d <= 0) return null;
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - sunY];
    const ang = (Math.atan2(dy, dx) / Math.PI) * 14 + 0.5;
    const seam = Math.min(mod(ang, 1), 1 - mod(ang, 1)) * Math.hypot(dx, dy) * 0.224 < 0.5;
    return seam ? 'gold_0' : mod(Math.floor(ang), 2) === 0 ? 'plum_1' : 'night_1';
  });
  relight(c, ...box, PINK_LIGHT, (x, y) =>
    at(x, y) > 0 ? Math.min(2.4, 3.6 - Math.hypot(x - cx, y - sunY) / 27) : 0,
  );
  each((x, _y, d) => {
    if (d > 1.2 || d < -7) return null;
    const lit = x < cx;
    if (d > 0) return 'ink';
    if (d > -1.4) return lit ? 'gold_2' : 'gold_3';
    if (d > -2.4) return 'gold_4';
    if (d > -4) return lit ? 'gold_3' : 'gold_2';
    if (d > -5) return 'gold_1';
    return d > -6 ? 'gold_0' : 'ink';
  });
  relight(c, ...box, PINK_LIGHT, (x, y) => {
    const d = at(x, y);
    if (d > 1.2) return 1.5 * Math.max(0, 1 - Math.abs(d - 4) / 10);
    return d < -7 ? 1.4 * Math.max(0, 1 - (-d - 7) / 13) : 0;
  });
  each((_x, _y, d) =>
    d >= 3 && d < 4
      ? 'rare_mythic'
      : d >= 4 && d < 5
        ? 'pink'
        : d >= 5 && d < 5.7
          ? 'rare_mythic'
          : null,
  );
}

// ---- La mesa -----------------------------------------------------------------------------------

/** Cuántos píxeles afuera del tapete está un punto (0 = el borde; hasta `rail` = la baranda). */
function railDepth(x: number, y: number): number {
  for (let k = 0; k <= F.rail; k++) {
    if (inEllipse(x, y, F.cx, F.edge, F.rx + k, F.ry + k)) return k;
  }
  return F.rail + 1;
}

/** La baranda, del canto hacia el paño: filete de oro y un rollo de terciopelo con el lomo iluminado. */
const RAIL: readonly PaletteName[] = [
  'ink',
  'gold_1',
  'gold_3',
  'gold_2',
  'velvet_1',
  'velvet_2',
  'velvet_3',
  'velvet_3',
  'velvet_2',
  'velvet_2',
  'velvet_1',
  'velvet_0',
  'gold_1',
  'ink',
];
/** La alfombra: los mismos abanicos de la pared, casi a oscuras. */
const CARPET: FanTones = {
  edge: 'velvet_0',
  side: 'plum_1',
  ring: 'plum_1',
  base: 'night_1',
  pearl: 'gold_0',
};

function drawTable(c: PixelCanvas): void {
  fromScreen(c, (s) => {
    const all = new PixelCanvas(s.width, s.height);
    drawFanWallpaper(all, 0, H, CARPET);
    all.forEach((x, y, color) => {
      if (y >= F.edge) s.set(x, y, color);
    });
  });
  // El canto del lado de la casa.
  c.hline(0, EDGE, W, 'ink');
  c.hline(0, EDGE + 1, W, 'gold_3');
  c.hline(0, EDGE + 2, W, 'gold_2');
  c.hline(0, EDGE + 3, W, 'gold_1');
  for (let y = F.edge; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = insideTable(x, y) ? -1 : railDepth(x, y);
      if (k < 0) c.set(x, y, 'felt_2');
      else if (k <= F.rail) c.set(x, y, RAIL[k] ?? 'ink');
    }
  }
  drawFeltLight(c);
  // Las tachas de la baranda: cabecitas de gato de oro.
  for (let i = 1; i < 14; i++) {
    const a = Math.PI * (i / 14);
    const x = Math.round(F.cx - Math.cos(a) * (F.rx + 7.5));
    const y = Math.round(F.edge + Math.sin(a) * (F.ry + 7.5));
    if (y >= H - RIM - 4) continue;
    c.stamp(catMark(5, 'U'), STD_LEGEND, x - 2, y - 1);
    c.stamp(catMark(5, 'l'), STD_LEGEND, x - 2, y - 2);
  }
  drawFeltPrint(c);
}

/** El foco sobre el paño: un óvalo claro con rayos déco, el hilo bordado y la sombra de la baranda. */
function drawFeltLight(c: PixelCanvas): void {
  const [cx, cy, rx, ry] = [F.cx, 200, 172, 52];
  relight(
    c,
    0,
    F.edge,
    W,
    H,
    GREEN_LIGHT,
    (x, y) => {
      if (!insideTable(x, y)) return 0;
      const [dx, dy] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
      const d = Math.hypot(dx, dy);
      const ray = mod(Math.floor((Math.atan2(dy, dx) / Math.PI) * 14 + 0.5), 2) === 0;
      return d < 1 || (ray && d < 1.16) ? 1 : 0;
    },
    0,
  );
  for (let y = F.edge; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!insideTable(x, y)) continue;
      if (!insideTable(x, y, 4) || y < F.edge + 4) darkenFelt(c, x, y);
      else if (insideTable(x, y, 9) && !insideTable(x, y, 10.3) && y > F.edge + 9)
        c.set(x, y, 'felt_1');
    }
  // La sombra del zapato, de la bandeja y del Crupier.
  const { x: sx, y: sy, w: sw, h: sh } = BLACKJACK_SHOE;
  const { x: ux, w: uw } = BLACKJACK_DISCARD;
  for (const [x, w] of [
    [sx + 1, sw + 2],
    [ux + 1, uw + 2],
    [F.cx - 48, 96],
  ] as const)
    for (let y = sy + sh; y < sy + sh + 5; y++)
      for (let i = y - sy - sh; i < w - (y - sy - sh); i++) darkenFelt(c, x + i, y);
}

/** Las dos líneas doradas de las frases (con un gato en cada punta) y el círculo de la apuesta. */
function drawFeltPrint(c: PixelCanvas): void {
  const [top, bottom] = FELT_LINES.lines;
  const half = FELT_LINES.half;
  const lift = (dx: number): number => Math.round((dx * dx) / FELT_LINES.curve);
  for (let dx = -half; dx <= half; dx++) {
    c.set(F.cx + dx, top - lift(dx), 'gold_3');
    c.set(F.cx + dx, bottom - lift(dx), 'gold_2');
    // Una cinta de paño más oscuro: sobre ella las frases se leen mejor.
    c.vline(F.cx + dx, top + 1 - lift(dx), bottom - top - 1, 'felt_1');
  }
  for (const dx of [-half, half]) {
    const y0 = top - lift(dx);
    c.vline(F.cx + dx, y0, bottom - top + 1, 'gold_2');
    const my = y0 + (bottom - top) / 2;
    for (let i = -4; i <= 4; i++) {
      const r = 4 - Math.abs(i);
      c.hline(
        F.cx + dx - r - 1,
        my + i,
        r * 2 + 3,
        r === 0 || Math.abs(i) === 4 ? 'gold_2' : 'felt_1',
      );
      c.set(F.cx + dx - r - 1, my + i, 'gold_3');
      c.set(F.cx + dx + r + 1, my + i, 'gold_2');
    }
    c.stamp(catMark(5, 'y'), STD_LEGEND, F.cx + dx - 2, my - 2);
  }
  drawBetCircle(c);
}

/** El círculo de la apuesta: un aro de oro con orejas, sobre un paño más oscuro. */
function drawBetCircle(c: PixelCanvas): void {
  const { x: bx, y: by, rx, ry } = BET_CIRCLE;
  for (const side of [-1, 1] as const)
    for (let i = 0; i < 6; i++) {
      // Las orejas, paradas en el aro.
      const x = bx + side * (rx - 5);
      const y = by - ry - 3 + i;
      for (let k = 0; k <= i; k++) {
        const edge = k === 0 || k === i;
        c.set(x - side * k, y, edge ? (side < 0 ? 'gold_4' : 'gold_3') : 'felt_1');
      }
    }
  for (let y = by - ry - 1; y <= by + ry + 1; y++)
    for (let x = bx - rx - 1; x <= bx + rx + 1; x++) {
      if (!inEllipse(x, y, bx, by, rx, ry)) continue;
      if (inEllipse(x, y, bx, by, rx - 2, ry - 1.5)) c.set(x, y, 'felt_1');
      else c.set(x, y, y < by - 3 ? 'gold_4' : y < by + 3 ? 'gold_3' : 'gold_2');
    }
  c.set(bx - 1, by + ry - 1, 'gold_1');
}

/** Una carta de dorso, chiquita (en el zapato y en la bandeja): filete de oro y la cabeza de gato. */
function cardBack(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  c.rect(x - 1, y - 1, w + 2, h + 2, 'ink');
  c.rect(x, y, w, h, 'cream');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'velvet_2');
  c.hline(x + 1, y + 1, w - 2, 'velvet_3');
  c.hline(x + 1, y + h - 2, w - 2, 'velvet_1');
  if (w >= 9 && h >= 7)
    c.stamp(catMark(5, 'y'), STD_LEGEND, x + Math.floor(w / 2) - 2, y + Math.floor(h / 2) - 2);
}

/** Madera lustrada con filete de oro arriba y una cabeza de gato en el medio: la de la caja de fichas. */
function woodFront(c: PixelCanvas, x: number, y: number, w: number, h: number): void {
  c.rect(x, y, w, h, 'ink');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'fur_orange_1');
  c.hline(x + 1, y + 1, w - 2, 'gold_3');
  c.hline(x + 2, y + 1, 8, 'gold_4');
  c.hline(x + 1, y + 2, w - 2, 'gold_2');
  c.hline(x + 1, y + 4, w - 2, 'fur_orange_2');
  c.vline(x + 1, y + 3, h - 6, 'fur_orange_2');
  c.rect(x + 1, y + h - 6, w - 2, 3, 'fur_orange_0');
  c.vline(x + w - 2, y + 3, h - 6, 'fur_orange_0');
  c.hline(x + 1, y + h - 3, w - 2, 'gold_1');
  c.hline(x + 1, y + h - 2, w - 2, 'velvet_1');
  const cx = x + Math.floor(w / 2);
  const cy = y + Math.floor(h / 2);
  c.stamp(catMark(6, 'U'), STD_LEGEND, cx - 2, cy - 1);
  c.stamp(catMark(6, 'l'), STD_LEGEND, cx - 3, cy - 2);
}

/** El zapato, a tu derecha: caja de madera inclinada, con la próxima carta asomando por la boca. */
function drawShoe(c: PixelCanvas): void {
  const { x, y, w, h } = BLACKJACK_SHOE;
  // La cara de arriba, inclinada hacia atrás, con la ventanita que deja ver las cartas.
  for (let i = 0; i < 13; i++) {
    const sx = x + 10 - Math.round(i / 2);
    c.hline(sx, y + i, w - 10, i < 2 ? 'fur_orange_2' : i < 10 ? 'fur_orange_1' : 'fur_orange_0');
    c.set(sx, y + i, 'ink');
    c.set(sx + 1, y + i, 'fur_orange_2');
    c.set(sx + w - 11, y + i, 'ink');
  }
  c.hline(x + 10, y, w - 10, 'ink');
  cardBack(c, x + 17, y + 3, 26, 7);
  woodFront(c, x + 4, y + 12, w - 4, h - 12);
  // La boca, del lado del Crupier: oscura, con la carta asomando.
  c.rect(x, y + 14, 6, h - 15, 'ink');
  c.vline(x + 5, y + 13, h - 14, 'gold_2');
  cardBack(c, x - 4, y + 19, 9, 13);
}

/** La bandeja de las usadas, a tu izquierda: el respaldo, unas cartas de dorso y el frente bajo. */
function drawDiscard(c: PixelCanvas): void {
  const { x, y, w, h } = BLACKJACK_DISCARD;
  c.rect(x + 3, y, w - 6, 19, 'ink');
  c.rect(x + 4, y + 1, w - 8, 18, 'fur_orange_0');
  c.hline(x + 4, y + 1, w - 8, 'fur_orange_2');
  c.rect(x + 6, y + 3, w - 12, 16, 'velvet_0');
  for (const [dx, dy] of [
    [7, 5],
    [10, 7],
    [14, 6],
  ] as const)
    cardBack(c, x + dx, y + dy, 20, 14);
  woodFront(c, x, y + 17, w, h - 17);
}

// ---- El marco ----------------------------------------------------------------------------------

/** El marco de las otras mesas (`feltTable`), sin su paño. */
function drawFrame(c: PixelCanvas): void {
  const table = new PixelCanvas(W, H);
  feltTable(table, W, H, R, RIM);
  c.forEach((x, y) => {
    const k = frameDepth(x, y);
    if (k < RIM) c.set(x, y, k < 0 ? null : table.get(x, y));
  });
}

export const blackjackTableBackground = defineBackground({
  id: 'bg_blackjack_table',
  size: [W, H],
  transparent: true,
  draw(c) {
    drawWall(c);
    fromScreen(c, drawSwags, 6);
    for (const x of COLUMNS.xs) drawColumn(c, x, 10, EDGE, COLUMNS.w);
    drawArch(c);
    fromScreen(c, (s) => {
      for (const side of [-1, 1] as const) {
        const half = new PixelCanvas(SCREEN.width, EDGE);
        drawCurtain(half, side, 100, EDGE, { top: 46, waist: 26, foot: 36 });
        // De la pared de la pantalla a la de la mesa.
        const move = (side * -(SCREEN.width - W)) / 2;
        half.forEach((x, y, color) => {
          if (color !== null) s.set(x + move, y, color);
        });
      }
    });
    drawTable(c);
    drawDiscard(c);
    drawShoe(c);
    drawFrame(c);
  },
});
