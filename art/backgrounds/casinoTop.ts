/**
 * Fondo del casino, vista CENITAL (desde arriba e inclinada, 640×360). Como en muchos juegos 2D
 * acogedores, el piso se ve desde arriba pero las cosas (Mamá, máquinas, huevos) se dibujan de
 * frente. Capas: alfombra → pared con tragamonedas al fondo → mesa ovalada (costado, baranda de
 * cuero, fieltro) → adornos (fichas, cartas, dados).
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { SCREEN, STAGE_X, TOP, TOP_EGG_RING, TOP_TABLE } from './casinoLayout.ts';
import { drawSlotMachine, drawValance, drawWallpaper, mod, schemeAt } from './pieces.ts';

const W = SCREEN.width;
const H = SCREEN.height;
const FLOOR_Y = 98;

interface Oval {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** Distancia normalizada al centro de una elipse (≤ 1 = adentro), probando el centro del píxel. */
function inOval(o: Oval, x: number, y: number): number {
  const nx = (x + 0.5 - o.cx) / o.rx;
  const ny = (y + 0.5 - o.cy) / o.ry;
  return nx * nx + ny * ny;
}

/** Recorre los píxeles de una elipse (recortada a la pantalla). */
function eachInOval(o: Oval, fn: (x: number, y: number, d: number) => void): void {
  for (let y = Math.max(0, Math.floor(o.cy - o.ry)); y <= Math.min(H - 1, o.cy + o.ry); y++) {
    for (let x = Math.max(0, Math.floor(o.cx - o.rx)); x <= Math.min(W - 1, o.cx + o.rx); x++) {
      const d = inOval(o, x, y);
      if (d <= 1) fn(x, y, d);
    }
  }
}

/** Píxeles del borde de una elipse (adentro, con algún vecino afuera). */
function eachOnOvalEdge(o: Oval, fn: (x: number, y: number) => void): void {
  eachInOval(o, (x, y) => {
    if (
      inOval(o, x - 1, y) > 1 ||
      inOval(o, x + 1, y) > 1 ||
      inOval(o, x, y - 1) > 1 ||
      inOval(o, x, y + 1) > 1
    ) {
      fn(x, y);
    }
  });
}

// ---- Pared del fondo con tragamonedas -----------------------------------------------------
function drawBackWall(c: PixelCanvas): void {
  c.rect(0, 0, W, FLOOR_Y, 'night_2');
  for (let i = 0; i < 4; i++) c.dither(0, i * 8, W, 8, 'night_1', 'night_2', 3 + i * 3);
  drawWallpaper(c, 24, FLOOR_Y);
  TOP.slotMachines.forEach((m, i) => drawSlotMachine(c, m.x, m.y, schemeAt(i + 1)));
  drawValance(c, 12);
}

// ---- Alfombra de casino ----------------------------------------------------------------------
function drawCarpet(c: PixelCanvas): void {
  c.rect(0, FLOOR_Y, W, H - FLOOR_Y, 'velvet_1');
  c.hline(0, FLOOR_Y, W, 'ink');
  c.ditherOver(0, FLOOR_Y + 1, W, 6, 'ink', 8);
  // Motivo repetido: rombo dorado + rosetón de terciopelo (más aplastado en vertical: perspectiva).
  for (let y = FLOOR_Y + 4; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = mod(x + (Math.floor((y - FLOOR_Y) / 14) % 2) * 12, 24) - 12;
      const v = mod(y - FLOOR_Y, 14) - 7;
      const diamond = Math.abs(u) / 3 + Math.abs(v) / 2;
      if (diamond <= 1) c.set(x, y, diamond < 0.5 ? 'gold_2' : 'gold_1');
      else if (Math.abs(Math.abs(u) - 7) <= 0 && Math.abs(v) <= 0) c.set(x, y, 'velvet_2');
      else if (Math.abs(u) <= 0 && Math.abs(Math.abs(v) - 5) <= 0) c.set(x, y, 'velvet_2');
    }
  }
}

// ---- Mesa ovalada ------------------------------------------------------------------------------
function drawTable(c: PixelCanvas): void {
  const outer: Oval = TOP_TABLE.outer;
  const inner: Oval = TOP_TABLE.inner;
  const side: Oval = { ...outer, cy: outer.cy + TOP_TABLE.side };

  // Sombra de la mesa sobre la alfombra y costado de madera (se ve abajo).
  eachInOval({ ...side, cy: side.cy + 3, rx: side.rx + 3 }, (x, y) => {
    if ((x + y) % 2 === 0) c.set(x, y, 'ink');
  });
  eachInOval(side, (x, y) => c.set(x, y, 'gold_1'));
  eachOnOvalEdge(side, (x, y) => c.set(x, y, 'ink'));

  // Baranda acolchada de cuero: más clara del lado lejano (le llega la luz), oscura al frente.
  eachInOval(outer, (x, y) => {
    const far = y < outer.cy - 40;
    const near = y > outer.cy + 60;
    let color: PaletteName = 'velvet_2';
    if (far && (x + y) % 2 === 0) color = 'velvet_3';
    if (near && (x + y) % 2 === 0) color = 'velvet_1';
    c.set(x, y, color);
  });
  // Costuras del acolchado: puntitos a lo largo de la baranda.
  const mid: Oval = {
    cx: (outer.cx + inner.cx) / 2,
    cy: (outer.cy + inner.cy) / 2,
    rx: (outer.rx + inner.rx) / 2,
    ry: (outer.ry + inner.ry) / 2,
  };
  for (let a = 0; a < 360; a += 4) {
    const rad = (a * Math.PI) / 180;
    c.set(
      Math.round(mid.cx + Math.cos(rad) * mid.rx),
      Math.round(mid.cy + Math.sin(rad) * mid.ry),
      'velvet_1',
    );
  }
  eachOnOvalEdge(outer, (x, y) => c.set(x, y, 'ink'));

  // Fieltro: base, borde más oscuro, charco de luz del foco.
  eachInOval(inner, (x, y, d) => {
    let color: PaletteName = 'felt_2';
    if (d > 0.82 && (x + y) % 2 === 0) color = 'felt_1';
    if (d > 0.92) color = 'felt_1';
    c.set(x, y, color);
  });
  c.ditherEllipse(STAGE_X, TOP_EGG_RING.cy - 6, 230, 104, 'felt_3', 4);
  c.ditherEllipse(STAGE_X, TOP_EGG_RING.cy - 8, 120, 52, 'felt_3', 8);
  // Filete dorado entre la baranda y el fieltro.
  eachOnOvalEdge(inner, (x, y) => c.set(x, y, y < inner.cy ? 'gold_2' : 'gold_3'));

  // Línea impresa en el fieltro alrededor de la zona de huevos.
  for (let a = 0; a < 360; a += 0.2) {
    const rad = (a * Math.PI) / 180;
    const x = Math.round(STAGE_X + Math.cos(rad) * (TOP_EGG_RING.rx + 52));
    const y = Math.round(TOP_EGG_RING.cy - 6 + Math.sin(rad) * (TOP_EGG_RING.ry + 30));
    if (mod(a, 6) < 4) c.set(x, y, 'felt_3');
  }

  // Sombra del cojín de Mamá.
  c.ditherEllipse(STAGE_X, TOP.cushion.y + 27, 64, 7, 'felt_1', 12);
}

