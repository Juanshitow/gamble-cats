/**
 * Fondo del casino, vista FRONTAL (640×360), en estilo art déco felino. De atrás hacia adelante:
 * papel tapiz de abanicos → nicho con forma de cabeza de gato y su cartel de neón → columnas →
 * tragamonedas con orejas → cortinas y cenefa → baranda dorada → fieltro. Los ojos y las bombillas de
 * las tragamonedas se animan aparte (sprite `bg_slot_lights`), encima de este fondo.
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import {
  COLUMNS,
  CUSHION_SIZE,
  FRONT,
  NICHE,
  RAIL_H,
  RAIL_Y,
  SCREEN,
  SLOT_MACHINE,
  STAGE_X,
} from './casinoLayout.ts';
import {
  DECO_SCHEMES,
  drawCatMachine,
  drawColumn,
  drawCurtain,
  drawFanWallpaper,
  drawSwags,
  nicheField,
} from './deco.ts';
import {
  GREEN_LIGHT,
  NEON_CYAN,
  NEON_GOLD,
  NEON_PINK,
  PINK_LIGHT,
  neon,
  neonWord,
  relight,
  type Path,
} from './light.ts';
import { mod } from './pieces.ts';

const W = SCREEN.width;
const H = SCREEN.height;
const DADO_Y = 150;

// ---- Pared y zócalo --------------------------------------------------------------------------------
function drawWall(c: PixelCanvas): void {
  drawFanWallpaper(c, 0, DADO_Y);
  // Moldura y zócalo de paneles déco.
  const trim: readonly PaletteName[] = [
    'ink',
    'gold_3',
    'gold_2',
    'gold_1',
    'ink',
    'gold_1',
    'ink',
  ];
  trim.forEach((color, i) => c.hline(0, DADO_Y + i, W, color));
  c.rect(0, DADO_Y + 7, W, RAIL_Y - DADO_Y - 7, 'night_1');
  for (let x = 4; x < W; x += 26) {
    for (let k = 0; k < 3; k++) {
      const top = DADO_Y + 12 + k * 3;
      c.vline(x + k * 3, top, RAIL_Y - top, 'night_2');
      c.vline(x + 21 - k * 3, top, RAIL_Y - top, 'night_2');
      c.hline(x + k * 3, top, 22 - k * 6, 'night_2');
    }
  }
}

// ---- Nicho -----------------------------------------------------------------------------------------
function drawNiche(c: PixelCanvas): void {
  const field = nicheField();
  const top = NICHE.top - 36;
  // Centro de los rayos: a la altura del pecho de Mamá.
  const cy = 206;
  for (let y = top; y < RAIL_Y; y++) {
    for (let x = STAGE_X - NICHE.half - 12; x < STAGE_X + NICHE.half + 12; x++) {
      const d = field(x, y);
      if (d > 0) {
        const dx = x + 0.5 - STAGE_X;
        const dy = y + 0.5 - cy;
        const ang = (Math.atan2(dy, dx) / Math.PI) * 16 + 0.5;
        const ray = mod(Math.floor(ang), 2) === 0;
        const nearEdge = Math.min(mod(ang, 1), 1 - mod(ang, 1)) * Math.hypot(dx, dy) * 0.196 < 0.55;
        c.set(x, y, nearEdge ? 'gold_0' : ray ? 'plum_1' : 'night_1');
      }
    }
  }
  // Resplandor detrás de Mamá, en anillos.
  relight(c, STAGE_X - NICHE.half, 60, STAGE_X + NICHE.half, RAIL_Y, PINK_LIGHT, (x, y) =>
    field(x, y) > 0 ? 2.2 - Math.hypot((x - STAGE_X) * 0.95, y - 190) / 40 : 0,
  );
  // Marco dorado: moldura de varios filetes alrededor de la silueta.
  for (let y = top; y < RAIL_Y; y++) {
    for (let x = STAGE_X - NICHE.half - 12; x < STAGE_X + NICHE.half + 12; x++) {
      const d = field(x, y);
      if (d > 1.4 || d < -9.4) continue;
      const lit = x < STAGE_X ? 0 : 1;
      const color: PaletteName =
        d > 0
          ? 'ink'
          : d > -1.7
            ? lit === 0
              ? 'gold_2'
              : 'gold_3'
            : d > -2.7
              ? 'gold_4'
              : d > -5
                ? lit === 0
                  ? 'gold_3'
                  : 'gold_2'
                : d > -6
                  ? 'gold_1'
                  : d > -7
                    ? 'ink'
                    : d > -8.4
                      ? 'gold_1'
                      : 'ink';
      c.set(x, y, color);
    }
  }
  // Tubo de neón que sigue el borde por dentro, con su resplandor hacia los dos lados.
  relight(
    c,
    STAGE_X - NICHE.half - 26,
    top,
    STAGE_X + NICHE.half + 26,
    RAIL_Y,
    PINK_LIGHT,
    (x, y) => {
      const d = field(x, y);
      if (d > 1.4) return 1.9 * Math.max(0, 1 - Math.abs(d - 5) / 15);
      return d < -9.4 ? 1.5 * Math.max(0, 1 - (-d - 9) / 15) : 0;
    },
  );
  for (let y = top; y < RAIL_Y; y++) {
    for (let x = STAGE_X - NICHE.half; x < STAGE_X + NICHE.half; x++) {
      const d = field(x, y);
      if (d >= 4 && d < 5) c.set(x, y, 'rare_mythic');
      else if (d >= 5 && d < 6) c.set(x, y, 'pink');
      else if (d >= 6 && d < 7) c.set(x, y, 'rare_mythic');
    }
  }
}

/** El cartel: GAMBLE en celeste y CATS en dorado, más grande. */
function drawSign(c: PixelCanvas): void {
  neon(c, neonWord('GAMBLE', STAGE_X, 72, 12, 14, 5), NEON_CYAN, {
    reach: 9,
    power: 1.6,
    radius: 1.25,
  });
  neon(c, neonWord('CATS', STAGE_X, 93, 19, 21, 7), NEON_GOLD, {
    reach: 11,
    power: 2,
    radius: 1.7,
  });
}

