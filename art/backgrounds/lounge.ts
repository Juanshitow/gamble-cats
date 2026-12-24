/**
 * La Sala VIP por dentro (640×360), en estilo art déco felino: papel tapiz borgoña de abanicos, el nicho
 * con forma de cabeza de gato donde atiende el Crupier, columnas con capitel de gato, dos cabezas de
 * neón en la pared (♠ y ♥), fieltro iluminado por charcos y una alfombra que baja de la tarima. Las mesas
 * son sprites aparte (art/sprites/stations.ts), apoyadas en `STATION_SPOTS`.
 *
 * `bg_lounge_curtain`: media cortina para entrar y salir. La otra mitad es su espejo: al cerrarse, las
 * dos arman la cabeza de gato dorada del medio.
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { STD_LEGEND, art } from '../sprites/dsl.ts';
import { SCREEN } from './casinoLayout.ts';
import {
  drawColumn,
  drawCurtain,
  drawFanWallpaper,
  drawSwags,
  foldTone,
  nicheField,
  VELVET,
  type FanTones,
  type NicheShape,
} from './deco.ts';
import {
  darkenFelt,
  GREEN_LIGHT,
  neon,
  NEON_CYAN,
  NEON_PINK,
  PINK_LIGHT,
  relight,
  type LightRamp,
  type NeonColors,
  type Path,
} from './light.ts';
import {
  CURTAIN,
  LOUNGE_EDGE_Y,
  LOUNGE_FLOOR_Y,
  LOUNGE_LAMP_Y,
  NICHE,
  STATION_SPOTS,
} from './loungeLayout.ts';
import { mod } from './pieces.ts';

const W = SCREEN.width;
const H = SCREEN.height;
const CX = W / 2;
const DADO_Y = 168;

// ---- Pared -----------------------------------------------------------------------------------------
export const RED_FANS: FanTones = {
  edge: 'velvet_2',
  side: 'velvet_1',
  ring: 'velvet_1',
  base: 'velvet_0',
  pearl: 'gold_1',
};

function drawWall(c: PixelCanvas): void {
  drawFanWallpaper(c, 0, DADO_Y, RED_FANS);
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
  // Zócalo de paneles escalonados.
  const top = DADO_Y + trim.length;
  c.rect(0, top, W, LOUNGE_FLOOR_Y - top, 'night_1');
  for (let x = 4; x < W; x += 26) {
    for (let k = 0; k < 3; k++) {
      const y = top + 5 + k * 3;
      c.vline(x + k * 3, y, LOUNGE_FLOOR_Y - y, 'velvet_0');
      c.vline(x + 21 - k * 3, y, LOUNGE_FLOOR_Y - y, 'velvet_0');
      c.hline(x + k * 3, y, 22 - k * 6, 'velvet_0');
    }
  }
  c.hline(0, LOUNGE_FLOOR_Y - 3, W, 'gold_2');
  c.hline(0, LOUNGE_FLOOR_Y - 2, W, 'gold_1');
  c.hline(0, LOUNGE_FLOOR_Y - 1, W, 'ink');
}

/** La luz celeste sobre el terciopelo borgoña lo lleva al ciruela. */
const CYAN_ON_RED: LightRamp = {
  velvet_0: 'plum_1',
  velvet_1: 'plum_2',
  plum_1: 'plum_2',
  gold_1: 'gold_2',
};
const CYAN_SIGN: NeonColors = { ...NEON_CYAN, ramp: CYAN_ON_RED };

const HEAD: Path = [
  [-0.82, -1],
  [-0.38, -0.55],
  [0.38, -0.55],
  [0.82, -1],
  [1, -0.05],
  [0.76, 0.6],
  [0.32, 0.88],
  [-0.32, 0.88],
  [-0.76, 0.6],
  [-1, -0.05],
  [-0.82, -1],
];
const HEART: Path = [
  [0, 0.55],
  [-0.46, 0.08],
  [-0.44, -0.2],
  [-0.22, -0.32],
  [0, -0.08],
  [0.22, -0.32],
  [0.44, -0.2],
  [0.46, 0.08],
  [0, 0.55],
];
const SPADE: readonly Path[] = [
  [
    [0, -0.4],
    [-0.46, 0.08],
    [-0.42, 0.32],
    [-0.16, 0.34],
    [0, 0.18],
    [0.16, 0.34],
    [0.42, 0.32],
    [0.46, 0.08],
    [0, -0.4],
  ],
  [
    [0, 0.18],
    [0, 0.6],
  ],
];