// ---- Adornos sobre la mesa ---------------------------------------------------------------------
interface ChipColors {
  top: PaletteName;
  side: PaletteName;
  mark: PaletteName;
}

const CHIPS = {
  red: { top: 'velvet_3', side: 'velvet_1', mark: 'cream' },
  black: { top: 'grey_1', side: 'ink', mark: 'cream' },
  purple: { top: 'rare_epic', side: 'night_3', mark: 'cream' },
  gold: { top: 'gold_3', side: 'gold_1', mark: 'white' },
} satisfies Record<string, ChipColors>;

/** Pila de fichas vistas desde arriba-inclinado: un óvalo por ficha, 2 px de canto cada una. */
function drawChipStack(c: PixelCanvas, x: number, y: number, n: number, col: ChipColors): void {
  for (let i = 0; i < n; i++) {
    const yy = y - i * 2;
    c.ellipse(x, yy + 1, 6.5, 3.5, 'ink');
    c.ellipse(x, yy + 1, 5.5, 2.6, col.side);
    c.set(x - 3, yy + 2, col.mark);
    c.set(x + 2, yy + 2, col.mark);
  }
  const ty = y - (n - 1) * 2 - 1;
  c.ellipse(x, ty, 5.5, 2.6, col.top);
  c.set(x - 4, ty, col.mark);
  c.set(x + 3, ty, col.mark);
  c.set(x, ty - 2, col.mark);
  c.set(x - 1, ty + 1, col.mark);
  c.hline(x - 2, ty - 1, 3, 'white');
}

/** Carta boca arriba apoyada en la mesa (vista inclinada: más ancha que alta). */
function drawCard(c: PixelCanvas, x: number, y: number, pip: PaletteName): void {
  c.rect(x, y, 13, 10, 'ink');
  c.rect(x + 1, y + 1, 11, 8, 'white');
  c.hline(x + 1, y + 8, 11, 'rare_common');
  c.vline(x + 11, y + 1, 8, 'rare_common');
  c.set(x + 2, y + 2, pip);
  c.rect(x + 5, y + 3, 3, 3, pip);
  c.set(x + 6, y + 2, pip);
  c.set(x + 6, y + 6, pip);
}

/** Dado blanco: cara de arriba (crema) y cara frontal (blanca) con puntos. */
function drawDie(c: PixelCanvas, x: number, y: number, top: number, front: number): void {
  c.rect(x, y, 11, 12, 'ink');
  c.rect(x + 1, y + 1, 9, 4, 'cream');
  c.rect(x + 1, y + 5, 9, 6, 'white');
  c.vline(x + 9, y + 5, 6, 'rare_common');
  c.hline(x + 1, y + 5, 9, 'rare_common');
  const dot = (dx: number, dy: number) => c.set(x + dx, y + dy, 'ink');
  if (top >= 1) dot(5, 2);
  if (top >= 2) {
    dot(3, 2);
    dot(7, 3);
  }
  if (front === 3) {
    dot(3, 7);
    dot(5, 8);
    dot(7, 9);
  } else {
    dot(5, 8);
  }
}

function drawProps(c: PixelCanvas): void {
  drawChipStack(c, 76, 214, 5, CHIPS.red);
  drawChipStack(c, 92, 226, 3, CHIPS.black);
  drawChipStack(c, 70, 238, 2, CHIPS.purple);
  drawChipStack(c, 566, 212, 6, CHIPS.gold);
  drawChipStack(c, 550, 228, 4, CHIPS.red);
  drawChipStack(c, 572, 240, 2, CHIPS.black);
  drawCard(c, 114, 294, 'velvet_3');
  drawCard(c, 124, 300, 'ink');
  drawDie(c, 506, 292, 2, 3);
  drawDie(c, 520, 300, 1, 1);
}

export const casinoTopBackground = defineBackground({
  id: 'bg_casino_top',
  size: [W, H],
  draw(c) {
    drawCarpet(c);
    drawBackWall(c);
    drawTable(c);
    drawProps(c);
  },
});
