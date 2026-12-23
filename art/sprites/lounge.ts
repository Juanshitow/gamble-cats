/**
 * La puerta de la Sala VIP en el escenario y los focos de adentro (medidas en loungeLayout.ts):
 *
 * - `lounge_door` (96×124): el arco dorado con sus cortinas. `closed` · `opening` (se corren) · `open`.
 * - `lounge_sign` (126×50): el cartel curvo, sin texto (lo escribe el juego, en cada idioma).
 *   `off` · `on` (las bombitas corren) · `flicker` (parpadea al prenderse por primera vez).
 * - `lounge_title`: el mismo cartel, colgado del techo de la sala.
 * - `lounge_lamp` (11×11): la luz de cada mesa en el arco. `off` · `ready` · `waiting` · `free`.
 * - `lounge_beam`: el haz de un foco.
 */
import {
  BEAM,
  DOOR,
  DOOR_LAMP,
  DOOR_SIGN,
  LOUNGE_TITLE,
  signDrop,
} from '../backgrounds/loungeLayout.ts';
import { foldTone, VELVET } from '../backgrounds/deco.ts';
import { mod } from '../backgrounds/pieces.ts';
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from './canvas.ts';
import { CANVAS_LEGEND, drawn, inkOutline } from './canvasSprite.ts';
import { defineSprite, hold, type AnimDef, type Rows, type SpriteDef } from './dsl.ts';

const GROUP = 'sala vip';

export function canvasSprite(
  id: string,
  size: readonly [number, number],
  animations: Readonly<Record<string, AnimDef>>,
): SpriteDef {
  return defineSprite({
    id,
    group: GROUP,
    size: [size[0], size[1]],
    legend: CANVAS_LEGEND,
    allowOrphans: true,
    animations,
  });
}

export const still = (rows: Rows): AnimDef => ({ fps: 1, loop: false, frames: [rows] });

// ---- El arco y sus cortinas ------------------------------------------------------------------------
const R = DOOR.w / 2;
const INNER = DOOR.hole.w / 2;

/** ¿El píxel está dentro de un arco de medio punto de radio `r` (con sus lados rectos abajo)? */
function inArch(x: number, y: number, r: number): boolean {
  const dx = x + 0.5 - R;
  const dy = y + 0.5 - R;
  return y < R ? dx * dx + dy * dy <= r * r : Math.abs(dx) <= r;
}

/** El pasillo: paredes en penumbra, alfombra roja y la sala brillando al fondo. */
function drawHallway(c: PixelCanvas): void {
  const { h } = DOOR;
  c.rect(DOOR.hole.x, DOOR.hole.y, DOOR.hole.w, h - DOOR.hole.y, 'velvet_0');
  // La luz de la sala llena el pasillo en óvalos, sin tramado.
  c.ellipse(R, 76, 32, 52, 'velvet_1');
  c.ellipse(R, 77, 25, 42, 'gold_0');
  c.ellipse(R, 78, 18, 32, 'gold_1');
  // Molduras que se juntan al fondo.
  for (let i = 0; i <= 24; i++) {
    const y = Math.round(40 + i * 0.75);
    c.set(R - 33 + i, y, 'gold_1');
    c.set(R + 32 - i, y, 'gold_1');
  }
  // Piso y alfombra.
  for (let y = 100; y < h; y++) {
    const t = (y - 100) / (h - 100);
    const floor = Math.round(11 + t * 34);
    c.rect(R - floor, y, floor * 2, 1, 'gold_1');
    const half = Math.round(6 + t * 16);
    c.rect(R - half, y, half * 2, 1, 'velvet_2');
    c.rect(R - Math.round(half * 0.55), y, Math.round(half * 1.1), 1, 'velvet_3');
    c.set(R - half, y, 'gold_3');
    c.set(R + half - 1, y, 'gold_3');
  }
  // La entrada de la sala, al fondo, llena de luz.
  for (let y = 52; y < 101; y++) {
    for (let x = R - 12; x < R + 12; x++) {
      const dx = x + 0.5 - R;
      const dy = y + 0.5 - 63;
      const inside = (r: number): boolean =>
        y < 63 ? dx * dx + dy * dy <= r * r : Math.abs(dx) < r;
      if (inside(8)) c.set(x, y, 'gold_4');
      else if (inside(9.5)) c.set(x, y, 'gold_3');
      else if (inside(11.5)) c.set(x, y, 'ink');
    }
  }
  c.rect(R - 5, 60, 10, 41, 'white');
  c.rect(R - 8, 94, 16, 7, 'gold_3');
}

