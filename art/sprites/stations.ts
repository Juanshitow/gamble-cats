/**
 * Las mesas de la Sala VIP (docs/GDD.md §8), una por juego. Sin texto: los carteles los escribe el
 * juego, en cada idioma.
 *
 * - `station_<id>`: la mesa. `open` (luces corriendo) · `closed` (esperando, con las luces apagadas).
 * - `station_scratch_back`: el fondo del puesto de Rasca y Gana, para que el vendedor quede adentro.
 * - `cover_<id>`: la tela que tapa las mesas que todavía no son tuyas, con la forma de cada una.
 */
import {
  BLACKJACK_STATION,
  DICE_STATION,
  ROULETTE_STATION,
  SCRATCH_STATION,
  SLOTS_STATION,
  STATION_COVERS,
} from '../backgrounds/loungeLayout.ts';
import type { Point } from '../backgrounds/casinoLayout.ts';
import { mod } from '../backgrounds/pieces.ts';
import { rouletteColor } from '../../src/core/minigames/roulette.ts';
import { ROULETTE_WHEEL } from '../../src/data/minigames.ts';
import type { PaletteName } from '../palette.ts';
import { PixelCanvas } from './canvas.ts';
import { dimmed, drawn, inkOutline } from './canvasSprite.ts';
import { DIE_HOUSE, DIE_YOU, drawDie, restingDie, type DieColors } from './cube.ts';
import type { Rows, SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';

type Phase = 0 | 1;

// ---- Piezas que comparten las mesas ----------------------------------------------------------------

/** Cartel dorado con bombitas que corren por el marco (el texto va encima, en el juego). */
export function drawMarquee(
  c: PixelCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  phase: Phase,
): void {
  c.rect(x + 1, y, w - 2, h, 'ink');
  c.rect(x, y + 1, w, h - 2, 'ink');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'gold_2');
  c.hline(x + 1, y + 1, w - 2, 'gold_4');
  c.vline(x + 1, y + 1, h - 2, 'gold_3');
  c.hline(x + 1, y + h - 2, w - 2, 'gold_1');
  c.rect(x + 5, y + 5, w - 10, h - 10, 'ink');
  c.rect(x + 6, y + 6, w - 12, h - 12, 'velvet_1');
  const bulb = (bx: number, by: number, i: number): void => {
    c.rect(bx, by, 2, 2, mod(i, 2) === phase ? 'white' : 'neon_orange');
  };
  const n = Math.round((w - 6) / 7);
  for (let i = 0; i <= n; i++) {
    const bx = Math.round(x + 2 + (i * (w - 6)) / n);
    bulb(bx, y + 2, i);
    bulb(bx, y + h - 4, i + 1);
  }
  const m = Math.max(1, Math.round((h - 12) / 6));
  for (let i = 1; i <= m; i++) {
    const by = Math.round(y + 2 + (i * (h - 6)) / (m + 1));
    bulb(x + 2, by, i);
    bulb(x + w - 4, by, i + n);
  }
}

/** Poste dorado torneado. */
function post(c: PixelCanvas, x: number, y: number, h: number): void {
  c.rect(x, y, 6, h, 'ink');
  c.rect(x + 1, y, 4, h, 'gold_2');
  c.vline(x + 1, y, h, 'gold_4');
  c.vline(x + 2, y, h, 'gold_3');
  c.vline(x + 4, y, h, 'gold_1');
}

/** Placa de "JUGAR": botón dorado con fondo rojo. */
function playPlate(c: PixelCanvas, cx: number, cy: number, w: number, h: number): void {
  const x = cx - w / 2;
  const y = cy - h / 2;
  c.rect(x + 1, y, w - 2, h, 'ink');
  c.rect(x, y + 1, w, h - 2, 'ink');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'gold_3');
  c.hline(x + 2, y + 1, w - 4, 'gold_4');
  c.hline(x + 1, y + h - 2, w - 2, 'gold_1');
  c.rect(x + 3, y + 3, w - 6, h - 6, 'velvet_2');
  c.hline(x + 3, y + 3, w - 6, 'velvet_3');
  c.hline(x + 3, y + h - 4, w - 6, 'velvet_1');
}

// ---- Rasca y Gana -------------------------------------------------------------------------------------
const { w: SW, h: SH } = SCRATCH_STATION;
const COUNTER_Y = 92;

