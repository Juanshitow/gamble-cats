/**
 * Salón VIP (Hito 7): el escenario en que se transforma el casino al abrir la Tienda VIP.
 *
 * - `bg_vip` (640×360): tapete de terciopelo borgoña con rombos, una galaxia tramada detrás de la
 *   ruleta, la cenefa de arriba y un marco dorado. El juego le hace copias tramadas para que
 *   aparezca de a poco (src/fx/dither.ts).
 * - `bg_vip_rim` (212×212): el aro fijo de la ruleta, dorado, con la pista de la bola y los
 *   medallones de los cuatro palos, cada uno mirando a su rama.
 * - `bg_vip_spin` (8 fotogramas de 182×182 en una tira): la parte que gira: 36 casillas rojas y
 *   negras con separadores dorados y el cono con sus remaches. Entre el fotograma 0 y el 7 avanza
 *   casi dos casillas: en bucle parece girar sin fin y cada fotograma es pixel art limpio (rotar el
 *   sprite en el juego rompería los píxeles).
 */
import { createRng } from '../../src/core/rng.ts';
import { VIP_SUITS } from '../../src/data/vip.ts';
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND } from '../sprites/dsl.ts';
import { TREE_LEGEND, suitIcon } from '../sprites/vipTree.ts';
import { SCREEN } from './casinoLayout.ts';
import { drawValance, mod } from './pieces.ts';
import {
  VIP_CENTER,
  VIP_RIM_SIZE,
  VIP_ROULETTE,
  VIP_SPIN_SIZE,
  suitBadgePoint,
} from './vipLayout.ts';

const W = SCREEN.width;
const H = SCREEN.height;
const SEED = 0x51a1;
/** Radio de la galaxia detrás de la ruleta (se apaga hacia afuera). */
const GALAXY_R = 168;

/** Tramado ordenado 4×4 (Bayer): un píxel se pinta si su umbral queda bajo la densidad. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dithered = (x: number, y: number, density: number): boolean =>
  ((BAYER[mod(y, 4) * 4 + mod(x, 4)] as number) + 0.5) / 16 < density;

/** Cuánto le da la luz (de arriba a la izquierda) a un punto del círculo: de -1 a 1. */
const lightAt = (dx: number, dy: number, d: number): number => -(dx + dy) / (d * Math.SQRT2);

// ---- Fondo -------------------------------------------------------------------------------------

function drawVelvet(c: PixelCanvas): void {
  c.fill('velvet_1');
  // Rombos punteados de terciopelo más claro, con un remache dorado en cada cruce.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const a = mod(x + y, 24);
      const b = mod(x - y, 24);
      if (a === 0 && b === 0) c.set(x, y, 'gold_1');
      else if ((a === 0 || b === 0) && y % 2 === 0) c.set(x, y, 'velvet_2');
    }
  }
}

/** La galaxia: azul de medianoche tramado que se funde con el terciopelo, con estrellas. */
function drawGalaxy(c: PixelCanvas): void {
  const { x: cx, y: cy } = VIP_CENTER;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.15);
      if (d > GALAXY_R) continue;
      const t = d / GALAXY_R;
      if (dithered(x, y, 1.6 - t * 1.7)) c.set(x, y, 'night_1');
      // Un brazo de nebulosa en diagonal, más claro.
      const arm = Math.abs(Math.sin(Math.atan2(y - cy, x - cx) * 2 + t * 4));
      if (t < 0.85 && dithered(x, y, (1 - t) * arm * 0.5)) c.set(x, y, 'night_2');
    }
  }
  const rng = createRng(SEED);
  for (let i = 0; i < 90; i++) {
    const a = rng.next() * Math.PI * 2;
    const r = Math.sqrt(rng.next()) * GALAXY_R * 0.95;
    const x = Math.round(cx + Math.cos(a) * r);
    const y = Math.round(cy + (Math.sin(a) * r) / 1.15);
    const pick = rng.next();
    const color: PaletteName = pick < 0.5 ? 'white' : pick < 0.8 ? 'gold_4' : 'pastel_lilac';
    c.set(x, y, color);
    // Algunas, en cruz.
    if (rng.next() < 0.15) {
      c.set(x - 1, y, 'night_3');
      c.set(x + 1, y, 'night_3');
      c.set(x, y - 1, 'night_3');
      c.set(x, y + 1, 'night_3');
    }
  }
}

/** Marco dorado doble con esquinas, por dentro de los bordes y debajo de la cenefa. */
function drawFrame(c: PixelCanvas): void {
  const top = 30;
  const lines: [number, PaletteName][] = [
    [3, 'ink'],
    [4, 'gold_2'],
    [5, 'gold_3'],
    [6, 'ink'],
  ];
  for (const [inset, color] of lines) {
    c.vline(inset, top, H - top - inset, color);
    c.vline(W - 1 - inset, top, H - top - inset, color);
    c.hline(inset, H - 1 - inset, W - 2 * inset, color);
  }
  // Esquinas de abajo: un rulo dorado.
  for (const x0 of [8, W - 20]) {
    const flip = x0 > W / 2;
    for (let i = 0; i < 12; i++) {
      const x = flip ? x0 + 11 - i : x0 + i;
      c.set(x, H - 9 - Math.round(Math.sqrt(Math.max(0, 36 - (i - 6) ** 2)) * 0.6), 'gold_3');
      c.set(x, H - 8, 'gold_2');
    }
  }
}

export const vipBackground = defineBackground({
  id: 'bg_vip',
  size: [W, H],
  draw: (c) => {
    drawVelvet(c);
    drawGalaxy(c);
    drawFrame(c);
    drawValance(c, 12);
  },
});

// ---- Aro fijo ----------------------------------------------------------------------------------

