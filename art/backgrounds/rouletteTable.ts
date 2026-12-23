/**
 * La mesa de Ruleta (516×284, casi toda la pantalla) y su rueda.
 *
 * - `bg_roulette_table`: baranda de terciopelo, tapete verde con los rayos del foco, el cuenco (con orejas de
 *   gato, su base y su sombra) con la pista de la bola y sus rombos, el marcador del número a la
 *   derecha, el platito con la bola de repuesto y la pista dorada a la izquierda, y el tapete de
 *   apuestas abajo. Los
 *   números y las palabras los escribe el juego, en cada idioma (src/minigames/rouletteModal.ts).
 * - `bg_roulette_wheel`: la parte que gira, vista desde arriba, en ROULETTE_FRAMES fotogramas (media
 *   casilla cada uno). Cada píxel se pinta con la casilla que le toca a ese ángulo: es la rueda
 *   girada de verdad, sin rotar ningún dibujo. Las casillas van en el orden europeo real.
 */
import { rouletteColor, type RouletteColor } from '../../src/core/minigames/roulette.ts';
import { ROULETTE_WHEEL } from '../../src/data/minigames.ts';
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { recolor, STD_LEGEND } from '../sprites/dsl.ts';
import { CAT_STAMP } from '../sprites/objectKit.ts';
import { darkenFelt, GREEN_LIGHT, relight } from './light.ts';
import { feltTable, mod, plaque } from './pieces.ts';
import {
  OUTSIDE_BETS,
  POCKET_ANGLE,
  ROULETTE_BOARD,
  ROULETTE_DIAMONDS,
  ROULETTE_DISH,
  FELT_H,
  FELT_W,
  ROULETTE_FELT,
  ROULETTE_FRAMES,
  ROULETTE_FRAME_SIZE,
  ROULETTE_GEOM,
  ROULETTE_SHEET_COLS,
  ROULETTE_SHEET_ROWS,
  ROULETTE_STEPS_PER_POCKET,
  ROULETTE_TABLE,
  columnCell,
  dozenCell,
  numberCell,
  outsideCell,
  rouletteFrameAt,
  type Rect,
} from './rouletteLayout.ts';

/** La luz viene de arriba a la izquierda: 1 de frente a ella, −1 de espaldas. */
const lightAt = (dx: number, dy: number, d: number): number => -(dx + dy) / (d * Math.SQRT2);

interface PocketColors {
  /** El anillo de afuera (claro del lado de la luz) y el fondo, más oscuro. */
  ring: PaletteName;
  lit: PaletteName;
  floor: PaletteName;
  /** La sombra de abajo de su casilla en el tapete. */
  low: PaletteName;
}

const POCKET: Record<RouletteColor, PocketColors> = {
  red: { ring: 'velvet_2', lit: 'velvet_3', floor: 'velvet_1', low: 'velvet_1' },
  black: { ring: 'night_2', lit: 'night_3', floor: 'ink', low: 'night_1' },
  green: { ring: 'felt_2', lit: 'felt_3', floor: 'felt_1', low: 'felt_1' },
};

// ---- La mesa ---------------------------------------------------------------------------------

/** El foco: un halo alrededor de la rueda y sus rayos déco, que se van perdiendo en el paño. */
function drawSpot(c: PixelCanvas): void {
  const { cx, cy, bowl } = ROULETTE_GEOM;
  const { w, rim } = ROULETTE_TABLE;
  relight(
    c,
    rim + 1,
    rim + 4,
    w - rim - 1,
    ROULETTE_FELT.y,
    GREEN_LIGHT,
    (x, y) => {
      const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
      const d = Math.hypot(dx, dy);
      if (d < bowl + 7) return 1;
      const ray = mod(Math.floor((Math.atan2(dy, dx) / Math.PI) * 14 + 0.5), 2) === 0;
      return ray && d < bowl + 34 ? 1 : 0;
    },
    0,
  );
}

