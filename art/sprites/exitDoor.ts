/**
 * La salida del casino (medidas en exitLayout.ts):
 *
 * - `exit_door` (96×124): el portón de hierro. `shut` · `thin` (entra un hilo de luz de afuera) · `ajar` (todo
 *   pagado: quedó entreabierta) · `open` (después del final: de par en par, y afuera es de mañana).
 * - `exit_sign` (102×40): el cartel, sin texto (lo escribe el juego, en cada idioma).
 * - `exit_chain` (76×10): `whole` · `left` y `right` (los dos pedazos, para la caída).
 * - `exit_lock` (18×20): un candado con cabeza de gato. `dull` · `next` (el del pagaré en curso: brilla) · `open`.
 */
import { EXIT_CHAIN, EXIT_DOOR, EXIT_LOCK, EXIT_SIGN } from '../backgrounds/exitLayout.ts';
import { mod } from '../backgrounds/pieces.ts';
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from './canvas.ts';
import { CANVAS_LEGEND, drawn, inkOutline } from './canvasSprite.ts';
import { hold, type Rows } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';

const { w: W, h: H, hole } = EXIT_DOOR;
const R = W / 2;
const INNER = hole.w / 2;

const radius = (x: number, y: number): number =>
  y < R ? Math.hypot(x + 0.5 - R, y + 0.5 - R) : Math.abs(x + 0.5 - R);

/** Cuánto se separan las hojas (px de cada lado del medio). */
type Gap = 0 | 1 | 5;

/** Una hoja de hierro: marco, tres paneles hundidos y remaches. `u`: px desde el medio; `lit`: la de la izquierda. */
function leafColor(u: number, y: number, r: number, lit: boolean): PaletteName {
  if (r > INNER - 2) return 'night_1';
  if (r > INNER - 5) return lit ? 'night_3' : 'night_2';
  if (u < 3) return lit ? 'grey_1' : 'night_3';
  // Los travesaños, entre panel y panel.
  const row = mod(y - 23, 36);
  if (row < 5 && y > 22) return row === 0 ? 'grey_1' : row === 4 ? 'ink' : 'night_3';
  if (u < 5 || r > INNER - 6) return 'ink';
  // Rayos déco dentro de cada panel.
  const ray = mod(u * 0.9 + (lit ? row : -row) * 0.55, 9);
  return ray < 1.2 ? 'plum_2' : ray < 4.5 ? 'plum_1' : 'night_2';
}

function door(gap: Gap): Rows {
  return drawn(W, H, (c) => {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const r = radius(x, y);
        if (r > R) continue;
        const dx = x + 0.5 - R;
        const lit = dx < 0;
        if (r <= INNER) {
          const u = Math.abs(dx) - gap;
          if (u < 0) c.set(x, y, outside(Math.abs(dx), gap));
          else if (u < 1) c.set(x, y, gap > 0 ? 'pastel_blue' : 'ink');
          else c.set(x, y, leafColor(u - 1, y, r, lit));
          continue;
        }
        // El marco: hierro, con un vivo de oro gastado.
        const top = lit || y < 14;
        let color: PaletteName = top ? 'grey_1' : 'night_3';
        if (r > R - 1 || r < INNER + 1) color = 'ink';
        else if (r > R - 2) color = top ? 'grey_2' : 'grey_1';
        else if (r > INNER + 2 && r < INNER + 3.2) color = lit ? 'gold_2' : 'gold_1';
        else if (r < INNER + 2) color = 'night_1';
        c.set(x, y, color);
      }
    }
    rivets(c);
    for (const x0 of [0, W - 13]) foot(c, x0);
    if (gap > 0) spill(c, gap);
  });
}

/** Lo que se ve por la rendija: la luz de afuera. */
function outside(d: number, gap: Gap): PaletteName {
  return d < gap * 0.6 ? 'white' : 'pastel_blue';
}

/** Remaches de oro por todo el arco. */
function rivets(c: PixelCanvas): void {
  const at = (x: number, y: number): void => {
    c.rect(x - 1, y - 1, 3, 3, 'ink');
    c.rect(x - 1, y - 1, 2, 2, 'gold_2');
    c.set(x - 1, y - 1, 'gold_4');
  };
  const mid = (R + INNER) / 2 + 1.5;
  for (let deg = 10; deg <= 170; deg += 20) {
    const rad = (deg * Math.PI) / 180;
    at(Math.round(R + Math.cos(rad) * mid - 0.5), Math.round(R - Math.sin(rad) * mid));
  }
  for (let y = 62; y < H - 14; y += 14) {
    at(Math.round(R - mid - 0.5), y);
    at(Math.round(R + mid - 0.5), y);
  }
}