export const vipRim = defineBackground({
  id: 'bg_vip_rim',
  size: [VIP_RIM_SIZE, VIP_RIM_SIZE],
  transparent: true,
  draw: (c) => {
    const C = VIP_RIM_SIZE / 2;
    const { rimInner, rimOuter } = VIP_ROULETTE;
    c.forEach((x, y) => {
      const dx = x + 0.5 - C;
      const dy = y + 0.5 - C;
      const d = Math.hypot(dx, dy);
      if (d > rimOuter + 0.5 || d <= rimInner - 0.5) return;
      const light = lightAt(dx, dy, d);
      if (d > rimOuter - 0.5) c.set(x, y, 'ink');
      else if (d > rimOuter - 7.5) {
        const color: PaletteName = light > 0.35 ? 'gold_3' : light < -0.4 ? 'gold_1' : 'gold_2';
        c.set(x, y, d > rimOuter - 1.5 && light > 0 ? 'gold_4' : color);
      } else if (d > rimOuter - 8.5) c.set(x, y, 'ink');
      else if (d > rimInner + 0.5) {
        // La pista de la bola: oscura, con un brillo arriba a la izquierda.
        c.set(x, y, light > 0.6 && d > rimInner + 3.5 ? 'night_2' : 'night_1');
      } else c.set(x, y, 'gold_1');
    });
    // Los rombos de la pista (arriba, abajo y a los lados), como en una ruleta de verdad.
    const track = rimInner + 3.5;
    for (const a of [0, 0.5, 1, 1.5]) {
      const px = Math.round(C + Math.cos(a * Math.PI) * track);
      const py = Math.round(C + Math.sin(a * Math.PI) * track);
      c.set(px, py - 1, 'gold_3');
      c.set(px - 1, py, 'gold_3');
      c.set(px, py, 'gold_4');
      c.set(px + 1, py, 'gold_2');
      c.set(px, py + 1, 'gold_2');
    }
    // Los medallones de los palos, cada uno mirando a su rama.
    for (const suit of VIP_SUITS) {
      const p = suitBadgePoint(suit);
      const bx = p.x - VIP_CENTER.x + C;
      const by = p.y - VIP_CENTER.y + C;
      c.forEach((x, y) => {
        const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by);
        if (d <= 10.5) c.set(x, y, d > 9.5 ? 'ink' : d > 7.5 ? 'gold_3' : 'night_1');
      });
      c.stamp(
        suitIcon(suit),
        { ...STD_LEGEND, ...TREE_LEGEND },
        Math.round(bx) - 6,
        Math.round(by) - 6,
      );
    }
  },
});

// ---- Parte que gira ----------------------------------------------------------------------------

function drawSpinFrame(c: PixelCanvas, ox: number, frame: number): void {
  const C = VIP_SPIN_SIZE / 2;
  const { spin, pockets, frames } = VIP_ROULETTE;
  const pocketAngle = (Math.PI * 2) / pockets;
  // Avanza casi dos casillas en el ciclo: el fotograma siguiente al último sería el 0.
  const turn = (frame / frames) * pocketAngle * 2;
  const studs = pockets / 2;
  for (let y = 0; y < VIP_SPIN_SIZE; y++) {
    for (let x = 0; x < VIP_SPIN_SIZE; x++) {
      const dx = x + 0.5 - C;
      const dy = y + 0.5 - C;
      const d = Math.hypot(dx, dy);
      if (d > spin + 0.5) continue;
      const light = lightAt(dx, dy, Math.max(d, 0.001));
      const a = mod(Math.atan2(dy, dx) - turn, Math.PI * 2);
      const i = Math.floor(a / pocketAngle) % pockets;
      const f = a / pocketAngle - Math.floor(a / pocketAngle);
      const edge = Math.min(f, 1 - f) * pocketAngle * d;
      const red = i % 2 === 0;
      let color: PaletteName;
      if (d > spin - 0.5) color = 'ink';
      else if (d >= 72) {
        // Casillas con el número (sin números: a este tamaño no se leen girando).
        if (edge < 0.6) color = light > 0.3 ? 'gold_3' : 'gold_2';
        else if (red) color = light > 0.45 && d > 84 ? 'velvet_3' : 'velvet_2';
        else color = light > 0.45 && d > 84 ? 'night_2' : 'ink';
      } else if (d >= 71) color = 'gold_1';
      else if (d >= 63) {
        // El fondo de las casillas, donde cae la bola.
        color = edge < 0.6 ? 'gold_1' : red ? 'velvet_1' : 'night_1';
      } else if (d >= 59) color = light > 0.3 ? 'gold_3' : light < -0.4 ? 'gold_1' : 'gold_2';
      else {
        // El cono: azul noche, más claro hacia el centro, con remaches que giran.
        color = dithered(x, y, 1 - d / 59) ? 'night_3' : 'night_2';
        const sa = mod(Math.atan2(dy, dx) - turn, Math.PI * 2);
        const sf = (sa / ((Math.PI * 2) / studs)) % 1;
        const sEdge = Math.min(sf, 1 - sf) * ((Math.PI * 2) / studs) * d;
        if (d > 52 && d < 56 && sEdge < 1.5) color = light > 0 ? 'gold_4' : 'gold_3';
      }
      c.set(ox + x, y, color);
    }
  }
}

export const vipSpin = defineBackground({
  id: 'bg_vip_spin',
  size: [VIP_SPIN_SIZE * VIP_ROULETTE.frames, VIP_SPIN_SIZE],
  transparent: true,
  draw: (c) => {
    for (let f = 0; f < VIP_ROULETTE.frames; f++) drawSpinFrame(c, f * VIP_SPIN_SIZE, f);
  },
});