/** Las orejas del cuenco: dos placas de oro que asoman por detrás. */
function drawEars(c: PixelCanvas): void {
  const { cx, cy, bowl } = ROULETTE_GEOM;
  const inside = (x: number, y: number, g: number): boolean => {
    // Triángulo: la punta arriba y afuera, la base sobre el borde de la rueda.
    const [ax, ay, bx, by, px, py] = [-63, -38, -36, -60, -65, -75];
    const side = (x0: number, y0: number, x1: number, y1: number): number =>
      ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)) / Math.hypot(x1 - x0, y1 - y0);
    return side(ax, ay, px, py) > g && side(px, py, bx, by) > g && side(bx, by, ax, ay) > g - 14;
  };
  for (let y = cy - bowl - 4; y < cy; y++) {
    for (let k = -bowl - 4; k < 0; k++) {
      const [lx, ly] = [k + 0.5, y + 0.5 - cy];
      if (!inside(lx, ly, -1)) continue;
      for (const side of [-1, 1] as const) {
        const x = side < 0 ? cx + k : cx - 1 - k;
        const gold: PaletteName = side < 0 ? 'gold_3' : 'gold_2';
        c.set(
          x,
          y,
          !inside(lx, ly, 0)
            ? 'ink'
            : !inside(lx, ly, 1)
              ? side < 0
                ? 'gold_4'
                : 'gold_3'
              : !inside(lx, ly, 4)
                ? gold
                : !inside(lx, ly, 5)
                  ? 'plum_2'
                  : 'plum_3',
        );
      }
    }
  }
}

/** La base de la rueda (se ve su canto abajo, como un cilindro de madera laqueada) y su sombra. */
function drawBase(c: PixelCanvas): void {
  const { cx, cy, bowl } = ROULETTE_GEOM;
  for (let y = cy; y < cy + bowl + 14; y++)
    for (let x = cx - bowl; x < cx + bowl + 10; x++)
      if (Math.hypot(x + 0.5 - cx - 4, y + 0.5 - cy - 10) < bowl + 1) {
        darkenFelt(c, x, y);
        darkenFelt(c, x, y);
      }
  c.ellipse(cx, cy + 6, bowl + 0.5, bowl + 0.5, 'ink');
  for (let y = cy; y <= cy + bowl + 6; y++) {
    for (let x = cx - bowl; x <= cx + bowl; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy - 6);
      if (d > bowl - 0.5) continue;
      // El canto: filete de oro abajo y la madera más oscura hacia la derecha.
      const t = (x - cx) / bowl;
      c.set(
        x,
        y,
        d > bowl - 2 ? 'gold_1' : t < -0.45 ? 'fur_orange_1' : t < 0.4 ? 'fur_orange_0' : 'gold_0',
      );
    }
  }
}

/** El platito con la bola de repuesto y la pista dorada que baja hasta el tapete. */
function drawDish(c: PixelCanvas): void {
  const { x, y } = ROULETTE_DISH;
  // La pista: un arco que sale del platito y baja curvándose hasta el borde del tapete.
  const center = { x, y: y + 84 };
  const R = 84;
  const path = new Map<string, readonly [number, number]>();
  for (let a = -Math.PI / 2; a <= -0.36; a += 0.004) {
    const p = [
      Math.round(center.x + Math.cos(a) * R),
      Math.round(center.y + Math.sin(a) * R),
    ] as const;
    path.set(p.join(), p);
  }
  for (const [px, py] of path.values()) c.set(px, py + 2, 'felt_1');
  for (const [px, py] of path.values()) c.set(px, py + 1, 'gold_1');
  for (const [px, py] of path.values()) c.set(px, py, 'gold_3');
  c.ellipse(x + 2, y + 3, 13, 8.5, 'felt_1');
  c.ellipse(x, y, 12.5, 8.5, 'ink');
  c.ellipse(x, y, 11.5, 7.5, 'gold_1');
  c.ellipse(x - 0.5, y - 0.5, 11, 7, 'gold_3');
  c.ellipse(x - 0.5, y, 9.5, 5.5, 'gold_2');
  c.ellipse(x, y + 0.5, 8.5, 5, 'velvet_0');
  c.ellipse(x, y + 1.5, 7, 3.5, 'velvet_1');
  // La bola de repuesto.
  const [bx, by] = [x + 2, y];
  c.ellipse(bx, by, 3.5, 3.5, 'ink');
  c.ellipse(bx, by, 2.6, 2.6, 'cream');
  c.set(bx - 2, by - 2, 'white');
  c.set(bx - 1, by - 2, 'white');
  c.set(bx - 2, by - 1, 'white');
  c.set(bx + 1, by + 1, 'fur_cream_0');
}