function foot(c: PixelCanvas, x0: number): void {
  c.rect(x0, H - 10, 13, 10, 'ink');
  c.rect(x0 + 1, H - 9, 11, 7, 'night_3');
  c.hline(x0 + 1, H - 9, 11, 'grey_2');
  c.hline(x0 + 1, H - 8, 11, 'grey_1');
  c.rect(x0 + 1, H - 3, 11, 2, 'night_2');
}

/** Lo que se ve con la puerta abierta: el sol asomando entre las casas, y la calle que se va hacia él. */
function morning(x: number, y: number): PaletteName {
  const dx = Math.abs(x + 0.5 - R);
  const street = 84;
  const sun = Math.hypot(dx, y + 0.5 - 74);
  if (y >= street) {
    // La calle, con la franja de sol en el medio.
    const t = (y - street) / (H - street);
    if (dx < 3 + t * 9) return 'white';
    if (dx < 7 + t * 16) return 'gold_4';
    return dx < 13 + t * 20 ? 'cream' : 'fur_cream';
  }
  // Las casas, escalonadas a los costados.
  const roof = dx > 24 ? 44 : dx > 18 ? 56 : dx > 13 ? 66 : 999;
  if (y >= roof) {
    if (y === roof) return 'pink';
    const lamp = mod(y - roof, 9) > 4 && mod(Math.floor(dx), 6) > 2;
    return lamp ? 'gold_4' : 'plum_3';
  }
  if (sun < 10) return 'white';
  if (sun < 14) return 'gold_4';
  if (sun < 26) return 'cream';
  if (sun < 40) return 'fur_cream';
  return sun < 54 ? 'pink' : 'pastel_blue';
}

/** El portón de par en par: las dos hojas, de canto, pegadas a los costados. */
function wideOpen(): Rows {
  const base = door(0);
  const LEAF = 9;
  return drawn(W, H, (c) => {
    c.stamp(base, CANVAS_LEGEND, 0, 0);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const r = radius(x, y);
        if (r > INNER) continue;
        const edge = INNER - Math.abs(x + 0.5 - R);
        const lit = x + 0.5 < R;
        // La hoja se angosta hacia adentro: arriba baja y abajo sube, por la perspectiva.
        const lean = Math.max(0, edge) * 0.55;
        const leaf = edge < LEAF && y < H - 1 - lean && r < INNER - lean * 0.4;
        if (!leaf) c.set(x, y, r > INNER - 1.2 ? 'ink' : morning(x, y));
        else if (edge > LEAF - 1.2) c.set(x, y, 'gold_4');
        else if (edge > LEAF - 2.4) c.set(x, y, 'grey_2');
        else c.set(x, y, mod(y - 23, 36) < 3 ? 'ink' : lit ? 'grey_1' : 'night_3');
      }
  });
}

/** La luz que se derrama por el piso y los bordes de las hojas. */
function spill(c: PixelCanvas, gap: Gap): void {
  if (gap < 5) return;
  for (let y = 26; y < H; y++)
    for (const side of [-1, 1] as const)
      for (let k = 1; k <= 3; k++) {
        const x = Math.round(R - 0.5 + side * (gap + k + 0.5));
        if (c.get(x, y) !== 'ink') c.set(x, y, k === 1 ? 'grey_2' : 'grey_1');
      }
}

// ---- El cartel ---------------------------------------------------------------------------------------
const PLATE_H = 30;
const sign: Rows = drawn(EXIT_SIGN.w, EXIT_SIGN.h, (c) => {
  const { w, h } = EXIT_SIGN;
  // Dos soportes hasta el arco.
  for (const x of [w / 2 - 20, w / 2 + 17]) {
    c.rect(x, PLATE_H + 2, 3, h - PLATE_H - 2, 'grey_1');
    c.vline(x, PLATE_H + 2, h - PLATE_H - 2, 'grey_2');
  }
  // La placa, con orejas de gato en las puntas.
  for (const [x, dir] of [
    [6, 1],
    [w - 7, -1],
  ] as const)
    for (let i = 0; i < 7; i++) c.vline(x + dir * i, 5 - (i < 4 ? i : 6 - i), 6, 'gold_2');
  c.rect(1, 6, w - 2, PLATE_H - 2, 'gold_2');
  c.hline(1, 6, w - 2, 'gold_4');
  c.vline(1, 6, PLATE_H - 2, 'gold_3');
  c.hline(1, PLATE_H + 3, w - 2, 'gold_1');
  c.rect(4, 9, w - 8, PLATE_H - 8, 'ink');
  c.rect(5, 10, w - 10, PLATE_H - 10, 'felt_0');
  c.rect(8, 12, w - 16, PLATE_H - 14, 'felt_1');
  for (const x of [6, w - 8]) for (const y of [11, PLATE_H - 3]) c.rect(x, y, 2, 2, 'gold_3');
  inkOutline(c);
});