/** Boleto de rasca y gana: banda de color, zona plateada y borde. */
function ticket(c: PixelCanvas, x: number, y: number, color: PaletteName, big = false): void {
  const w = big ? 13 : 9;
  const h = big ? 17 : 12;
  c.rect(x, y, w, h, 'ink');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'cream');
  c.rect(x + 1, y + 1, w - 2, big ? 4 : 3, color);
  c.hline(x + 1, y + 1, w - 2, 'white');
  for (let i = 0; i < (big ? 3 : 2); i++) {
    c.rect(x + 2 + i * 3, y + (big ? 7 : 5), 2, 2, 'grey_2');
    c.rect(x + 2 + i * 3, y + (big ? 11 : 8), 2, 2, 'grey_2');
  }
}

const scratchBack: Rows = drawn(SW, SH, (c) => {
  const x = 10;
  const w = SW - 20;
  c.rect(x, 40, w, COUNTER_Y - 40, 'velvet_1');
  for (let i = 0; i < w; i += 8) c.vline(x + i, 40, COUNTER_Y - 40, 'ink');
  c.ditherEllipse(SW / 2, 72, 40, 30, 'gold_1', 8);
  c.ditherEllipse(SW / 2, 72, 26, 20, 'gold_2', 5);
  // Tiras de boletos colgando a los costados.
  const colors: PaletteName[] = ['rare_special', 'rare_mythic', 'rare_uncommon', 'neon_orange'];
  for (const [i, tx] of [13, 23, SW - 32, SW - 22].entries()) {
    for (let k = 0; k < 3; k++) ticket(c, tx, 48 + k * 12, colors[(i + k) % 4] ?? 'rare_special');
  }
});

function scratchFront(phase: Phase): Rows {
  return drawn(SW, SH, (c) => {
    // Postes del cartel y del toldo.
    for (const x of [8, SW - 14]) post(c, x, 24, SH - 30);
    // Frente a rayas.
    const top = COUNTER_Y + 8;
    c.rect(4, top, SW - 8, SH - top - 6, 'ink');
    for (let x = 5; x < SW - 5; x++) {
      const stripe = Math.floor((x - 5) / 10.2) % 2 === 0;
      c.vline(x, top, SH - top - 7, stripe ? 'velvet_2' : 'cream');
      if (Math.floor((x - 5) % 10.2) === 0)
        c.vline(x, top, SH - top - 7, stripe ? 'velvet_3' : 'white');
    }
    c.ditherOver(5, top, SW - 10, 3, 'ink', 8);
    c.ditherOver(5, SH - 14, SW - 10, 8, 'velvet_1', 5);
    // Mostrador dorado.
    c.rect(0, COUNTER_Y, SW, 9, 'ink');
    c.rect(1, COUNTER_Y + 1, SW - 2, 7, 'gold_2');
    c.rect(1, COUNTER_Y + 1, SW - 2, 2, 'gold_4');
    c.hline(1, COUNTER_Y + 7, SW - 2, 'gold_1');
    for (let i = 0; i < 12; i++)
      c.rect(5 + i * 9, COUNTER_Y + 4, 2, 2, i % 2 === phase ? 'white' : 'neon_orange');
    // Zócalo.
    c.rect(2, SH - 8, SW - 4, 8, 'ink');
    c.rect(3, SH - 7, SW - 6, 6, 'gold_2');
    c.hline(3, SH - 7, SW - 6, 'gold_4');
    c.hline(3, SH - 2, SW - 6, 'gold_1');
    playPlate(c, SCRATCH_STATION.play.x, SCRATCH_STATION.play.y, 58, 20);

    // Sobre el mostrador: exhibidor de tarjetas, abanico de boletos y un frasco de monedas.
    ticket(c, 14, COUNTER_Y - 16, 'rare_epic', true);
    ticket(c, 21, COUNTER_Y - 16, 'neon_orange', true);
    ticket(c, SW - 37, COUNTER_Y - 16, 'rare_mythic', true);
    const jar = SW - 24;
    c.rect(jar, COUNTER_Y - 15, 11, 15, 'ink');
    c.rect(jar + 1, COUNTER_Y - 12, 9, 11, 'gold_3');
    c.ditherOver(jar + 1, COUNTER_Y - 12, 9, 11, 'gold_2', 6);
    c.rect(jar + 1, COUNTER_Y - 14, 9, 2, 'pastel_blue');
    c.vline(jar + 2, COUNTER_Y - 14, 12, 'white');

    // Toldo a rayas con festones.
    for (let x = 0; x < SW; x++) {
      const k = Math.floor(x / 14);
      const u = (mod(x, 14) - 6.5) / 7;
      const drop = Math.round(5 * Math.sqrt(Math.max(0, 1 - u * u)));
      const light = k % 2 === 1;
      const slope = x < 5 ? 5 - x : x >= SW - 5 ? x - (SW - 6) : 0;
      const y0 = 30 + slope;
      const y1 = 44 + drop;
      c.vline(x, y0, y1 - y0, light ? 'cream' : 'velvet_3');
      c.vline(x, 40, 4 + drop - 1, light ? 'fur_cream' : 'velvet_2');
      c.set(x, y0, light ? 'white' : 'pink');
      c.set(x, y1, 'ink');
      c.set(x, y0 - 1, 'ink');
      if (mod(x, 14) === 0) c.vline(x, y0, y1 - y0 + 1, 'ink');
    }
    c.vline(0, 35, 10, 'ink');
    c.vline(SW - 1, 35, 10, 'ink');
    drawMarquee(c, 4, 0, SW - 8, 28, phase);
  });
}

