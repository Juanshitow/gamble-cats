/**
 * Árbol Cósmico (Hito 7): el escenario en que se transforma el casino al abrirlo, un cielo nocturno déco.
 *
 * - `bg_vip` (640×360): rayos de luz que salen de atrás de la ruleta, una constelación con forma de gato por rama, la
 *   luna con su gato dormido, el planeta con orejas, nubes en abanico, la cenefa de arriba y un marco de oro. El juego le
 *   hace copias tramadas para que aparezca de a poco (src/fx/dither.ts).
 * - `bg_vip_rim` (212×212): el aro fijo de la ruleta: oro con bombitas, un tubo de neón rosa y los medallones de los
 *   cuatro palos, cada uno mirando a su rama.
 * - `bg_vip_spin` (8 fotogramas de 182×182 en una tira): la parte que gira: 36 casillas rojas y negras con cabecitas de
 *   gato y separadores dorados, y el cono con rayos. Entre el fotograma 0 y el 7 avanza casi dos casillas: en bucle
 *   parece girar sin fin y cada fotograma es pixel art limpio (rotar el sprite en el juego rompería los píxeles).
 */
import { createRng } from '../../src/core/rng.ts';
import { VIP_SUITS } from '../../src/data/vip.ts';
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND } from '../sprites/dsl.ts';
import { TREE_LEGEND, suitIcon } from '../sprites/vipTree.ts';
import { SCREEN } from './casinoLayout.ts';
import { drawSwags } from './deco.ts';
import { mod, plaque } from './pieces.ts';
import {
  cloudBank,
  constellation,
  decoFrame,
  drawRays,
  drawStars,
  moonCat,
  planetCat,
  skyTone,
} from './sky.ts';
import {
  VIP_CENTER,
  VIP_RIM_SIZE,
  VIP_ROULETTE,
  VIP_SPIN_SIZE,
  VIP_ZERO,
  suitBadgePoint,
} from './vipLayout.ts';

const W = SCREEN.width;
const H = SCREEN.height;
const SEED = 0x51a1;
/** Cuánto le da la luz (de arriba a la izquierda) a un punto del círculo: de -1 a 1. */
const lightAt = (dx: number, dy: number, d: number): number => -(dx + dy) / (d * Math.SQRT2);

// ---- Fondo -------------------------------------------------------------------------------------

/** Cuánto se aclara la silueta de cada gato de estrellas. */
const STARS = { glow: 1.1 } as const;

function drawSky(c: PixelCanvas): void {
  // La luz sale de atrás de la ruleta y se apaga hacia los bordes.
  drawRays(c, W, H, VIP_CENTER, 44, (d) => 0.3 + 3.4 * Math.max(0, 1 - (d - 96) / 215) ** 1.5);
  // Una constelación en el hueco de cada rama (♦ ♠ ♥ ♣), y la luna y el planeta a los costados.
  const { x: cx, y: cy } = VIP_CENTER;
  constellation(c, 'sitting', cx - 208, cy - 89, STARS);
  constellation(c, 'stretching', cx + 208, cy - 89, { ...STARS, flip: true });
  constellation(c, 'loaf', cx - 208, cy + 91, STARS);
  constellation(c, 'lucky', cx + 208, cy + 91, { ...STARS, flip: true });
  moonCat(c, cx - 220, cy + 3, 24);
  planetCat(c, cx + 224, cy + 4, 17);
  drawStars(c, createRng(SEED), 150, W, H, (x, y) => Math.hypot(x - cx, y - cy) > 112);
}