/**
 * Las cortinas: `t` = 0 cerradas, 1 recogidas a los costados. Cuelgan de una cenefa con festones.
 */
function drawDoorCurtains(c: PixelCanvas, t: number): void {
  const bottom = DOOR.h;
  for (let y = DOOR.hole.y; y < bottom; y++) {
    const tie = 88;
    const tied =
      y < tie
        ? 24 - Math.pow((y - DOOR.hole.y) / (tie - DOOR.hole.y), 1.8) * 17
        : 7 + Math.min(1, (y - tie) / 18) * 5;
    const w = Math.round(INNER + (tied - INNER) * t);
    for (let i = 0; i < w; i++) {
      c.set(DOOR.hole.x + i, y, foldTone(i / w, true));
      c.set(DOOR.w - 1 - DOOR.hole.x - i, y, foldTone(i / w, false));
    }
    c.set(DOOR.hole.x + w - 1, y, 'ink');
    c.set(DOOR.w - DOOR.hole.x - w, y, 'ink');
    if (t > 0.9 && y >= tie - 2 && y <= tie + 1) {
      for (let i = 0; i < w; i++) {
        c.set(DOOR.hole.x + i, y, i % 3 === 0 ? 'gold_2' : 'gold_3');
        c.set(DOOR.w - 1 - DOOR.hole.x - i, y, i % 3 === 0 ? 'gold_2' : 'gold_3');
      }
    }
  }
  // Ruedo dorado.
  if (t < 0.5) {
    c.rect(DOOR.hole.x, bottom - 6, DOOR.hole.w, 2, 'gold_2');
    c.hline(DOOR.hole.x, bottom - 6, DOOR.hole.w, 'gold_3');
  }
  // Cenefa de festones, siempre.
  for (let x = DOOR.hole.x; x < DOOR.w - DOOR.hole.x; x++) {
    const u = (mod(x - DOOR.hole.x, 22) - 11) / 11;
    const edge = 30 + Math.round(7 * Math.sqrt(Math.max(0, 1 - u * u)));
    for (let y = DOOR.hole.y; y < edge; y++) {
      const k = mod(((y - 12) / (edge - 12)) * 3, 1);
      const tone = k < 0.25 ? 1 : k < 0.6 ? (u < 0.3 ? 3 : 2) : 2;
      c.set(x, y, Math.abs(u) > 0.93 ? 'velvet_0' : (VELVET[tone] ?? 'velvet_2'));
    }
    c.set(x, edge, x % 2 === 0 ? 'gold_4' : 'gold_2');
    c.set(x, edge + 1, 'gold_2');
    c.set(x, edge + 2, 'ink');
  }
}

function drawArch(c: PixelCanvas): void {
  const { w, h } = DOOR;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inArch(x, y, R)) {
        c.set(x, y, null);
        continue;
      }
      if (inArch(x, y, INNER)) continue;
      const dx = x + 0.5 - R;
      const r = y < R ? Math.hypot(dx, y + 0.5 - R) : Math.abs(dx);
      const lit = dx < 0 || y < 16;
      // De afuera hacia adentro: moldura dorada, esmalte ciruela con rayitos de oro, y otra moldura.
      const angle = y < R ? Math.atan2(R - y - 0.5, dx) : null;
      const tick =
        angle === null ? mod(y, 8) < 1 : mod((angle / Math.PI) * 36 + 0.5, 1) * r * 0.087 < 1;
      let color: PaletteName;
      if (r > R - 1 || r < INNER + 1) color = 'ink';
      else if (r > R - 2) color = lit ? 'gold_4' : 'gold_3';
      else if (r > R - 3.4) color = lit ? 'gold_3' : 'gold_2';
      else if (r > R - 4.4) color = 'gold_1';
      else if (r > R - 5.4) color = 'ink';
      else if (r < INNER + 2) color = lit ? 'gold_1' : 'gold_3';
      else if (r < INNER + 3.4) color = lit ? 'gold_2' : 'gold_4';
      else if (r < INNER + 4.4) color = 'ink';
      else if (tick) color = lit ? 'gold_2' : 'gold_1';
      else color = r > R - 7 ? 'plum_1' : lit ? 'plum_2' : 'plum_1';
      c.set(x, y, color);
    }
  }
  // Pilares: capitel con carita de gato, tres rombos y base escalonada.
  const face = [
    '.kk.........kk.',
    'klyk.......kyYk',
    'klyykkkkkkkyyYk',
    'klyyyyyyyyyyyYk',
    'klyyyyyyyyyyyYk',
    'kykkkyyyyykkkYk',
    'kyyyykyyykyyyYk',
    'kyyyyyyRyyyyYUk',
    'kYyyykykykyyYUk',
    '.kYyyykykyyYUk.',
    '..kUYYYYYYYUk..',
    '...kkkkkkkkk...',
  ];
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : w - 15;
    const cx = x0 + 7;
    for (let y = 70; y < 106; y += 12) {
      for (let k = -4; k <= 4; k++) {
        const half = Math.round((4 - Math.abs(k)) * 0.75);
        c.hline(cx - half, y + k, half * 2 + 1, k < 0 ? 'gold_3' : 'gold_2');
      }
      c.set(cx, y - 1, 'gold_4');
      c.set(cx, y, 'gold_1');
    }
    c.stamp(
      face,
      { '.': null, k: 'ink', l: 'gold_4', y: 'gold_3', Y: 'gold_2', U: 'gold_1', R: 'velvet_2' },
      x0,
      49,
    );
    c.rect(x0, h - 14, 15, 14, 'ink');
    c.rect(x0 + 2, h - 13, 11, 3, 'gold_2');
    c.hline(x0 + 2, h - 13, 11, 'gold_4');
    c.rect(x0 + 1, h - 9, 13, 8, 'gold_2');
    c.hline(x0 + 1, h - 9, 13, 'gold_4');
    c.hline(x0 + 1, h - 8, 13, 'gold_3');
    c.rect(x0 + 1, h - 3, 13, 2, 'gold_1');
  }
}