// ---- Tragamonedas --------------------------------------------------------------------------------------
const { w: MW, h: MH } = SLOTS_STATION;
/** El gabinete (sin la palanca ni el cartel); arriba, hasta `top`, va el gato. */
const CAB = { x: 10, w: 76, top: 45 } as const;

/** Un siete de 12×14 con brillo, para los rodillos de la máquina. */
function seven(c: PixelCanvas, x: number, y: number): void {
  const bar = (dx: number, dy: number, w: number, h: number): void => {
    c.rect(x + dx - 1, y + dy - 1, w + 2, h + 2, 'ink');
  };
  const legs: [number, number, number, number][] = [
    [0, 0, 11, 4],
    [7, 4, 4, 2],
    [5, 6, 4, 3],
    [4, 9, 4, 5],
  ];
  for (const [dx, dy, w, h] of legs) bar(dx, dy, w, h);
  for (const [dx, dy, w, h] of legs) c.rect(x + dx, y + dy, w, h, 'velvet_3');
  c.hline(x, y, 11, 'pink');
  c.vline(x + 4, y + 9, 5, 'pink');
  c.hline(x + 1, y + 3, 6, 'velvet_2');
}

function slotsFront(phase: Phase): Rows {
  return drawn(MW, MH, (c) => {
    const { x: x0, w: bw } = CAB;
    const top = CAB.top + 20;
    // Palanca, atrás del gabinete: caja dorada, varilla y bola roja.
    const lx = x0 + bw;
    c.rect(lx - 2, 104, 9, 18, 'ink');
    c.rect(lx - 2, 105, 8, 16, 'gold_2');
    c.hline(lx - 2, 105, 8, 'gold_4');
    c.hline(lx - 2, 120, 8, 'gold_1');
    c.rect(lx + 5, 88, 5, 26, 'ink');
    c.rect(lx + 6, 88, 3, 25, 'rare_common');
    c.vline(lx + 6, 88, 25, 'white');
    c.ellipse(lx + 7, 84, 7, 7, 'ink');
    c.ellipse(lx + 7, 84, 6, 6, 'velvet_3');
    c.ditherEllipse(lx + 9, 86, 4, 4, 'velvet_2', 9);
    c.rect(lx + 4, 80, 2, 2, 'white');

    // Gabinete rojo con cantos dorados.
    c.rect(x0, top, bw, MH - top - 6, 'ink');
    c.rect(x0 + 1, top, bw - 2, MH - top - 7, 'velvet_2');
    c.rect(x0 + 1, top, 2, MH - top - 7, 'gold_3');
    c.rect(x0 + bw - 3, top, 2, MH - top - 7, 'gold_1');
    c.rect(x0 + 4, top, 2, MH - top - 7, 'velvet_3');
    c.rect(x0 + bw - 7, top, 3, MH - top - 7, 'velvet_1');

    // Los tres rodillos, en un marco dorado.
    const wy = top + 9;
    c.rect(x0 + 7, wy - 3, bw - 14, 32, 'ink');
    c.rect(x0 + 8, wy - 2, bw - 16, 30, 'gold_2');
    c.hline(x0 + 8, wy - 2, bw - 16, 'gold_4');
    c.hline(x0 + 8, wy + 27, bw - 16, 'gold_1');
    for (let i = 0; i < 3; i++) {
      const rx = x0 + 10 + i * 19;
      c.rect(rx, wy, 18, 26, 'ink');
      c.rect(rx + 1, wy + 1, 16, 24, 'cream');
      c.ditherOver(rx + 1, wy + 1, 16, 4, 'grey_2', 8);
      c.ditherOver(rx + 1, wy + 21, 16, 4, 'grey_2', 8);
      seven(c, rx + 3, wy + 6);
    }

    // Placa de JUGAR y la bandeja con monedas.
    playPlate(c, SLOTS_STATION.play.x, SLOTS_STATION.play.y, 56, 18);
    c.rect(x0 + 12, 132, bw - 24, 10, 'ink');
    for (let i = 0; i < 6; i++) {
      const cx = x0 + 19 + i * 8;
      const cy = 138 - (i % 2);
      c.ellipse(cx, cy, 4, 3, 'gold_3');
      c.hline(cx - 1, cy - 2, 2, 'gold_4');
      c.vline(cx + 3, cy - 1, 3, 'gold_1');
    }
    // Zócalo.
    c.rect(x0 - 3, MH - 10, bw + 6, 10, 'ink');
    c.rect(x0 - 2, MH - 9, bw + 4, 8, 'gold_2');
    c.hline(x0 - 2, MH - 9, bw + 4, 'gold_4');
    c.rect(x0 - 2, MH - 3, bw + 4, 2, 'gold_1');

    drawMarquee(c, SLOTS_STATION.sign.x - 46, CAB.top, 92, 27, phase);
  });
}

