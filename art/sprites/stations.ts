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
import { DECO_SCHEMES, foldTone, VELVET, type DecoScheme } from '../backgrounds/deco.ts';
import { mod } from '../backgrounds/pieces.ts';
import { rouletteColor } from '../../src/core/minigames/roulette.ts';
import { ROULETTE_WHEEL } from '../../src/data/minigames.ts';
import type { PaletteName } from '../palette.ts';
import { PixelCanvas } from './canvas.ts';
import { dimmed, drawn, inkOutline } from './canvasSprite.ts';
import { DIE_HOUSE, DIE_YOU, drawDie, restingDie, type DieColors } from './cube.ts';
import { STD_LEGEND, type Rows, type SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';
import { catMark, PAW_FOOT } from './objectKit.ts';

type Phase = 0 | 1;

// ---- Piezas que comparten las mesas ----------------------------------------------------------------

/** Neón de cada mesa: el corazón del tubo y su borde. */
type Neon = readonly [core: PaletteName, tube: PaletteName];
interface StationStyle {
  scheme: DecoScheme;
  neon: Neon;
}
const [RED_SCHEME, TEAL_SCHEME, PLUM_SCHEME] = DECO_SCHEMES as [DecoScheme, DecoScheme, DecoScheme];
/** Cada mesa con su esmalte y su neón, como las máquinas del escenario. */
const STYLES = {
  scratch: { scheme: RED_SCHEME, neon: ['white', 'rare_uncommon'] },
  slots: { scheme: RED_SCHEME, neon: ['pink', 'rare_mythic'] },
  dice: { scheme: TEAL_SCHEME, neon: ['white', 'rare_special'] },
  roulette: { scheme: PLUM_SCHEME, neon: ['gold_4', 'neon_orange'] },
  blackjack: { scheme: RED_SCHEME, neon: ['pink', 'rare_mythic'] },
} as const satisfies Record<string, StationStyle>;

/** Una bombita de 2×2, prendida o esperando su turno. */
function bulb(c: PixelCanvas, x: number, y: number, on: boolean): void {
  c.rect(x, y, 2, 2, on ? 'white' : 'neon_orange');
  c.set(x + 1, y + 1, on ? 'gold_4' : 'gold_2');
}

/**
 * Cartel con orejas de gato: marco dorado, fondo de terciopelo y bombitas que corren por los costados y
 * abajo (el texto va encima, en el juego). `at` es el centro del texto e `inner` el alto del terciopelo.
 */
function catSign(
  c: PixelCanvas,
  at: Point,
  w: number,
  inner: number,
  phase: Phase,
  earH = 5,
): void {
  const x = at.x - w / 2;
  const y = at.y - (inner - 1) / 2 - 3;
  const h = inner + 8;
  // Orejas, por detrás de la placa: el lado de afuera casi derecho y el forro rosado.
  for (const side of [-1, 1] as const) {
    const outer = side < 0 ? x + 4 : x + w - 5;
    for (let i = 0; i <= earH; i++) {
      const len = Math.round(((i + 1) / earH) * (earH + 3));
      for (let k = -1; k <= len; k++) {
        const edge = k === -1 || k === len || i === 0;
        const lining = i > 1 && k > 1 && k < len - 1;
        const gold = side < 0 ? 'gold_3' : 'gold_2';
        c.set(outer - side * k, y - earH + i, edge ? 'ink' : lining ? 'plum_3' : gold);
      }
    }
  }
  c.rect(x + 1, y, w - 2, h, 'ink');
  c.rect(x, y + 1, w, h - 2, 'ink');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'gold_2');
  c.hline(x + 1, y + 1, w - 2, 'gold_4');
  c.vline(x + 1, y + 1, h - 2, 'gold_4');
  c.vline(x + w - 2, y + 2, h - 3, 'gold_1');
  c.hline(x + 1, y + h - 2, w - 2, 'gold_1');
  // Terciopelo hundido: sombra arriba, luz abajo.
  c.rect(x + 5, y + 2, w - 10, h - 6, 'ink');
  c.rect(x + 6, y + 3, w - 12, inner, 'velvet_1');
  c.hline(x + 6, y + 3, w - 12, 'velvet_0');
  c.hline(x + 6, y + 2 + inner, w - 12, 'velvet_2');
  const n = Math.round((w - 6) / 7);
  for (let i = 0; i <= n; i++)
    bulb(c, Math.round(x + 2 + (i * (w - 6)) / n), y + h - 4, mod(i, 2) === phase);
  for (let i = 0, by = y + h - 9; by > y + 3; by -= 5, i++) {
    bulb(c, x + 2, by, mod(i, 2) !== phase);
    bulb(c, x + w - 4, by, mod(i + n, 2) !== phase);
  }
}