/** El cuenco fijo: borde de madera dorada, la pista oscura con sus rombos y el marcador de arriba. */
function drawBowl(c: PixelCanvas): void {
  const { cx, cy, spin, trackOuter, bowl, ballTrack } = ROULETTE_GEOM;
  for (let y = cy - bowl - 1; y <= cy + bowl + 1; y++) {
    for (let x = cx - bowl - 1; x <= cx + bowl + 1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > bowl + 0.5) continue;
      const light = lightAt(dx, dy, Math.max(d, 0.001));
      let color: PaletteName;
      if (d > bowl - 0.5) color = 'ink';
      else if (d > trackOuter + 0.5) {
        color = light > 0.35 ? 'gold_3' : light < -0.4 ? 'gold_1' : 'gold_2';
        if (d > bowl - 1.5 && light > 0.2) color = 'gold_4';
      } else if (d > trackOuter - 0.5) color = 'gold_1';
      else if (d > spin + 0.5) {
        // La pista, laqueada: un reflejo fino del lado de la luz y otro, más suave, enfrente.
        const shine = Math.abs(d - ballTrack - 2);
        color =
          light > 0.6 && shine < 1.2
            ? 'night_3'
            : (light > 0.3 && shine < 2.2) || (light < -0.75 && shine < 1.4)
              ? 'night_2'
              : 'night_1';
      } else color = 'ink';
      c.set(x, y, color);
    }
  }
  // Los rombos, sobre la pista.
  for (const a of ROULETTE_DIAMONDS) {
    const px = Math.round(cx - 0.5 + Math.cos(a) * ballTrack);
    const py = Math.round(cy - 0.5 + Math.sin(a) * ballTrack);
    c.set(px, py - 1, 'gold_3');
    c.set(px - 1, py, 'gold_3');
    c.set(px, py, 'gold_4');
    c.set(px + 1, py, 'gold_2');
    c.set(px, py + 1, 'gold_2');
  }
  // El marcador arriba: un triangulito dorado que apunta a la casilla ganadora.
  const top = cy - bowl;
  c.hline(cx - 3, top - 1, 6, 'ink');
  c.hline(cx - 3, top, 6, 'gold_4');
  c.hline(cx - 2, top + 1, 4, 'gold_3');
  c.hline(cx - 1, top + 2, 2, 'gold_2');
  c.hline(cx - 4, top, 1, 'ink');
  c.hline(cx + 3, top, 1, 'ink');
  c.set(cx - 3, top + 1, 'ink');
  c.set(cx + 2, top + 1, 'ink');
  c.set(cx - 2, top + 2, 'ink');
  c.set(cx + 1, top + 2, 'ink');
  c.hline(cx - 1, top + 3, 2, 'ink');
}

/** Una casilla del tapete: borde dorado (compartido con la vecina), relleno, luz arriba y sombra abajo. */
function cell(
  c: PixelCanvas,
  r: Rect,
  fill: PaletteName,
  lit: PaletteName,
  low: PaletteName = fill,
): void {
  c.rect(r.x, r.y, r.w + 1, r.h + 1, 'gold_2');
  c.rect(r.x + 1, r.y + 1, r.w - 1, r.h - 1, fill);
  c.hline(r.x + 1, r.y + 1, r.w - 1, lit);
  c.hline(r.x + 1, r.y + r.h - 1, r.w - 1, low);
}

/** Rombo de color (el Rojo y el Negro del tapete no llevan texto, como en una ruleta de verdad). */
function rhombus(c: PixelCanvas, r: Rect, fill: PaletteName, lit: PaletteName): void {
  const cx = r.x + Math.floor(r.w / 2);
  const cy = r.y + Math.floor(r.h / 2) + 1;
  const half = 6;
  for (let dy = -half; dy <= half; dy++) {
    const span = (half - Math.abs(dy)) * 2;
    c.hline(cx - span - 1, cy + dy, span * 2 + 2, 'ink');
    if (span > 0) c.hline(cx - span, cy + dy, span * 2, dy < 0 ? lit : fill);
  }
}

/** Paño liso donde no hay apuestas (debajo del 0 y de las columnas), con un gato bordado. */
function plainFelt(c: PixelCanvas, r: Rect): void {
  c.rect(r.x, r.y, r.w, r.h, 'felt_2');
  const x = r.x + Math.floor((r.w - 17) / 2);
  const y = r.y + Math.floor((r.h - 14) / 2);
  c.stamp(recolor(CAT_STAMP, { '#': 'G' }), STD_LEGEND, x + 1, y + 1);
  c.stamp(recolor(CAT_STAMP, { '#': 'h' }), STD_LEGEND, x, y);
}