// ---- Dados ---------------------------------------------------------------------------------------------
const { w: DW, h: DH } = DICE_STATION;
/** Donde empieza el tapete y donde empieza el frente de las mesas bajas (Dados y Ruleta). */
const FELT_Y = 58;
const APRON_Y = 73;

/** Una pila de fichas de casino vista de costado. */
function chipStack(c: PixelCanvas, x: number, base: number, n: number, color: PaletteName): void {
  for (let i = 0; i < n; i++) {
    const y = base - 3 - i * 3;
    c.rect(x, y, 10, 4, 'ink');
    c.rect(x + 1, y + 1, 8, 2, color);
    c.rect(x + 3 + (i % 2) * 2, y + 1, 2, 2, 'white');
  }
  c.hline(x + 1, base - n * 3, 8, 'cream');
}

/** Tapete en perspectiva con su baranda de terciopelo (de FELT_Y a APRON_Y), para las mesas bajas. */
function lowTableFelt(c: PixelCanvas, w: number): void {
  for (let y = FELT_Y; y < APRON_Y; y++) {
    const inset = Math.round(((APRON_Y - y) / (APRON_Y - FELT_Y)) * 7);
    c.hline(inset, y, w - inset * 2, 'ink');
    c.hline(inset + 1, y, w - inset * 2 - 2, y < FELT_Y + 3 ? 'velvet_3' : 'velvet_2');
    if (y >= FELT_Y + 3) c.hline(inset + 6, y, w - inset * 2 - 12, 'felt_2');
  }
  c.hline(7, FELT_Y, w - 14, 'ink');
  c.ditherOver(13, FELT_Y + 3, w - 26, 3, 'felt_1', 9);
}