const door = (t: number): Rows =>
  drawn(DOOR.w, DOOR.h, (c) => {
    if (t > 0) drawHallway(c);
    drawDoorCurtains(c, t);
    drawArch(c);
  });

// ---- El cartel ---------------------------------------------------------------------------------------
const BAND = 34;

function doorSign(phase: 0 | 1 | null): Rows {
  const { w, h } = DOOR_SIGN;
  const cx = w / 2;
  return drawn(w, h, (c) => {
    for (const dx of [-18, 17]) {
      c.rect(cx + dx - 1, BAND - 2, 4, h + 2 - BAND, 'ink');
      c.rect(cx + dx, BAND - 2, 2, h + 2 - BAND, 'gold_2');
    }
    drawBand(c, phase, 0);
  });
}

/** El mismo cartel adentro de la sala, colgado del techo con dos cadenas. */
function titleSign(phase: 0 | 1): Rows {
  const { w, h, y } = LOUNGE_TITLE;
  return drawn(w, h, (c) => {
    for (const x of [24, w - 26])
      for (let cy = 0; cy < y + 6; cy++) c.rect(x, cy, 2, 1, cy % 4 < 2 ? 'gold_3' : 'gold_1');
    drawBand(c, phase, y);
  });
}

/** La cinta curva con su marco de bombitas, desde la fila `y`. */
function drawBand(c: PixelCanvas, phase: 0 | 1 | null, y: number): void {
  const { w } = DOOR_SIGN;
  const cx = w / 2;
  const signTop = (dx: number): number => y + 1 + signDrop(dx);
  for (let x = 1; x < w - 1; x++) {
    const top = signTop(x + 0.5 - cx);
    const side = x < 6 || x >= w - 6;
    c.vline(x, top, BAND, 'gold_2');
    c.set(x, top, 'gold_4');
    c.set(x, top + BAND - 1, 'gold_1');
    if (side) continue;
    c.vline(x, top + 5, BAND - 10, phase === null ? 'night_1' : 'velvet_1');
    c.set(x, top + 5, 'ink');
    c.set(x, top + BAND - 6, 'ink');
    if (phase !== null) {
      c.vline(x, top + 8, BAND - 16, 'velvet_2');
    }
  }
  c.vline(1, signTop(cx - 1.5), BAND, 'gold_4');
  c.vline(6, 5 + signTop(cx - 6.5), BAND - 10, 'ink');
  c.vline(w - 7, 5 + signTop(cx - 6.5), BAND - 10, 'ink');
  // Bombitas de 2×2 corriendo por el marco.
  const bulb = (bx: number, by: number, i: number): void => {
    const on = phase !== null && mod(i, 2) === phase;
    c.rect(bx, by, 2, 2, phase === null ? 'gold_1' : on ? 'white' : 'neon_orange');
    if (on) c.set(bx + 1, by + 1, 'gold_4');
  };
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const x = Math.round(3 + (i * (w - 8)) / n);
    const top = signTop(x + 1 - cx);
    bulb(x, top + 2, i);
    bulb(x, top + BAND - 4, i + 1);
  }
  for (let i = 1; i <= 3; i++) {
    const by = signTop(cx - 4) + 2 + i * 7;
    bulb(3, by, i);
    bulb(w - 5, by, i);
  }
  inkOutline(c);
}