// ---- Cadenas y candados --------------------------------------------------------------------------------
/** Eslabones: uno de frente (hueco) y uno de canto (una barrita). */
function chain(from: number, to: number): Rows {
  const { w, h } = EXIT_CHAIN;
  return drawn(w, h, (c) => {
    for (let x = from; x < to; x++) {
      const k = mod(x, 11);
      if (k < 7) {
        const edge = k === 0 || k === 6;
        c.vline(x, edge ? 3 : 2, edge ? 4 : 6, 'grey_1');
        c.set(x, edge ? 3 : 2, 'rare_common');
        if (k > 1 && k < 5) c.vline(x, 4, 2, 'ink');
      } else {
        c.vline(x, 4, 2, 'grey_2');
        c.set(x, 5, 'grey_1');
      }
    }
    inkOutline(c);
  });
}

type Metal = readonly [
  light: PaletteName,
  base: PaletteName,
  shade: PaletteName,
  deep: PaletteName,
];
const BRONZE: Metal = ['gold_3', 'gold_2', 'gold_1', 'gold_0'];
const GOLD: Metal = ['white', 'gold_4', 'gold_3', 'gold_2'];

/** El candado es una cabeza de gato: orejas, dos ojitos y la cerradura de boca. `glint`: por dónde va el brillo. */
function lock([light, base, shade, deep]: Metal, open = false, glint = -9): Rows {
  return drawn(EXIT_LOCK.w, EXIT_LOCK.h, (c) => {
    // El arco de acero; abierto, sube y se suelta de un lado.
    const top = open ? 0 : 2;
    for (let x = 5; x <= 12; x++) {
      const bend = x === 5 || x === 12 ? 2 : x === 6 || x === 11 ? 1 : 0;
      c.rect(x, top + bend, 1, 2, 'grey_2');
    }
    c.rect(5, top + 2, 2, 7 - top, 'rare_common');
    c.rect(11, top + 2, 2, open ? 3 : 7 - top, 'grey_1');
    // Cabeza con orejas.
    for (const [x, dir] of [
      [2, 1],
      [15, -1],
    ] as const)
      for (let i = 0; i < 4; i++) c.vline(x + dir * i, 6 + i, 4, dir > 0 ? base : shade);
    c.ellipse(9, 13, 7.6, 5.6, base);
    for (let y = 7; y < EXIT_LOCK.h; y++)
      for (let x = 1; x < 17; x++) {
        if (c.get(x, y) !== base) continue;
        const lit = -(x - 9) * 0.5 - (y - 13) * 0.8;
        if (lit > 5) c.set(x, y, light);
        else if (lit < -4.4) c.set(x, y, deep);
        else if (lit < -1.6) c.set(x, y, shade);
        if (Math.abs(x + (y - 13) * 0.6 - glint) < 1.4) c.set(x, y, 'white');
      }
    for (const x of [5, 11]) c.rect(x, 11, 2, 2, 'ink');
    c.rect(8, 13, 2, 2, 'ink');
    c.rect(8, 15, 2, 2, 'ink');
    c.set(7, 13, 'ink');
    c.set(10, 13, 'ink');
    inkOutline(c);
  });
}

export const exitDoor = canvasSprite('exit_door', [W, H], {
  shut: still(door(0)),
  thin: still(door(1)),
  ajar: still(door(5)),
  open: still(wideOpen()),
});
export const exitSign = canvasSprite('exit_sign', [EXIT_SIGN.w, EXIT_SIGN.h], {
  default: still(sign),
});
export const exitChain = canvasSprite('exit_chain', [EXIT_CHAIN.w, EXIT_CHAIN.h], {
  whole: still(chain(1, EXIT_CHAIN.w - 1)),
  left: still(chain(1, 34)),
  right: still(chain(42, EXIT_CHAIN.w - 1)),
});
export const exitLock = canvasSprite('exit_lock', [EXIT_LOCK.w, EXIT_LOCK.h], {
  dull: still(lock(BRONZE)),
  next: {
    fps: 14,
    loop: true,
    frames: [hold(lock(GOLD), 26), ...[2, 6, 10, 14].map((x) => lock(GOLD, false, x))],
  },
  open: still(lock(GOLD, true)),
});