/** Columnita dorada con anillos. */
function post(c: PixelCanvas, x: number, y: number, h: number): void {
  const flutes: readonly PaletteName[] = ['ink', 'gold_4', 'gold_3', 'gold_1', 'gold_2', 'ink'];
  flutes.forEach((color, i) => c.vline(x + i, y, h, color));
  for (let ry = y + 9; ry < y + h - 4; ry += 16) {
    c.rect(x - 1, ry, 8, 4, 'ink');
    c.rect(x, ry + 1, 6, 2, 'gold_2');
    c.rect(x, ry + 1, 3, 1, 'gold_4');
  }
}

/** Placa de "JUGAR": botón de oro biselado con fondo de terciopelo y un rombo a cada lado. */
function playPlate(c: PixelCanvas, cx: number, cy: number, w: number, h: number): void {
  const x = cx - w / 2;
  const y = cy - h / 2;
  c.rect(x + 1, y, w - 2, h, 'ink');
  c.rect(x, y + 1, w, h - 2, 'ink');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'gold_2');
  c.hline(x + 2, y + 1, w - 4, 'gold_4');
  c.vline(x + 1, y + 2, h - 4, 'gold_4');
  c.hline(x + 1, y + h - 2, w - 2, 'gold_1');
  c.rect(x + 3, y + 3, w - 6, h - 6, 'gold_0');
  c.rect(x + 4, y + 4, w - 8, h - 8, 'velvet_2');
  c.hline(x + 4, y + 4, w - 8, 'velvet_3');
  c.hline(x + 4, y + h - 5, w - 8, 'velvet_1');
  for (const rx of [x + 7, x + w - 8]) {
    c.set(rx, y + h / 2 - 2, 'gold_4');
    c.hline(rx - 1, y + h / 2 - 1, 3, 'gold_3');
    c.set(rx, y + h / 2, 'gold_2');
  }
}

/** Panel esmaltado con un abanico déco que sale de abajo (`cx`), con sombra bajo la moldura. */
function fanPanel(
  c: PixelCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  s: DecoScheme,
  cx: number,
): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const dx = xx + 0.5 - cx;
      const dy = y + h + 6 - yy;
      const ang = (Math.atan2(dy, dx) / Math.PI) * 15;
      const near = Math.min(mod(ang, 1), 1 - mod(ang, 1)) * Math.hypot(dx, dy) * 0.21 < 0.5;
      const ray = mod(Math.floor(ang), 2) === 0;
      const dark = yy < y + 2 || xx > x + w - 4;
      c.set(xx, yy, near ? s.deep : ray ? (dark ? s.dark : s.base) : dark ? s.deep : s.dark);
    }
  }
  c.vline(x, y, h, s.light);
}

/** Tubo de neón acostado, con su brillo sobre el esmalte de abajo. */
function neonTube(c: PixelCanvas, x: number, y: number, w: number, [core, tube]: Neon): void {
  c.rect(x, y, w, 3, 'ink');
  c.hline(x + 1, y, w - 2, tube);
  c.hline(x + 1, y + 1, w - 2, core);
}

/** Base escalonada de oro con una patita de gato en cada punta. */
function pawBase(c: PixelCanvas, x: number, y: number, w: number): void {
  c.rect(x + 3, y, w - 6, 4, 'ink');
  c.hline(x + 4, y + 1, w - 8, 'gold_4');
  c.hline(x + 4, y + 2, w - 8, 'gold_2');
  c.rect(x + 1, y + 3, w - 2, 5, 'ink');
  c.hline(x + 2, y + 4, w - 4, 'gold_3');
  c.hline(x + 2, y + 5, w - 4, 'gold_2');
  c.hline(x + 2, y + 6, w - 4, 'gold_1');
  c.stamp(PAW_FOOT, STD_LEGEND, x, y);
  c.stamp(PAW_FOOT, STD_LEGEND, x + w - 15, y);
}