/** El frente de una mesa baja: terciopelo abotonado, moldura con bombitas, JUGAR y zócalo. */
function lowTableFront(c: PixelCanvas, w: number, h: number, phase: Phase, play: Point): void {
  c.rect(0, APRON_Y, w, h - APRON_Y - 5, 'ink');
  c.rect(1, APRON_Y + 1, w - 2, 8, 'gold_2');
  c.rect(1, APRON_Y + 1, w - 2, 2, 'gold_4');
  c.hline(1, APRON_Y + 8, w - 2, 'gold_1');
  for (let i = 0; i < 11; i++)
    c.rect(5 + i * 9, APRON_Y + 4, 2, 2, i % 2 === phase ? 'white' : 'neon_orange');
  const y0 = APRON_Y + 10;
  const y1 = h - 9;
  c.rect(2, y0, w - 4, y1 - y0, 'velvet_2');
  c.vline(2, y0, y1 - y0, 'velvet_3');
  c.ditherOver(2, y0, w - 4, 3, 'ink', 8);
  c.ditherOver(2, y1 - 5, w - 4, 5, 'velvet_1', 8);
  for (const x of [8, 18, w - 20, w - 10]) {
    for (const y of [y0 + 7, y0 + 17]) {
      c.rect(x - 1, y - 1, 4, 4, 'velvet_1');
      c.rect(x, y, 2, 2, 'gold_3');
    }
  }
  playPlate(c, play.x, play.y, 54, 18);
  // Zócalo.
  c.rect(3, h - 9, w - 6, 9, 'ink');
  c.rect(4, h - 8, w - 8, 7, 'gold_2');
  c.hline(4, h - 8, w - 8, 'gold_4');
  c.hline(4, h - 2, w - 8, 'gold_1');
}

function diceFront(phase: Phase): Rows {
  // Los dados se dibujan aparte para que su contorno quede por encima de lo que tienen atrás.
  const die = (c: PixelCanvas, cx: number, cy: number, value: number, colors: DieColors): void => {
    const size = 24;
    const layer = new PixelCanvas(size, size);
    drawDie(layer, size / 2, size / 2, 13, restingDie(value), colors);
    inkOutline(layer);
    layer.forEach((x, y, color) => {
      if (color !== null) c.set(cx - size / 2 + x, cy - size / 2 + y, color);
    });
  };
  return drawn(DW, DH, (c) => {
    for (const x of [9, DW - 15]) post(c, x, 20, FELT_Y - 12);
    lowTableFelt(c, DW);
    c.ditherEllipse(DW / 2, FELT_Y + 11, 30, 5, 'felt_3', 7);
    chipStack(c, 14, FELT_Y + 11, 4, 'rare_special');
    chipStack(c, 23, FELT_Y + 14, 3, 'rare_mythic');
    die(c, 74, FELT_Y + 4, 5, DIE_HOUSE);
    die(c, 87, FELT_Y + 8, 2, DIE_YOU);

    lowTableFront(c, DW, DH, phase, DICE_STATION.play);
    drawMarquee(c, 6, 0, DW - 12, 25, phase);
  });
}

// ---- Ruleta -------------------------------------------------------------------------------------------
const { w: RW, h: RH } = ROULETTE_STATION;

/**
 * La rueda chica en perspectiva, sobre el tapete. `phase` la gira una casilla: con las dos fases
 * corriendo, gira de verdad (el 0 verde avanza).
 */
function miniWheel(c: PixelCanvas, cx: number, cy: number, phase: Phase): void {
  const rx = 19;
  const ry = 6.5;
  const pockets = ROULETTE_WHEEL.length;
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 2); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const ex = (x + 0.5 - cx) / rx;
      const ey = (y + 0.5 - cy) / ry;
      const d = Math.hypot(ex, ey);
      if (d > 1.05) continue;
      let color: PaletteName;
      if (d > 0.93) color = 'ink';
      else if (d > 0.78) color = ey < 0 ? 'gold_3' : 'gold_2';
      else if (d > 0.5) {
        const a = mod(Math.atan2(ey, ex) + phase * ((Math.PI * 2) / pockets), Math.PI * 2);
        const n = ROULETTE_WHEEL[Math.floor((a / (Math.PI * 2)) * pockets) % pockets] ?? 0;
        const tone = rouletteColor(n);
        color = tone === 'red' ? 'velvet_2' : tone === 'green' ? 'felt_3' : 'ink';
      } else if (d > 0.4) color = 'gold_2';
      else color = d < 0.2 ? 'gold_4' : 'gold_1';
      c.set(x, y, color);
    }
  }
  // La cruz del medio, que asoma hacia arriba.
  c.rect(cx - 1, cy - 4, 2, 3, 'gold_3');
  c.set(cx - 1, cy - 4, 'gold_4');
  // La bolita, quieta en la pista.
  c.set(Math.round(cx + rx * 0.62), Math.round(cy - ry * 0.55), 'white');
}