const place = (path: Path, cx: number, cy: number, k: number): Path =>
  path.map(([x, y]) => [cx + x * k, cy + y * k] as const);

/** Un cartel: una cabeza de gato de neón de `size` px de radio, con un palo de cartas adentro. */
export function neonCat(
  c: PixelCanvas,
  cx: number,
  cy: number,
  suit: 'spade' | 'heart',
  size = 16,
): void {
  const [head, inner] = suit === 'spade' ? [CYAN_SIGN, NEON_PINK] : [NEON_PINK, CYAN_SIGN];
  const paths = suit === 'spade' ? SPADE : [HEART];
  neon(c, [place(HEAD, cx, cy, size)], head, { reach: size + 6, power: 2.2, radius: 1.4 });
  neon(
    c,
    paths.map((p) => place(p, cx, cy + 1, size - 2)),
    inner,
    { reach: 5, power: 1, radius: 1.2 },
  );
}

/** Dos cabezas de gato de neón, cada una con su palo, entre los focos. */
function drawNeonCats(c: PixelCanvas): void {
  const y = 102;
  const signs = [
    [129, 'spade'],
    [511, 'heart'],
  ] as const;
  for (const [cx, suit] of signs) {
    for (const dx of [-9, 8])
      for (let yy = 26; yy < y - 14; yy += 3) c.vline(cx + dx, yy, 2, 'gold_1');
    neonCat(c, cx, y, suit);
  }
}

// ---- Nicho del Crupier -------------------------------------------------------------------------------
const CAT_NICHE: NicheShape = {
  cx: NICHE.x + NICHE.w / 2,
  half: NICHE.w / 2 - 6,
  top: NICHE.y,
  floor: LOUNGE_FLOOR_Y,
};