/** Centro del pez: a la derecha de la columna de últimos gatos (CAT_FEED), que no lo tape. */
const FISH_X = 160;

/** Pez de neón en la pared de la izquierda, colgado de dos cadenitas. */
function drawFishSign(c: PixelCanvas): void {
  const at = (pts: Path): Path => pts.map(([px, py]) => [FISH_X + px, 84 + py] as const);
  const curve = (sign: number): Path =>
    Array.from({ length: 17 }, (_, i) => {
      const t = i / 16;
      return [-30 + t * 50, sign * 13 * Math.sin(Math.PI * Math.pow(t, 0.8))] as const;
    });
  for (const px of [-14, 6])
    for (let y = 30; y < 73; y += 3) {
      c.vline(FISH_X + px, y, 2, 'gold_1');
    }
  neon(
    c,
    [
      at(curve(-1)),
      at(curve(1)),
      at([
        [20, 0],
        [32, -10],
        [29, 0],
        [32, 10],
        [20, 0],
      ]),
      at([
        [-15, -7],
        [-12, 0],
        [-15, 7],
      ]),
    ],
    NEON_CYAN,
    { reach: 24, power: 2.4, radius: 1.5 },
  );
  neon(
    c,
    [
      at([
        [-4, -5],
        [-1, 0],
        [-4, 5],
      ]),
      at([
        [4, -5],
        [7, 0],
        [4, 5],
      ]),
    ],
    NEON_PINK,
    { reach: 5, power: 1, radius: 1.2 },
  );
  c.rect(FISH_X - 22, 81, 2, 3, 'white');
}