function rouletteFront(phase: Phase): Rows {
  return drawn(RW, RH, (c) => {
    for (const x of [9, RW - 15]) post(c, x, 20, FELT_Y - 12);
    lowTableFelt(c, RW);
    c.ditherEllipse(RW / 2 + 16, FELT_Y + 10, 24, 4, 'felt_3', 7);
    // Un tapete chico: casillas rojas y negras, y una pila de fichas.
    for (let col = 0; col < 7; col++) {
      for (let row = 0; row < 2; row++) {
        const x = 52 + col * 5;
        const y = FELT_Y + 6 + row * 4;
        c.rect(x, y, 4, 3, (col + row) % 2 === 0 ? 'velvet_2' : 'ink');
        c.hline(x, y, 4, (col + row) % 2 === 0 ? 'velvet_3' : 'night_2');
      }
    }
    c.rect(50, FELT_Y + 5, 2, 9, 'felt_3');
    chipStack(c, RW - 23, FELT_Y + 13, 3, 'rare_special');
    miniWheel(c, 30, FELT_Y + 8, phase);
    lowTableFront(c, RW, RH, phase, ROULETTE_STATION.play);
    drawMarquee(c, 6, 0, RW - 12, 25, phase);
  });
}

// ---- Telas ------------------------------------------------------------------------------------------------
type CoverId = keyof typeof STATION_COVERS;

/** Perfil de lo que hay abajo: puntos (x, y) de 0 a 1 por donde pasa el borde de arriba de la tela. */
const PROFILES: Readonly<Record<CoverId, readonly (readonly [number, number])[]>> = {
  roulette: [
    [0, 0.62],
    [0.05, 0.55],
    [0.14, 0.45],
    [0.17, 0.09],
    [0.26, 0.02],
    [0.7, 0.03],
    [0.83, 0.1],
    [0.86, 0.45],
    [0.95, 0.54],
    [1, 0.62],
  ],
  blackjack: [
    [0, 0.5],
    [0.05, 0.3],
    [0.12, 0.1],
    [0.2, 0.08],
    [0.27, 0.22],
    [0.72, 0.22],
    [0.79, 0.04],
    [0.9, 0.06],
    [0.95, 0.3],
    [1, 0.5],
  ],
  dice: [
    [0, 0.62],
    [0.05, 0.56],
    [0.14, 0.44],
    [0.17, 0.08],
    [0.24, 0.02],
    [0.76, 0.02],
    [0.83, 0.08],
    [0.86, 0.44],
    [0.95, 0.56],
    [1, 0.62],
  ],
  slots: [
    [0, 0.3],
    [0.08, 0.16],
    [0.2, 0.05],
    [0.42, 0.01],
    [0.62, 0.05],
    [0.75, 0.16],
    [0.8, 0.3],
    [0.88, 0.26],
    [0.95, 0.28],
    [1, 0.4],
  ],
  scratch: [
    [0, 0.26],
    [0.03, 0.22],
    [0.06, 0.03],
    [0.12, 0.01],
    [0.88, 0.01],
    [0.94, 0.03],
    [0.97, 0.22],
    [1, 0.26],
  ],
};

function profileAt(points: readonly (readonly [number, number])[], u: number): number {
  for (let i = 1; i < points.length; i++) {
    const [x1 = 1, y1 = 0] = points[i] ?? [];
    const [x0 = 0, y0 = 0] = points[i - 1] ?? [];
    if (u > x1) continue;
    const t = (u - x0) / Math.max(1e-6, x1 - x0);
    const s = t * t * (3 - 2 * t);
    return y0 + (y1 - y0) * s;
  }
  return points[points.length - 1]?.[1] ?? 0;
}