function drawNiche(c: PixelCanvas): void {
  const field = nicheField(CAT_NICHE);
  const { cx, half, top, floor } = CAT_NICHE;
  const box = [cx - half - 24, top - 32, cx + half + 24, floor] as const;
  const each = (paint: (x: number, y: number, d: number) => PaletteName | null): void => {
    for (let y = box[1]; y < box[3]; y++)
      for (let x = box[0]; x < box[2]; x++) {
        const color = paint(x, y, field(x, y));
        if (color) c.set(x, y, color);
      }
  };
  // Rayos déco que salen de atrás del Crupier.
  const sunY = floor - 26;
  each((x, y, d) => {
    if (d <= 0) return null;
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - sunY;
    const ang = (Math.atan2(dy, dx) / Math.PI) * 14 + 0.5;
    const near = Math.min(mod(ang, 1), 1 - mod(ang, 1)) * Math.hypot(dx, dy) * 0.224 < 0.5;
    if (Math.hypot(dx, dy) < 9) return 'plum_2';
    return near ? 'gold_0' : mod(Math.floor(ang), 2) === 0 ? 'plum_1' : 'night_1';
  });
  relight(c, ...box, PINK_LIGHT, (x, y) =>
    field(x, y) > 0 ? 2.4 - Math.hypot(x - cx, (y - sunY) * 0.9) / 26 : 0,
  );
  // Marco de oro, con filetes.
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
  // Tubo de neón por dentro del marco, con su luz hacia los dos lados.
  relight(c, ...box, PINK_LIGHT, (x, y) => {
    const d = field(x, y);
    if (d > 1.2) return 1.7 * Math.max(0, 1 - Math.abs(d - 4) / 11);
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

// ---- Piso: fieltro, alfombra y tarima ------------------------------------------------------------------
/** Media anchura de la alfombra en cada fila: se abre hacia ti. */
const carpetHalf = (y: number): number =>
  Math.round(58 + ((y - LOUNGE_FLOOR_Y) / (H - LOUNGE_FLOOR_Y)) * 74);

function drawFloor(c: PixelCanvas): void {
  const top = LOUNGE_FLOOR_Y;
  const edge = LOUNGE_EDGE_Y;
  c.rect(0, top, W, edge - top, 'felt_0');
  // Un charco de luz alrededor de cada mesa, sobre una luz general.
  const spots = Object.values(STATION_SPOTS);
  relight(
    c,
    0,
    top,
    W,
    edge,
    GREEN_LIGHT,
    (x, y) => {
      const pool = Math.max(
        ...spots.map((s) => 3.3 - 2.1 * Math.hypot((x - s.x) / 88, (y - s.y + 2) / 27)),
      );
      return Math.max(1.2 - Math.abs(x - CX) / 900, pool);
    },
    0.07,
  );
  // Sombra de la pared y de cada mesa.
  for (const [dy, n] of [
    [0, 2],
    [1, 1],
    [2, 1],
  ] as const)
    for (let x = 0; x < W; x++) for (let k = 0; k < n; k++) darkenFelt(c, x, top + dy);
  for (const { x: sx, y: sy } of spots) {
    for (let y = sy - 9; y < sy + 8; y++)
      for (let x = sx - 66; x < sx + 66; x++) {
        const e = Math.hypot((x + 0.5 - sx) / 63, (y + 0.5 - sy + 1) / 7);
        if (e < 1) darkenFelt(c, x, y);
        if (e < 0.86) darkenFelt(c, x, y);
      }
  }

  // Frente de la tarima: terciopelo oscuro con una fila de abanicos en relieve.
  c.rect(0, edge + 7, W, H - edge - 7, 'velvet_0');
  for (let y = edge + 8; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = mod(x, 40) - 20 + 0.5;
      const dy = H + 2 - y;
      const d = Math.hypot(dx, dy);
      if (d > 27) continue;
      const blade = mod(Math.floor((Math.atan2(dy, dx) / Math.PI) * 11), 2) === 0;
      c.set(x, y, d > 25.6 ? 'gold_1' : d > 24.4 ? 'ink' : blade ? 'velvet_1' : 'velvet_0');
    }
  }
  c.hline(0, edge + 7, W, 'ink');
  const rail: readonly PaletteName[] = [
    'ink',
    'gold_4',
    'gold_3',
    'gold_2',
    'gold_2',
    'gold_1',
    'ink',
  ];
  rail.forEach((color, i) => c.hline(0, edge + i, W, color));
  for (let x = 0; x < W; x += 16)
    for (let k = 0; k < 3; k++) {
      c.set(x + 5 + k, edge + 2 + k, 'gold_1');
      c.set(x + 10 - k, edge + 2 + k, 'gold_1');
    }
  drawCarpet(c);
}

/** La alfombra: guardas doradas, un camino más claro al medio y una huella bordada. */
function drawCarpet(c: PixelCanvas): void {
  const edge = LOUNGE_EDGE_Y;
  for (let y = LOUNGE_FLOOR_Y; y < H; y++) {
    const half = carpetHalf(y);
    // Al llegar al borde de la tarima dobla y cuelga: ahí le da menos luz.
    const front = y >= edge + 2;
    const fold = y === edge || y === edge + 1;
    for (let x = CX - half; x < CX + half; x++) {
      const d = Math.min(x - (CX - half), CX + half - 1 - x);
      const u = Math.abs(x + 0.5 - CX) / half;
      let color: PaletteName = u < 0.62 ? 'velvet_2' : 'velvet_1';
      if (d === 0) color = 'ink';
      else if (d < 3) color = d === 1 ? 'gold_3' : 'gold_2';
      else if (d === 3) color = 'velvet_0';
      else if (d === 7) color = 'gold_1';
      else if (u >= 0.6 && u < 0.62) color = 'gold_1';
      else if (fold) color = u < 0.62 ? 'velvet_3' : 'velvet_2';
      else if (front) color = u < 0.62 ? 'velvet_1' : 'velvet_0';
      c.set(x, y, color);
    }
  }
  c.hline(CX - carpetHalf(edge + 2) + 4, edge + 2, carpetHalf(edge + 2) * 2 - 8, 'velvet_0');
  // Huella bordada, achatada por la perspectiva.
  const paw = (x: number, y: number, rx: number, ry: number): void => {
    c.ellipse(x, y + 1, rx, ry, 'gold_1');
    c.ellipse(x, y, rx, ry, 'gold_2');
    c.ellipse(x - rx * 0.2, y - ry * 0.25, rx * 0.55, ry * 0.5, 'gold_3');
  };
  paw(CX, 314, 11, 5);
  paw(CX - 17, 309, 5, 3);
  paw(CX - 7, 304, 5, 3);
  paw(CX + 7, 304, 5, 3);
  paw(CX + 17, 309, 5, 3);
}

// ---- Focos ----------------------------------------------------------------------------------------------
/** Foco de bronce con orejas (20×12). Su haz (`lounge_beam`) se prende aparte. */
const lamp = art`
  ...kk..........kk...
  ...klk........kYk...
  ...klyk......kyYk...
  ...klyykkkkkkyyYk...
  ..klyyyyyyyyyyYYUk..
  ..klyyyyyyyyyyYYUk..
  ..klyykkyyyykkYYUk..
  .klyykyykyykyykYYUk.
  .klyyyyyyyyyyyyYYUk.
  .kyYYYYYYYYYYYYUUUk.
  kUUUUUUUUUUUUUUUUUUk
  kkkkkkkkkkkkkkkkkkkk
`;

function drawLamps(c: PixelCanvas): void {
  for (const { x } of Object.values(STATION_SPOTS)) {
    const y = LOUNGE_LAMP_Y - lamp.length;
    c.rect(x - 2, 0, 4, y + 3, 'ink');
    c.vline(x - 1, 0, y + 3, 'gold_3');
    c.vline(x, 0, y + 3, 'gold_1');
    c.stamp(lamp, STD_LEGEND, x - 10, y);
  }
}

export const loungeBackground = defineBackground({
  id: 'bg_lounge',
  size: [W, H],
  draw(c) {
    drawWall(c);
    drawNeonCats(c);
    drawNiche(c);
    for (const x of [CX - 84, CX + 68]) drawColumn(c, x, 20, LOUNGE_FLOOR_Y, 16);
    drawFloor(c);
    const widths = { top: 46, waist: 12, foot: 20 };
    drawCurtain(c, -1, 112, LOUNGE_FLOOR_Y + 8, widths);
    drawCurtain(c, 1, 112, LOUNGE_FLOOR_Y + 8, widths);
    drawSwags(c);
    drawLamps(c);
  },
});

// ---- Telón ------------------------------------------------------------------------------------------------
/** Hasta dónde llega la cabeza de gato del telón, desde el borde de adentro, y su centro. */
const CREST = { y: 168, rx: 58, ry: 48 } as const;

/** Qué tan adentro de la cabeza de gato está un punto (>1 = afuera). `dx`: distancia al borde. */
function crestAt(dx: number, y: number): number {
  const dy = y - CREST.y;
  const head = Math.pow(
    Math.pow(dx / CREST.rx, 2.3) + Math.pow(Math.abs(dy) / CREST.ry, 2.3),
    1 / 2.3,
  );
  // Oreja: por debajo de sus dos lados, medida en la misma escala que la cabeza.
  const outer = (dx - 50 - (dy + 66) * 0.12) / CREST.rx;
  const inner = (-dy - 66 + (50 - dx) * 0.98) / CREST.ry;
  const ear = dy < -10 && dx > 8 ? 1 + Math.max(outer, inner) : 9;
  return Math.min(head, ear);
}

export const loungeCurtain = defineBackground({
  id: 'bg_lounge_curtain',
  size: [CURTAIN.w, CURTAIN.h],
  draw(c) {
    const { w, h } = CURTAIN;
    const span = 110;
    const darker = (color: PaletteName): PaletteName =>
      VELVET[Math.max(0, VELVET.indexOf(color) - 1)] ?? color;
    for (let x = 0; x < w; x++) {
      const fold = foldTone(mod(x, span) / span, Math.floor(x / span) % 2 === 1);
      for (let y = 0; y < h; y++) c.set(x, y, y < 10 ? darker(fold) : fold);
    }
    // Ruedo: galón dorado con rombos y flecos.
    const hem = h - 30;
    c.rect(0, hem - 1, w, 15, 'ink');
    c.hline(0, hem, w, 'gold_4');
    c.hline(0, hem + 1, w, 'gold_3');
    c.rect(0, hem + 2, w, 9, 'velvet_1');
    c.hline(0, hem + 11, w, 'gold_2');
    c.hline(0, hem + 12, w, 'gold_1');
    for (let x = 6; x < w; x += 14)
      for (let k = -3; k <= 3; k++) {
        const r = 3 - Math.abs(k);
        c.hline(x - r, hem + 6 + k, r * 2 + 1, k < 0 ? 'gold_3' : 'gold_2');
      }
    for (let x = 0; x < w; x++)
      c.vline(
        x,
        hem + 14,
        h - hem - 14,
        (['gold_1', 'gold_3', 'gold_2', 'ink'] as const)[x % 4] ?? 'ink',
      );
    // Galón del borde de adentro.
    c.rect(w - 8, 0, 8, h, 'ink');
    c.rect(w - 7, 0, 6, h, 'gold_2');
    c.vline(w - 7, 0, h, 'gold_4');
    c.vline(w - 6, 0, h, 'gold_3');
    c.vline(w - 2, 0, h, 'gold_1');
    for (let y = 3; y < h; y += 8) c.rect(w - 5, y, 2, 3, 'gold_1');

    // Media cabeza de gato dorada: su espejo la completa.
    for (let y = CREST.y - 72; y < CREST.y + 54; y++) {
      for (let x = w - 70; x < w; x++) {
        const dx = w - x - 0.5;
        const v = crestAt(dx, y + 0.5);
        if (v > 1.1) continue;
        const dy = y + 0.5 - (CREST.y + 8);
        const ray = mod(Math.floor((Math.atan2(dy, dx) / Math.PI) * 18 + 0.5), 2) === 0;
        // El aro se apaga de a un tono, de arriba hacia abajo.
        const tone = y < CREST.y - 14 ? 0 : y < CREST.y + 20 ? 1 : 2;
        const color: PaletteName =
          v > 1.07
            ? 'ink'
            : v > 1.03
              ? (['gold_4', 'gold_3', 'gold_2'] as const)[tone]
              : v > 0.95
                ? (['gold_3', 'gold_2', 'gold_1'] as const)[tone]
                : v > 0.92
                  ? 'ink'
                  : v > 0.89
                    ? 'gold_1'
                    : ray
                      ? 'velvet_1'
                      : 'velvet_0';
        c.set(x, y, color);
      }
    }
    // Ojo, nariz, boca y bigotes.
    const ex = w - 25;
    const ey = CREST.y + 2;
    c.ellipse(ex, ey, 12, 9, 'ink');
    c.ellipse(ex, ey, 10.5, 7.5, 'gold_3');
    c.ellipse(ex, ey - 1, 9, 5.5, 'gold_4');
    c.ellipse(ex, ey, 3, 7, 'ink');
    c.rect(ex - 5, ey - 4, 3, 2, 'white');
    c.ellipse(w, CREST.y + 18, 6, 4, 'ink');
    c.ellipse(w, CREST.y + 18, 5, 3, 'pink');
    for (let i = 0; i < 12; i++) {
      const y = CREST.y + 23 + Math.round(4 * Math.sin((i / 11) * Math.PI));
      c.rect(w - 1 - i, y, 1, 2, 'gold_3');
    }
    c.rect(w - 1, CREST.y + 20, 1, 4, 'gold_3');
    for (const k of [0, 1, 2])
      for (let i = 0; i < 20; i++)
        c.set(w - 30 - i, CREST.y + 17 + k * 5 + Math.round((i / 19) * (k - 1) * 5), 'gold_2');
  },
});