// ---- Rasca y Gana -------------------------------------------------------------------------------------
const { w: SW, h: SH } = SCRATCH_STATION;
const COUNTER_Y = 92;

/** Boleto de rasca y gana: banda de color y una cabeza de gato plateada para raspar. */
function ticket(c: PixelCanvas, x: number, y: number, color: PaletteName, big = false): void {
  const w = big ? 13 : 9;
  const h = big ? 17 : 12;
  c.rect(x, y, w, h, 'ink');
  c.rect(x + 1, y + 1, w - 2, h - 2, 'cream');
  c.vline(x + w - 2, y + 1, h - 2, 'fur_cream_1');
  c.hline(x + 1, y + h - 2, w - 2, 'fur_cream_1');
  c.rect(x + 1, y + 1, w - 2, big ? 4 : 2, color);
  c.hline(x + 1, y + 1, big ? 5 : 3, 'white');
  c.stamp(catMark(big ? 6 : 5, 'S'), STD_LEGEND, x + (big ? 3 : 2), y + (big ? 7 : 4));
}

const scratchBack: Rows = drawn(SW, SH, (c) => {
  const x = 10;
  const w = SW - 20;
  c.rect(x, 40, w, COUNTER_Y - 40, 'velvet_0');
  // La lamparita de adentro ilumina la pared en óvalos.
  c.ellipse(SW / 2, 66, 40, 34, 'velvet_1');
  c.ellipse(SW / 2, 64, 28, 26, 'gold_0');
  c.rect(0, 0, x, SH, null);
  c.rect(x + w, 0, SW - x - w, SH, null);
  c.rect(0, 0, SW, 40, null);
  c.rect(0, COUNTER_Y, SW, SH - COUNTER_Y, null);
  // Tiras de boletos colgando a los costados.
  const colors: PaletteName[] = ['rare_special', 'rare_mythic', 'rare_uncommon', 'neon_orange'];
  for (const [i, tx] of [13, 23, SW - 32, SW - 22].entries()) {
    for (let k = 0; k < 3; k++) ticket(c, tx, 48 + k * 12, colors[(i + k) % 4] ?? 'rare_special');
  }
});