/** Tela de satén violeta con pliegues que caen desde los picos y un ruedo dorado que ondula. */
function cover(id: CoverId): Rows {
  const { w, h } = STATION_COVERS[id];
  const points = PROFILES[id];
  return drawn(w, h, (c) => {
    for (let x = 1; x < w - 1; x++) {
      const u = x / (w - 1);
      const top = Math.round(1 + profileAt(points, u) * (h - 8));
      const slope =
        profileAt(points, Math.min(1, u + 0.02)) - profileAt(points, Math.max(0, u - 0.02));
      const hem = h - 4 + Math.round(Math.sin(x * 0.42) * 1.6);
      for (let y = top; y <= hem; y++) {
        const down = (y - top) / Math.max(1, hem - top);
        // Pliegues: casi lisos arriba, marcados abajo; se abren hacia los costados.
        const spread = (0.5 - u) * down * 9;
        const wave =
          Math.sin((x + spread) * 0.27 + 0.6) * (0.3 + down * 0.6) +
          Math.sin((x - spread) * 0.11 + 2) * 0.35 -
          slope * 2.6;
        let color: PaletteName = 'night_3';
        if (wave < -0.82) color = 'night_1';
        else if (wave < -0.3) color = 'night_2';
        else if (wave > 0.9) color = (x + y) % 2 === 0 ? 'rare_epic' : 'night_3';
        else if (wave > 0.66) color = x % 2 === 0 && y % 4 === x % 4 ? 'rare_epic' : 'night_3';
        if (y < top + 2) color = slope > 0.06 ? 'rare_epic' : 'pastel_lilac';
        if (y > hem - 5 && y <= hem - 3) color = 'gold_3';
        else if (y > hem - 3) color = (x + y) % 2 === 0 ? 'gold_2' : 'gold_1';
        c.set(x, y, color);
      }
    }
    inkOutline(c);
  });
}

// ---- Blackjack ---------------------------------------------------------------------------------------
const { w: BW, h: BH } = BLACKJACK_STATION;
/** Lo alto del frente de la mesa, que sigue la curva del tapete. */
const BJ_APRON = 37;

/** El borde de adelante del tapete en cada x: la media luna vista un poco desde arriba. */
function bjFront(x: number): number {
  const u = (x + 0.5 - BW / 2) / (BW / 2 - 1);
  return Math.round(3 + 23 * Math.sqrt(Math.max(0, 1 - u * u)));
}

/** Una carta chiquita (6×8): de frente con su palo, o de dorso. */
function tinyCard(c: PixelCanvas, x: number, y: number, pip: PaletteName | null): void {
  c.rect(x, y, 6, 8, 'ink');
  if (pip === null) {
    c.rect(x + 1, y + 1, 4, 6, 'velvet_2');
    c.set(x + 2, y + 3, 'velvet_3');
    c.set(x + 3, y + 4, 'velvet_3');
    return;
  }
  c.rect(x + 1, y + 1, 4, 6, 'white');
  c.vline(x + 4, y + 2, 5, 'cream');
  c.set(x + 1, y + 1, pip);
  c.rect(x + 2, y + 3, 2, 2, pip);
}