function drawFelt(c: PixelCanvas): void {
  const { x, y } = ROULETTE_FELT;
  const w = FELT_W;
  const h = FELT_H;
  // Marco: tinta por fuera y un filete dorado claro.
  c.rect(x - 2, y - 2, w + 5, h + 5, 'ink');
  c.rect(x - 1, y - 1, w + 3, h + 3, 'gold_3');
  for (let n = 0; n <= 36; n++) {
    const colors = POCKET[rouletteColor(n)];
    if (n === 0) cell(c, numberCell(n), 'felt_3', 'pastel_mint', 'felt_lit');
    else cell(c, numberCell(n), colors.ring, colors.lit, colors.low);
  }
  for (let d = 1; d <= 3; d++) cell(c, dozenCell(d), 'felt_1', 'felt_2');
  for (let col = 1; col <= 3; col++) cell(c, columnCell(col), 'felt_1', 'felt_2');
  for (const kind of OUTSIDE_BETS) {
    const r = outsideCell(kind);
    cell(c, r, 'felt_1', 'felt_2');
    if (kind === 'red') rhombus(c, r, 'velvet_2', 'velvet_3');
    if (kind === 'black') rhombus(c, r, 'night_1', 'night_3');
  }
  // Debajo del 0 y de las columnas no hay apuestas: tapete liso, con el marco siguiendo el borde.
  const zero = numberCell(0);
  const below = zero.y + zero.h + 1;
  plainFelt(c, { x: zero.x, y: below, w: zero.w, h: h - zero.h - 1 });
  c.vline(zero.x - 1, below, h - zero.h, 'ink');
  c.hline(zero.x - 1, y + h + 1, zero.w + 1, 'ink');
  const col = columnCell(1);
  const right = col.x + col.w;
  plainFelt(c, { x: col.x + 1, y: below, w: col.w + 2, h: h - zero.h + 2 });
  c.vline(right + 1, below, h - zero.h + 2, 'ink');
  c.hline(col.x + 1, y + h + 1, col.w + 2, 'ink');
  c.vline(col.x + 1, below, h - zero.h + 1, 'gold_3');
}

export const rouletteTableBackground = defineBackground({
  id: 'bg_roulette_table',
  size: [ROULETTE_TABLE.w, ROULETTE_TABLE.h],
  transparent: true,
  draw: (c) => {
    const { w, h, r, rim } = ROULETTE_TABLE;
    feltTable(c, w, h, r, rim);
    drawSpot(c);
    drawDish(c);
    drawEars(c);
    drawBase(c);
    drawBowl(c);
    // El marcador lleva orejas, como los carteles de la sala.
    const b = ROULETTE_BOARD;
    for (let i = 0; i < 8; i++) {
      for (let k = 0; k <= i; k++) {
        const edge = k === 0 || k === i;
        const lining = i > 3 && k > 1 && k < i - 1;
        c.set(b.x + 3 + k, b.y - 6 + i, edge ? 'ink' : lining ? 'plum_3' : 'gold_3');
        c.set(b.x + b.w - 4 - k, b.y - 6 + i, edge ? 'ink' : lining ? 'plum_3' : 'gold_2');
      }
    }
    plaque(c, b.x, b.y, b.w, b.h);
    drawFelt(c);
  },
});

// ---- La rueda que gira -------------------------------------------------------------------------

/** La medalla del medio, en coordenadas de la rueda: una cabeza de gato. `g` la agranda. */
function inMedal(x: number, y: number, g: number): boolean {
  if (Math.hypot(x / (9 + g), (y - 1.5) / (7.5 + g)) < 1) return true;
  const t = (y + 11 + g * 1.6) / 9;
  const ax = Math.abs(x);
  return t > 0 && t < 1.2 && ax < 8 + g && ax > 8 - t * 5.5 - g;
}

/** La madera del cono: gajos claros y oscuros (marquetería), cada uno con su luz y su sombra. */
const WOOD: readonly (readonly [PaletteName, PaletteName, PaletteName])[] = [
  ['fur_orange_2', 'fur_orange_1', 'fur_orange_0'],
  ['fur_orange_1', 'fur_orange_0', 'line_warm'],
];