function scratchFront(phase: Phase): Rows {
  return drawn(SW, SH, (c) => {
    for (const x of [8, SW - 14]) post(c, x, 22, SH - 30);
    // Frente a rayas, cada una con su luz a la izquierda y su sombra a la derecha.
    const top = COUNTER_Y + 11;
    const bottom = SH - 8;
    c.rect(4, COUNTER_Y + 8, SW - 8, bottom - COUNTER_Y - 8, 'ink');
    const red: readonly PaletteName[] = ['velvet_3', 'velvet_2', 'velvet_1', 'velvet_0'];
    const cream: readonly PaletteName[] = ['white', 'cream', 'fur_cream_1', 'fur_cream_0'];
    for (let x = 5; x < SW - 5; x++) {
      const k = Math.floor((x - 5) / 10.2);
      const u = (x - 5) / 10.2 - k;
      const ramp = k % 2 === 0 ? red : cream;
      const tone = u < 0.12 ? 0 : u < 0.72 ? 1 : 2;
      for (let y = top; y < bottom; y++)
        c.set(x, y, ramp[Math.min(3, tone + (y < top + 2 ? 1 : 0))] ?? 'ink');
    }
    // Mostrador dorado con bombitas y, debajo, el tubo de neón.
    c.rect(0, COUNTER_Y, SW, 9, 'ink');
    c.rect(1, COUNTER_Y + 1, SW - 2, 7, 'gold_2');
    c.hline(1, COUNTER_Y + 1, SW - 2, 'gold_4');
    c.hline(1, COUNTER_Y + 2, SW - 2, 'gold_3');
    c.hline(1, COUNTER_Y + 7, SW - 2, 'gold_1');
    for (let i = 0; i < 12; i++) bulb(c, 5 + i * 9, COUNTER_Y + 4, i % 2 === phase);
    neonTube(c, 4, COUNTER_Y + 9, SW - 8, STYLES.scratch.neon);
    pawBase(c, 1, SH - 9, SW - 2);
    playPlate(c, SCRATCH_STATION.play.x, SCRATCH_STATION.play.y, 60, 20);

    // Sobre el mostrador: boletos en abanico y un frasco de monedas.
    ticket(c, 14, COUNTER_Y - 16, 'rare_epic', true);
    ticket(c, 21, COUNTER_Y - 16, 'neon_orange', true);
    ticket(c, SW - 37, COUNTER_Y - 16, 'rare_mythic', true);
    const jar = SW - 24;
    c.rect(jar, COUNTER_Y - 14, 11, 14, 'ink');
    c.rect(jar + 1, COUNTER_Y - 16, 9, 3, 'ink');
    c.hline(jar + 2, COUNTER_Y - 15, 7, 'velvet_3');
    c.rect(jar + 1, COUNTER_Y - 13, 9, 12, 'teal_2');
    for (let i = 0; i < 4; i++) {
      const y = COUNTER_Y - 3 - i * 2;
      c.hline(jar + 1, y, 9, i % 2 === 0 ? 'gold_2' : 'gold_3');
      c.set(jar + 3 + (i % 2) * 3, y, 'gold_4');
      c.hline(jar + 1, y + 1, 9, 'gold_1');
    }
    c.vline(jar + 2, COUNTER_Y - 12, 9, 'white');

    // Toldo: cada paño abombado, con su festón y un ribete de oro.
    for (let x = 0; x < SW; x++) {
      const k = Math.floor(x / 14);
      const u = (mod(x, 14) - 6.5) / 7;
      const drop = Math.round(5 * Math.sqrt(Math.max(0, 1 - u * u)));
      const ramp = k % 2 === 1 ? cream : red;
      const slope = x < 5 ? 5 - x : x >= SW - 5 ? x - (SW - 6) : 0;
      const y0 = 29 + slope;
      const y1 = 43 + drop;
      const side = u > 0.55 ? 1 : 0;
      for (let y = y0; y < y1; y++) {
        const tone = y < y0 + 3 ? 0 : y < 39 ? 1 : 2;
        c.set(x, y, ramp[Math.min(3, tone + side)] ?? 'ink');
      }
      c.set(x, 39, k % 2 === 1 ? 'fur_cream_0' : 'velvet_0');
      c.set(x, y1 - 1, 'gold_3');
      c.set(x, y1, 'gold_1');
      c.set(x, y1 + 1, 'ink');
      c.set(x, y0 - 1, 'ink');
      if (mod(x, 14) === 0) c.vline(x, y0, y1 - y0 + 1, 'ink');
    }
    c.vline(0, 34, 11, 'ink');
    c.vline(SW - 1, 34, 11, 'ink');
    catSign(c, SCRATCH_STATION.sign, SW - 8, 11, phase);
  });
}

// ---- Tragamonedas --------------------------------------------------------------------------------------
const { w: MW, h: MH } = SLOTS_STATION;
/** El gabinete (sin la palanca ni el cartel); arriba, hasta `top`, va el gato. */
const CAB = { x: 10, w: 76, top: 45 } as const;

/** Un siete de 12×14 con brillo, para los rodillos de la máquina. */
function seven(c: PixelCanvas, x: number, y: number): void {
  const legs: [number, number, number, number][] = [
    [0, 0, 11, 4],
    [7, 4, 4, 2],
    [5, 6, 4, 3],
    [4, 9, 4, 5],
  ];
  for (const [dx, dy, w, h] of legs) c.rect(x + dx - 1, y + dy - 1, w + 2, h + 2, 'ink');
  for (const [dx, dy, w, h] of legs) {
    c.rect(x + dx, y + dy, w, h, 'velvet_3');
    c.vline(x + dx + w - 1, y + dy, h, 'velvet_2');
  }
  c.hline(x, y, 10, 'pink');
  c.vline(x + 4, y + 9, 5, 'pink');
  c.hline(x + 1, y + 3, 6, 'velvet_2');
}