export const vipBackground = defineBackground({
  id: 'bg_vip',
  size: [W, H],
  draw: (c) => {
    drawSky(c);
    // Las nubes suben en las esquinas y dejan libre el medio, donde van los botones.
    cloudBank(c, W, H, (x) => H - 18 - 44 * (Math.abs(x - W / 2) / (W / 2)) ** 3);
    decoFrame(c, 2, 28, W - 3, H - 3);
    drawSwags(c);
    plaque(c, 212, 25, 216, 32);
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
    const tube = rimInner + 3.4;
    c.forEach((x, y) => {
      const dx = x + 0.5 - C;
      const dy = y + 0.5 - C;
      const d = Math.hypot(dx, dy);
      if (d > rimOuter + 0.5 || d <= rimInner - 0.5) return;
      const light = lightAt(dx, dy, d);
      const gold = (v: number): PaletteName =>
        v > 0.62 ? 'gold_4' : v > 0.05 ? 'gold_3' : v > -0.6 ? 'gold_2' : 'gold_1';
      if (d > rimOuter - 0.5) c.set(x, y, 'ink');
      // La moldura: el filo de afuera mira a la luz, el canal del medio al revés.
      else if (d > rimOuter - 2) c.set(x, y, gold(light + 0.35));
      else if (d > rimOuter - 6) c.set(x, y, gold(-light * 0.8 - 0.15));
      else if (d > rimOuter - 7.5) c.set(x, y, gold(light));
      else if (d > rimOuter - 8.5) c.set(x, y, 'ink');
      // El tubo de neón, en su canaleta oscura.
      else if (Math.abs(d - tube) < 0.75) c.set(x, y, 'pink');
      else if (Math.abs(d - tube) < 1.8) c.set(x, y, 'rare_mythic');
      else if (d > rimInner + 0.5) c.set(x, y, 'plum_2');
      else c.set(x, y, 'gold_1');
    });
    // Las bombitas, en el canal del oro (menos donde van los medallones y el cero verde).
    const taken = [...VIP_SUITS.map((s) => suitBadgePoint(s)), VIP_ZERO];
    for (let i = 0; i < 40; i++) {
      const a = ((i + 0.5) / 40) * Math.PI * 2;
      const [bx, by] = [Math.cos(a) * (rimOuter - 4), Math.sin(a) * (rimOuter - 4)];
      const near = (p: { x: number; y: number }): boolean =>
        Math.hypot(p.x - VIP_CENTER.x - bx, p.y - VIP_CENTER.y - by) < 16;
      if (taken.some(near)) continue;
      const [px, py] = [Math.round(C + bx - 0.5), Math.round(C + by - 0.5)];
      c.rect(px - 1, py - 1, 3, 3, 'neon_orange');
      c.rect(px - 1, py, 3, 1, 'gold_4');
      c.rect(px, py - 1, 1, 3, 'gold_4');
      c.set(px, py, 'white');
    }
    // Los medallones de los palos, cada uno mirando a su rama.
    for (const suit of VIP_SUITS) {
      const p = suitBadgePoint(suit);
      const bx = p.x - VIP_CENTER.x + C;
      const by = p.y - VIP_CENTER.y + C;
      c.forEach((x, y) => {
        const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by);
        const up = -(x + 0.5 - bx) - (y + 0.5 - by) > 0;
        const edge: PaletteName = d > 8.6 ? (up ? 'gold_4' : 'gold_2') : up ? 'gold_2' : 'gold_3';
        if (d <= 10.8) c.set(x, y, d > 9.8 ? 'ink' : d > 7.5 ? edge : 'night_1');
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
  const cone = 59;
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
        else {
          // Una cabecita de gato grabada en cada casilla, mirando hacia afuera.
          const [u, v] = [(f - 0.5) * pocketAngle * d, d - 80.5];
          const face = Math.hypot(u / 3.1, (v + 0.6) / 2.6) < 1;
          const ear = v > 0 && v < 3.6 && Math.abs(Math.abs(u) - 2) < 1.5 - v * 0.35;
          const cat = face || ear;
          if (red) color = cat ? 'velvet_3' : light > 0.2 ? 'velvet_2' : 'velvet_1';
          else color = cat ? 'night_3' : light > 0.2 ? 'night_1' : 'ink';
        }
      } else if (d >= 71) color = 'gold_1';
      else if (d >= 63) {
        // El fondo de las casillas, donde cae la bola.
        color = edge < 0.6 ? 'gold_1' : red ? 'velvet_1' : 'night_1';
      } else if (d >= cone) color = light > 0.3 ? 'gold_3' : light < -0.4 ? 'gold_1' : 'gold_2';
      else {
        // El cono: rayos que giran, más claros hacia el medio, como la luz de atrás.
        const ray = mod(Math.floor((a / (Math.PI * 2)) * pockets), 2);
        const glow = 2.1 + 2 * (1 - d / cone) + (ray ? 0.85 : 0) - (d > cone - 3 ? 1.2 : 0);
        color = skyTone(x, y, glow, 0.1);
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