// ---- Las luces de cada mesa ----------------------------------------------------------------------------
type Lamp = 'off' | 'ready' | 'waiting' | 'free_a' | 'free_b';

function lamp(kind: Lamp): Rows {
  const m = (DOOR_LAMP - 1) / 2 + 0.5;
  const glass: Record<Lamp, [PaletteName, PaletteName]> = {
    off: ['night_2', 'night_3'],
    ready: ['neon_orange', 'gold_4'],
    waiting: ['night_1', 'night_2'],
    free_a: ['rare_mythic', 'pink'],
    free_b: ['gold_3', 'white'],
  };
  return drawn(DOOR_LAMP, DOOR_LAMP, (c) => {
    const [base, light] = glass[kind];
    c.ellipse(m, m, 5.5, 5.5, 'ink');
    c.ellipse(m, m, 4.5, 4.5, kind === 'off' ? 'gold_1' : 'gold_4');
    c.ellipse(m, m, 3.6, 3.6, base);
    if (kind === 'waiting') {
      // Un relojito.
      c.ellipse(m, m, 3.6, 3.6, 'cream');
      c.vline(5, 3, 3, 'ink');
      c.hline(5, 5, 3, 'ink');
      return;
    }
    if (kind === 'off') {
      c.set(4, 4, light);
      return;
    }
    c.ellipse(m, m, 2.4, 2.4, light);
    c.rect(4, 4, 2, 2, 'white');
  });
}

/**
 * El haz: dos conos en escalones limpios. El tramado usa un marrón casi igual de oscuro que la pared,
 * así se lee como luz y no como puntitos.
 */
const beam: Rows = drawn(BEAM.w, BEAM.h, (c) => {
  const cx = BEAM.w / 2;
  for (let y = 0; y < BEAM.h; y++) {
    const t = y / BEAM.h;
    const half = 8 + t * 50;
    for (let x = 0; x < BEAM.w; x++) {
      const u = Math.abs(x + 0.5 - cx) / half;
      // Abajo se va perdiendo: 1 de cada 4 píxeles, para no ensuciar el neón ni los carteles.
      const lit = t < 0.42 ? (x + y) % 2 === 0 : x % 2 === 0 && y % 2 === 0;
      if (u > 1 || t > 0.8 || !lit) continue;
      const core = u < 0.62;
      c.set(x, y, core && t < 0.24 ? 'gold_2' : core && t < 0.6 ? 'gold_1' : 'gold_0');
    }
  }
  c.rect(cx - 7, 0, 14, 1, 'white');
  c.rect(cx - 8, 1, 16, 1, 'gold_4');
});

export const LOUNGE_SPRITES: readonly SpriteDef[] = [
  canvasSprite('lounge_door', [DOOR.w, DOOR.h], {
    closed: still(door(0)),
    opening: { fps: 10, loop: false, frames: [0.08, 0.25, 0.45, 0.65, 0.85, 1].map(door) },
    open: still(door(1)),
  }),
  canvasSprite('lounge_title', [LOUNGE_TITLE.w, LOUNGE_TITLE.h], {
    on: { fps: 3, loop: true, frames: [titleSign(0), titleSign(1)] },
  }),
  canvasSprite('lounge_sign', [DOOR_SIGN.w, DOOR_SIGN.h], {
    off: still(doorSign(null)),
    on: { fps: 3, loop: true, frames: [doorSign(0), doorSign(1)] },
    flicker: {
      fps: 10,
      loop: false,
      frames: [
        hold(doorSign(0), 70),
        hold(doorSign(null), 160),
        hold(doorSign(1), 60),
        hold(doorSign(null), 220),
        hold(doorSign(0), 120),
        hold(doorSign(null), 60),
        hold(doorSign(1), 200),
      ],
    },
  }),
  canvasSprite('lounge_lamp', [DOOR_LAMP, DOOR_LAMP], {
    off: still(lamp('off')),
    ready: still(lamp('ready')),
    waiting: still(lamp('waiting')),
    free: { fps: 4, loop: true, frames: [lamp('free_a'), lamp('free_b')] },
  }),
  canvasSprite('lounge_beam', [BEAM.w, BEAM.h], { default: still(beam) }),
];