function slotsFront(phase: Phase): Rows {
  const { scheme: s, neon } = STYLES.slots;
  return drawn(MW, MH, (c) => {
    const { x: x0, w: bw } = CAB;
    const top = CAB.top + 20;
    // Palanca, atrás del gabinete: caja dorada, varilla de acero y bola roja.
    const lx = x0 + bw;
    c.rect(lx - 2, 104, 9, 18, 'ink');
    c.rect(lx - 2, 105, 8, 16, 'gold_2');
    c.hline(lx - 2, 105, 8, 'gold_4');
    c.vline(lx + 5, 106, 14, 'gold_1');
    c.hline(lx - 2, 120, 8, 'gold_1');
    c.rect(lx + 5, 88, 5, 26, 'ink');
    c.vline(lx + 6, 88, 25, 'white');
    c.vline(lx + 7, 88, 25, 'grey_2');
    c.vline(lx + 8, 88, 25, 'grey_1');
    c.ellipse(lx + 7, 84, 7, 7, 'ink');
    c.ellipse(lx + 7, 84, 6, 6, 'velvet_1');
    c.ellipse(lx + 6.5, 83.5, 5.4, 5.4, 'velvet_2');
    c.ellipse(lx + 6, 83, 4, 4, 'velvet_3');
    c.rect(lx + 4, 80, 2, 2, 'white');

    // Gabinete esmaltado con cantos dorados y un tubo de neón a cada costado.
    c.rect(x0, top, bw, MH - top - 6, 'ink');
    c.rect(x0 + 1, top, bw - 2, MH - top - 7, s.base);
    c.rect(x0 + bw - 12, top, 8, MH - top - 7, s.dark);
    for (const [x, light, dark] of [
      [x0 + 1, 'gold_4', 'gold_2'],
      [x0 + bw - 3, 'gold_2', 'gold_1'],
    ] as const) {
      c.vline(x, top, MH - top - 7, light);
      c.vline(x + 1, top, MH - top - 7, dark);
    }
    for (const x of [x0 + 3, x0 + bw - 6]) {
      c.rect(x, top, 3, MH - top - 7, 'ink');
      c.vline(x, top + 8, MH - top - 22, neon[1]);
      c.vline(x + 1, top + 8, MH - top - 22, neon[0]);
    }

    // Los tres rodillos, en un marco dorado escalonado.
    const wy = top + 9;
    c.rect(x0 + 7, wy - 3, bw - 14, 32, 'ink');
    c.rect(x0 + 8, wy - 2, bw - 16, 30, 'gold_2');
    c.hline(x0 + 8, wy - 2, bw - 16, 'gold_4');
    c.vline(x0 + 8, wy - 2, 30, 'gold_3');
    c.vline(x0 + bw - 9, wy - 1, 29, 'gold_1');
    c.hline(x0 + 8, wy + 27, bw - 16, 'gold_1');
    const drum: readonly PaletteName[] = [
      'fur_cream_0',
      'fur_cream_0',
      'fur_cream_1',
      'fur_cream_1',
    ];
    for (let i = 0; i < 3; i++) {
      const rx = x0 + 10 + i * 19;
      c.rect(rx, wy, 18, 26, 'ink');
      c.rect(rx + 1, wy + 1, 16, 24, 'cream');
      drum.forEach((color, k) => {
        c.hline(rx + 1, wy + 1 + k, 16, color);
        c.hline(rx + 1, wy + 24 - k, 16, color);
      });
      seven(c, rx + 3, wy + 6);
    }
    // Botones de colores, como las máquinas del escenario.
    const buttons: readonly Neon[] = [
      ['rare_special', 'teal_2'],
      ['gold_3', 'gold_2'],
      ['rare_mythic', 'plum_3'],
    ];
    buttons.forEach(([light, dark], i) => {
      const x = SLOTS_STATION.play.x - 18 + i * 13;
      c.rect(x - 1, 104, 12, 6, 'ink');
      c.rect(x, 105, 10, 2, light);
      c.rect(x, 107, 10, 2, dark);
      c.hline(x + 1, 105, 3, 'white');
    });

    playPlate(c, SLOTS_STATION.play.x, SLOTS_STATION.play.y, 58, 18);
    // La bandeja, llena de monedas.
    c.rect(x0 + 11, 131, bw - 22, 11, 'ink');
    c.hline(x0 + 11, 131, bw - 22, 'gold_1');
    for (let i = 0; i < 6; i++) {
      const cx = x0 + 18 + i * 8;
      const cy = 138 - (i % 2);
      c.ellipse(cx, cy, 5, 4, 'ink');
      c.ellipse(cx, cy, 4, 3, 'gold_2');
      c.ellipse(cx - 0.5, cy - 0.5, 3, 2, 'gold_3');
      c.hline(cx - 2, cy - 2, 2, 'gold_4');
    }
    pawBase(c, x0 - 4, MH - 9, bw + 8);
    catSign(c, SLOTS_STATION.sign, 92, 13, phase, 11);
  });
}