function drawWheelFrame(c: PixelCanvas, frame: number): void {
  const { x: ox, y: oy } = rouletteFrameAt(frame);
  const { spin, ringInner, floorInner, cone } = ROULETTE_GEOM;
  const C = ROULETTE_FRAME_SIZE / 2;
  const rot = (frame / ROULETTE_STEPS_PER_POCKET) * POCKET_ANGLE;
  const spokeStep = Math.PI / 2;
  for (let y = 0; y < ROULETTE_FRAME_SIZE; y++) {
    for (let x = 0; x < ROULETTE_FRAME_SIZE; x++) {
      const dx = x + 0.5 - C;
      const dy = y + 0.5 - C;
      const d = Math.hypot(dx, dy);
      if (d > spin + 0.5) continue;
      const light = lightAt(dx, dy, Math.max(d, 0.001));
      // Ángulo dentro de la rueda: 0 = el centro del 0 verde.
      const u = mod(Math.atan2(dy, dx) + Math.PI / 2 - rot, Math.PI * 2) / POCKET_ANGLE + 0.5;
      const pocket = Math.floor(u) % ROULETTE_WHEEL.length;
      const f = u - Math.floor(u);
      const fret = Math.min(f, 1 - f) * POCKET_ANGLE * d < 0.55;
      const colors = POCKET[rouletteColor(ROULETTE_WHEEL[pocket] ?? 0)];
      let color: PaletteName;
      if (d > spin - 0.5) color = 'ink';
      else if (d >= ringInner) {
        if (fret) color = light > 0.2 ? 'gold_3' : 'gold_2';
        else color = light > 0.45 && d > ringInner + 2 ? colors.lit : colors.ring;
      } else if (d >= ringInner - 1.5) color = light > 0.3 ? 'gold_3' : 'gold_2';
      else if (d >= floorInner) {
        // El fondo de las casillas, donde cae la bola.
        color = fret ? 'gold_1' : colors.floor;
      } else if (d >= cone) color = light > 0.3 ? 'gold_3' : light < -0.4 ? 'gold_1' : 'gold_2';
      else {
        // El cono de madera, con la cruz de oro y la medalla, que giran con la rueda.
        const a = mod(Math.atan2(dy, dx) - rot, Math.PI * 2);
        // La luz se mide en el medio del gajo: cada uno es de un solo tono, sin astillas.
        const wedge = Math.floor((a / (Math.PI * 2)) * 16);
        const mid = ((wedge + 0.5) / 16) * Math.PI * 2 + rot;
        const lit = lightAt(Math.cos(mid), Math.sin(mid), 1);
        color = (WOOD[wedge % 2] ?? WOOD[0]!)[lit > 0.45 ? 0 : lit > -0.35 ? 1 : 2];
        // La cruz: brazos hasta casi el borde del cono, con una perilla en cada punta.
        const sa = mod(a + Math.PI / 4, spokeStep);
        const side = Math.min(sa, spokeStep - sa) * d;
        const arm = cone * 0.72;
        if (d < arm && side < 2.4) color = 'gold_0';
        if (d < arm && side < 1.4) color = light > -0.2 ? 'gold_3' : 'gold_2';
        const knob = Math.hypot(d - arm, side);
        if (knob < 3.8) color = knob > 2.8 ? 'gold_0' : light > 0 ? 'gold_4' : 'gold_3';
        const lx = dx * Math.cos(rot) + dy * Math.sin(rot);
        const ly = dy * Math.cos(rot) - dx * Math.sin(rot);
        if (inMedal(lx, ly, 1)) {
          color = !inMedal(lx, ly, 0)
            ? 'ink'
            : !inMedal(lx, ly, -1)
              ? light > 0
                ? 'gold_4'
                : 'gold_2'
              : 'gold_3';
          if (Math.hypot(Math.abs(lx) - 3.6, ly - 0.6) < 1.4) color = 'ink';
          if (Math.hypot(lx, ly - 4) < 1.2) color = 'velvet_2';
        }
      }
      c.set(ox + x, oy + y, color);
    }
  }
}

export const rouletteWheelSheet = defineBackground({
  id: 'bg_roulette_wheel',
  size: [ROULETTE_FRAME_SIZE * ROULETTE_SHEET_COLS, ROULETTE_FRAME_SIZE * ROULETTE_SHEET_ROWS],
  transparent: true,
  draw: (c) => {
    for (let f = 0; f < ROULETTE_FRAMES; f++) drawWheelFrame(c, f);
  },
});