function blackjackFront(phase: Phase): Rows {
  return drawn(BW, BH, (c) => {
    for (let x = 1; x < BW - 1; x++) {
      const front = bjFront(x);
      const bottom = Math.min(BH - 2, front + BJ_APRON);
      // El tapete, con el canto dorado atrás.
      c.set(x, 2, 'gold_2');
      for (let y = 3; y < front - 3; y++) c.set(x, y, y < 5 ? 'felt_1' : 'felt_2');
      // El apoyabrazos de terciopelo, a lo largo de la curva.
      const rail: PaletteName[] = ['velvet_3', 'velvet_2', 'velvet_2', 'velvet_1'];
      rail.forEach((color, i) => c.set(x, front - 3 + i, color));
      // El frente: moldura dorada, terciopelo y zócalo.
      c.set(x, front + 1, 'gold_4');
      c.set(x, front + 2, 'gold_2');
      c.set(x, front + 3, 'gold_1');
      for (let y = front + 4; y < bottom - 6; y++) c.set(x, y, 'velvet_2');
      c.set(x, bottom - 6, 'ink');
      c.set(x, bottom - 5, 'gold_4');
      for (let y = bottom - 4; y < bottom; y++) c.set(x, y, 'gold_2');
      c.set(x, bottom, 'gold_1');
    }
    c.ditherEllipse(BW / 2, 13, 50, 9, 'felt_3', 6);
    // Sombras: en los costados del frente (la curva se aleja) y bajo la moldura.
    for (let x = 1; x < BW - 1; x++) {
      const front = bjFront(x);
      const side = Math.abs(x + 0.5 - BW / 2) / (BW / 2);
      for (let y = front + 4; y < Math.min(BH - 2, front + BJ_APRON) - 6; y++) {
        if (y < front + 6 && (x + y) % 2 === 0) c.set(x, y, 'velvet_1');
        else if (side > 0.8 && (x + y) % 2 === 0) c.set(x, y, 'velvet_1');
        else if (side > 0.9) c.set(x, y, 'velvet_1');
      }
    }
    // Las bombitas de la moldura, que corren.
    for (let i = 0, x = 6; x < BW - 6; x += 8, i++) {
      c.rect(x, bjFront(x) + 1, 2, 2, i % 2 === phase ? 'white' : 'neon_orange');
    }
    // Sobre el tapete: el zapato, las cartas de la casa y las tuyas, y unas fichas.
    c.rect(101, 5, 15, 8, 'ink');
    c.rect(102, 6, 13, 6, 'fur_orange_1');
    c.hline(102, 6, 13, 'gold_3');
    c.rect(105, 7, 8, 3, 'cream');
    c.hline(105, 7, 8, 'velvet_2');
    c.rect(98, 8, 4, 4, 'ink');
    c.rect(99, 9, 2, 2, 'velvet_2');
    tinyCard(c, 64, 4, 'velvet_2');
    tinyCard(c, 71, 4, null);
    tinyCard(c, 66, 13, 'night_1');
    tinyCard(c, 73, 13, 'velvet_2');
    c.ditherEllipse(83, 17, 4, 2, 'felt_1', 10);
    chipStack(c, 24, 18, 3, 'rare_special');
    chipStack(c, 34, 19, 2, 'rare_mythic');
    // Los dos botones de terciopelo a los lados del frente.
    for (const x of [22, BW - 24]) {
      const y = bjFront(x) + 14;
      c.rect(x - 1, y - 1, 4, 4, 'velvet_1');
      c.rect(x, y, 2, 2, 'gold_3');
    }
    // El cartel con el nombre (oscuro, para que lea el texto dorado) y la placa de JUGAR.
    const { sign, play } = BLACKJACK_STATION;
    c.rect(sign.x - 33, sign.y - 6, 66, 12, 'ink');
    c.rect(sign.x - 32, sign.y - 5, 64, 10, 'gold_2');
    c.hline(sign.x - 32, sign.y - 5, 64, 'gold_4');
    c.rect(sign.x - 30, sign.y - 4, 60, 8, 'ink');
    c.rect(sign.x - 29, sign.y - 3, 58, 6, 'velvet_1');
    playPlate(c, play.x, play.y, 54, 16);
    inkOutline(c);
  });
}

const open = scratchFront(0);
const slotsOpen = slotsFront(0);
const diceOpen = diceFront(0);
const rouletteOpen = rouletteFront(0);
const blackjackOpen = blackjackFront(0);

export const STATION_SPRITES: readonly SpriteDef[] = [
  canvasSprite('station_scratch_back', [SW, SH], {
    open: still(scratchBack),
    closed: still(dimmed(scratchBack)),
  }),
  canvasSprite('station_scratch', [SW, SH], {
    open: { fps: 3, loop: true, frames: [open, scratchFront(1)] },
    closed: still(dimmed(open)),
  }),
  canvasSprite('station_slots', [MW, MH], {
    open: { fps: 4, loop: true, frames: [slotsOpen, slotsFront(1)] },
    closed: still(dimmed(slotsOpen)),
  }),
  canvasSprite('station_dice', [DW, DH], {
    open: { fps: 4, loop: true, frames: [diceOpen, diceFront(1)] },
    closed: still(dimmed(diceOpen)),
  }),
  canvasSprite('station_roulette', [RW, RH], {
    open: { fps: 4, loop: true, frames: [rouletteOpen, rouletteFront(1)] },
    closed: still(dimmed(rouletteOpen)),
  }),
  canvasSprite('station_blackjack', [BW, BH], {
    open: { fps: 4, loop: true, frames: [blackjackOpen, blackjackFront(1)] },
    closed: still(dimmed(blackjackOpen)),
  }),
  ...(Object.keys(STATION_COVERS) as CoverId[]).map((id) =>
    canvasSprite(`cover_${id}`, [STATION_COVERS[id].w, STATION_COVERS[id].h], {
      default: still(cover(id)),
    }),
  ),
];