// ---- Dados ---------------------------------------------------------------------------------------------
const { w: DW, h: DH } = DICE_STATION;
/** Donde empieza el tapete y donde empieza el frente de las mesas bajas (Dados y Ruleta). */
const FELT_Y = 58;
const APRON_Y = 73;

/** Colores de una ficha vista de costado: luz, cuerpo y sombra. */
type ChipTones = readonly [light: PaletteName, base: PaletteName, dark: PaletteName];
const CHIPS = {
  cyan: ['pastel_blue', 'rare_special', 'teal_2'],
  pink: ['pink', 'rare_mythic', 'plum_3'],
} as const satisfies Record<string, ChipTones>;

/** Una pila de fichas de casino vista de costado. */
function chipStack(c: PixelCanvas, x: number, base: number, n: number, tones: ChipTones): void {
  const [light, body, dark] = tones;
  for (let i = 0; i < n; i++) {
    const y = base - 3 - i * 3;
    c.rect(x, y, 10, 4, 'ink');
    c.rect(x + 1, y + 1, 8, 2, body);
    c.rect(x + 1, y + 1, 2, 1, light);
    c.rect(x + 7, y + 1, 2, 2, dark);
    c.rect(x + 3 + (i % 2) * 2, y + 1, 2, 2, 'white');
  }
  c.hline(x + 1, base - n * 3, 8, light);
}

/** Tapete en perspectiva con su baranda de terciopelo (de FELT_Y a APRON_Y), para las mesas bajas. */
function lowTableFelt(c: PixelCanvas, w: number): void {
  for (let y = FELT_Y; y < APRON_Y; y++) {
    const inset = Math.round(((APRON_Y - y) / (APRON_Y - FELT_Y)) * 7);
    c.hline(inset, y, w - inset * 2, 'ink');
    c.hline(inset + 1, y, w - inset * 2 - 2, y < FELT_Y + 2 ? 'velvet_3' : 'velvet_2');
    c.hline(w - inset - 4, y, 3, 'velvet_1');
    if (y < FELT_Y + 3) continue;
    for (let x = inset + 5; x < w - inset - 5; x++) {
      const d = Math.hypot((x - w / 2) / 46, (y - FELT_Y - 11) / 11);
      const felt: PaletteName = d < 0.55 ? 'felt_lit' : d < 1 ? 'felt_2' : 'felt_1';
      c.set(x, y, y === FELT_Y + 3 ? 'felt_1' : felt);
    }
  }
  c.hline(7, FELT_Y, w - 14, 'ink');
}

/** El frente de una mesa baja: moldura con bombitas, neón, panel de abanico, JUGAR y patitas. */
function lowTableFront(
  c: PixelCanvas,
  w: number,
  h: number,
  phase: Phase,
  play: Point,
  { scheme, neon }: StationStyle,
): void {
  c.rect(0, APRON_Y, w, 10, 'ink');
  c.rect(1, APRON_Y + 1, w - 2, 8, 'gold_2');
  c.hline(1, APRON_Y + 1, w - 2, 'gold_4');
  c.hline(1, APRON_Y + 2, w - 2, 'gold_3');
  c.hline(1, APRON_Y + 8, w - 2, 'gold_1');
  for (let i = 0; i < 11; i++) bulb(c, 6 + i * 9, APRON_Y + 4, i % 2 === phase);
  const y0 = APRON_Y + 13;
  const y1 = h - 8;
  c.rect(1, y0 - 3, w - 2, y1 - y0 + 3, 'ink');
  fanPanel(c, 2, y0, w - 4, y1 - y0, scheme, w / 2);
  neonTube(c, 2, y0 - 3, w - 4, neon);
  pawBase(c, 0, h - 9, w);
  playPlate(c, play.x, play.y, 56, 18);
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
    chipStack(c, 14, FELT_Y + 11, 4, CHIPS.cyan);
    chipStack(c, 23, FELT_Y + 14, 3, CHIPS.pink);
    die(c, 74, FELT_Y + 4, 5, DIE_HOUSE);
    die(c, 87, FELT_Y + 8, 2, DIE_YOU);

    lowTableFront(c, DW, DH, phase, DICE_STATION.play, STYLES.dice);
    catSign(c, DICE_STATION.sign, DW - 12, 9, phase);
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
      else if (d > 0.78) color = ex + ey < -0.5 ? 'gold_4' : ex + ey < 0.5 ? 'gold_3' : 'gold_1';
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
    chipStack(c, RW - 23, FELT_Y + 13, 3, CHIPS.cyan);
    miniWheel(c, 30, FELT_Y + 8, phase);
    lowTableFront(c, RW, RH, phase, ROULETTE_STATION.play, STYLES.roulette);
    catSign(c, ROULETTE_STATION.sign, RW - 12, 9, phase);
  });
}