// ---- Mesa: baranda dorada y fieltro -------------------------------------------------------------
function drawTable(c: PixelCanvas): void {
  const ry = RAIL_Y;
  const rail: readonly PaletteName[] = [
    'ink',
    'gold_4',
    'gold_3',
    'gold_2',
    'gold_2',
    'gold_1',
    'ink',
  ];
  rail.forEach((color, i) => c.hline(0, ry + i, W, color));
  for (let x = 0; x < W; x += 16) {
    // Galón déco grabado en la baranda.
    for (let k = 0; k < 3; k++) {
      c.set(x + 5 + k, ry + 2 + k, 'gold_1');
      c.set(x + 10 - k, ry + 2 + k, 'gold_1');
    }
  }

  const top = ry + RAIL_H;
  c.rect(0, top, W, H - top, 'felt_0');
  // Luz sobre el paño: en óvalos concéntricos, sin ruido.
  relight(
    c,
    0,
    top,
    W,
    H,
    GREEN_LIGHT,
    (x, y) => {
      const d = Math.hypot((x - STAGE_X) / 330, (y - top - 24) / 112);
      return Math.max(0, 3.1 - 2.75 * d);
    },
    0.07,
  );
  // Dibujo impreso: dos arcos dobles y, entre ellos, huellitas.
  const seen = new Set<string>();
  const print = (x: number, y: number): void => {
    const key = `${x},${y}`;
    if (seen.has(key)) return;
    seen.add(key);
    relight(c, x, y, x + 1, y + 1, GREEN_LIGHT, () => 1);
  };
  for (const [rx, ryy] of [
    [236, 84],
    [231, 81],
    [196, 66],
  ] as const) {
    for (let a = 0; a <= 180; a += 0.12) {
      const rad = (a * Math.PI) / 180;
      const y = Math.round(top + 6 + Math.sin(rad) * ryy);
      if (y > top + 2) print(Math.round(STAGE_X + Math.cos(rad) * rx), y);
    }
  }
  const pawPrint = [
    '..#..#..',
    '#.#..#.#',
    '#......#',
    '..####..',
    '.######.',
    '.######.',
    '..#..#..',
  ];
  for (const deg of [20, 38, 56, 124, 142, 160]) {
    const rad = (deg * Math.PI) / 180;
    const px = Math.round(STAGE_X + Math.cos(rad) * 214) - 4;
    const py = Math.round(top + 6 + Math.sin(rad) * 74) - 3;
    pawPrint.forEach((r, dy) => [...r].forEach((ch, dx) => ch === '#' && print(px + dx, py + dy)));
  }
  // Sombra de la baranda y del cojín.
  for (const [dy, n] of [
    [0, 2],
    [1, 1],
    [2, 1],
  ] as const) {
    for (let x = 0; x < W; x++) for (let k = 0; k < n; k++) darkenFelt(c, x, top + dy);
  }
  const bottom = FRONT.cushion.y + CUSHION_SIZE.h;
  for (let y = bottom - 10; y < bottom + 5; y++) {
    for (let x = STAGE_X - 70; x < STAGE_X + 70; x++) {
      const e = Math.pow((x + 0.5 - STAGE_X) / 68, 2) + Math.pow((y + 0.5 - bottom + 3) / 7, 2);
      if (e < 1) darkenFelt(c, x, y);
      if (e < 0.72) darkenFelt(c, x, y);
    }
  }
}

const DARKER: Partial<Record<PaletteName, PaletteName>> = {
  felt_3: 'felt_lit',
  felt_lit: 'felt_2',
  felt_2: 'felt_1',
  felt_1: 'felt_0',
};
function darkenFelt(c: PixelCanvas, x: number, y: number): void {
  const color = c.get(x, y);
  if (color) c.set(x, y, DARKER[color] ?? color);
}

/** Filo de neón en el costado de las máquinas que mira al nicho. */
function rimMachines(c: PixelCanvas): void {
  const { w, h } = SLOT_MACHINE;
  for (const m of FRONT.slotMachines) {
    const left = m.x < STAGE_X;
    if (!left) continue;
    for (let y = m.y + 14; y < m.y + h - 9; y++) {
      for (let x = m.x + w; x > m.x + w - 8; x--) {
        const color = c.get(x, y);
        if (color === 'ink' || color === null) continue;
        if (c.get(x + 1, y) === 'ink') c.set(x, y, m.x > 140 ? 'rare_mythic' : 'plum_3');
        break;
      }
    }
  }
}

export const casinoBackground = defineBackground({
  id: 'bg_casino',
  size: [W, H],
  draw(c) {
    drawWall(c);
    drawFishSign(c);
    drawNiche(c);
    drawSign(c);
    const reels = [
      ['seven', 'seven', 'fish'],
      ['paw', 'fish', 'bell'],
      ['bell', 'paw', 'seven'],
      ['seven', 'bell', 'paw'],
    ] as const;
    FRONT.slotMachines.forEach((m, i) => {
      const scheme = DECO_SCHEMES[i % DECO_SCHEMES.length] ?? DECO_SCHEMES[0];
      if (scheme) drawCatMachine(c, m.x, m.y, scheme, reels[i % reels.length] ?? reels[0]);
    });
    rimMachines(c);
    for (const x of COLUMNS.xs) drawColumn(c, x, 20, RAIL_Y, COLUMNS.w);
    drawCurtain(c, -1, DADO_Y, RAIL_Y);
    drawCurtain(c, 1, DADO_Y, RAIL_Y);
    drawSwags(c);
    drawTable(c);
  },
});