// ---- Telas ------------------------------------------------------------------------------------------------
type CoverId = keyof typeof STATION_COVERS;

/**
 * Perfil de lo que hay abajo: puntos (x, y) de 0 a 1 por donde pasa el borde de arriba de la tela. Las
 * dos puntas altas son las orejas del cartel.
 */
const PROFILES: Readonly<Record<CoverId, readonly (readonly [number, number])[]>> = {
  roulette: [
    [0, 0.62],
    [0.05, 0.52],
    [0.08, 0.2],
    [0.12, 0.0],
    [0.26, 0.09],
    [0.74, 0.09],
    [0.88, 0.0],
    [0.92, 0.2],
    [0.95, 0.52],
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
    [0.05, 0.52],
    [0.08, 0.2],
    [0.12, 0.0],
    [0.26, 0.09],
    [0.74, 0.09],
    [0.88, 0.0],
    [0.92, 0.2],
    [0.95, 0.52],
    [1, 0.62],
  ],
  slots: [
    [0, 0.34],
    [0.05, 0.12],
    [0.1, 0.02],
    [0.24, 0.13],
    [0.68, 0.13],
    [0.82, 0.02],
    [0.87, 0.14],
    [0.9, 0.28],
    [0.95, 0.27],
    [1, 0.4],
  ],
  scratch: [
    [0, 0.26],
    [0.03, 0.22],
    [0.06, 0.05],
    [0.1, 0.0],
    [0.2, 0.05],
    [0.8, 0.05],
    [0.9, 0.0],
    [0.94, 0.05],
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

/** Satén ciruela, de la sombra a la luz. */
const SATIN: readonly PaletteName[] = ['night_1', 'plum_1', 'plum_2', 'plum_3'];

/** Tela de satén ciruela: los pliegues caen desde las orejas y se abren abajo, con ruedo dorado. */
function cover(id: CoverId): Rows {
  const { w, h } = STATION_COVERS[id];
  const points = PROFILES[id];
  return drawn(w, h, (c) => {
    for (let x = 1; x < w - 1; x++) {
      const u = x / (w - 1);
      const at = (v: number): number => profileAt(points, Math.min(1, Math.max(0, v)));
      const top = Math.round(1 + at(u) * (h - 8));
      const slope = at(u + 0.02) - at(u - 0.02);
      // El ruedo va bien abajo: el precio (que escribe el juego) queda sobre la tela lisa.
      const hem = h - 3 + Math.round(Math.sin(x * 0.42));
      for (let y = top; y <= hem; y++) {
        const down = (y - top) / Math.max(1, hem - top);
        // Los pliegues nacen juntos arriba y se separan hacia el ruedo.
        const spread = x + (0.5 - u) * down * 10;
        const fold = VELVET.indexOf(foldTone(mod(spread, 52) / 52, false));
        // Arriba la tela apoya y queda casi lisa; donde cae a la derecha, en sombra.
        const start = 0.07 + 0.07 * Math.abs(Math.sin(x * 0.19)) + 0.04 * Math.sin(x * 0.53);
        const flat = down < start ? 2 : fold;
        const shade = slope > 0.05 ? 1 : 0;
        c.set(x, y, SATIN[Math.max(0, flat - shade)] ?? 'plum_1');
      }
      c.set(x, top, slope > 0.05 ? 'plum_3' : 'pastel_lilac');
      c.set(x, top + 1, slope > 0.05 ? 'plum_2' : 'plum_3');
      // Ruedo: cordón y flecos.
      c.set(x, hem - 3, 'gold_3');
      c.set(x, hem - 2, 'gold_1');
      for (let y = hem - 1; y <= hem; y++)
        c.set(x, y, (['gold_3', 'gold_2', 'gold_0'] as const)[x % 3] ?? 'gold_2');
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
  const { neon } = STYLES.blackjack;
  return drawn(BW, BH, (c) => {
    for (let x = 1; x < BW - 1; x++) {
      const front = bjFront(x);
      const bottom = Math.min(BH - 2, front + BJ_APRON);
      const side = Math.abs(x + 0.5 - BW / 2) / (BW / 2);
      // El tapete, con el canto dorado atrás y la luz del foco al medio.
      c.set(x, 2, 'gold_3');
      for (let y = 3; y < front - 3; y++) {
        const d = Math.hypot((x - BW / 2) / 64, (y - 12) / 13);
        c.set(x, y, y < 4 || d > 1 ? 'felt_1' : d < 0.6 ? 'felt_lit' : 'felt_2');
      }
      // El apoyabrazos de terciopelo, a lo largo de la curva.
      const rail: PaletteName[] = ['velvet_3', 'velvet_2', 'velvet_1', 'ink'];
      rail.forEach((color, i) => c.set(x, front - 3 + i, color));
      // El frente: moldura dorada, tubo de neón, terciopelo plisado y zócalo.
      const molding: PaletteName[] = ['gold_4', 'gold_2', 'gold_2', 'gold_1', 'ink'];
      molding.forEach((color, i) => c.set(x, front + 1 + i, color));
      c.set(x, front + 6, neon[1]);
      c.set(x, front + 7, neon[0]);
      const fold = VELVET.indexOf(foldTone(mod(x - BW / 2, 36) / 36, x > BW / 2));
      for (let y = front + 8; y < bottom - 6; y++) {
        const dark = (side > 0.82 ? 1 : 0) + (y === front + 8 ? 1 : 0);
        c.set(x, y, VELVET[Math.max(0, fold - dark)] ?? 'velvet_1');
      }
      c.set(x, bottom - 6, 'ink');
      c.set(x, bottom - 5, 'gold_4');
      c.set(x, bottom - 4, 'gold_3');
      c.set(x, bottom - 3, 'gold_2');
      c.set(x, bottom - 2, 'gold_1');
      c.set(x, bottom - 1, 'gold_1');
      c.set(x, bottom, 'gold_0');
    }
    // Las bombitas de la moldura, que corren.
    for (let i = 0, x = 7; x < BW - 7; x += 8, i++) bulb(c, x, bjFront(x) + 2, i % 2 === phase);
    // Sobre el tapete: el zapato, las cartas de la casa y las tuyas, y unas fichas.
    c.rect(101, 4, 15, 9, 'ink');
    c.rect(102, 5, 13, 7, 'fur_orange_1');
    c.hline(102, 5, 13, 'fur_orange_2');
    c.hline(102, 11, 13, 'fur_orange_0');
    c.rect(104, 6, 9, 4, 'ink');
    c.rect(105, 7, 7, 3, 'cream');
    c.hline(105, 7, 7, 'velvet_2');
    c.rect(98, 8, 4, 4, 'ink');
    c.rect(99, 9, 2, 2, 'velvet_2');
    tinyCard(c, 64, 4, 'velvet_2');
    tinyCard(c, 71, 4, null);
    tinyCard(c, 66, 13, 'night_1');
    tinyCard(c, 73, 13, 'velvet_2');
    chipStack(c, 24, 18, 3, CHIPS.cyan);
    chipStack(c, 34, 19, 2, CHIPS.pink);
    // El cartel con el nombre (oscuro, para que lea el texto dorado) y la placa de JUGAR.
    const { sign, play } = BLACKJACK_STATION;
    c.rect(sign.x - 33, sign.y - 6, 66, 12, 'ink');
    c.rect(sign.x - 32, sign.y - 5, 64, 10, 'gold_2');
    c.hline(sign.x - 32, sign.y - 5, 64, 'gold_4');
    c.hline(sign.x - 32, sign.y + 4, 64, 'gold_1');
    c.rect(sign.x - 30, sign.y - 4, 60, 8, 'ink');
    c.rect(sign.x - 29, sign.y - 3, 58, 6, 'velvet_1');
    playPlate(c, play.x, play.y, 56, 16);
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
