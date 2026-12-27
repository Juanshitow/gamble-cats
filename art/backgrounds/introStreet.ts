/**
 * Página 1 de la intro (`bg_intro_street`): noche de lluvia frente al casino, en primera persona. El edificio es una
 * cara de gato: las orejas son el techo, dos ventanas redondas son los ojos, los bigotes son tubos de neón y la puerta,
 * la boca. Tus patitas empujan. La lluvia la pone el juego (scenes/intro/street.ts).
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, PixelCanvas } from '../sprites/canvas.ts';
import { CAT_STAMP } from '../sprites/objectKit.ts';
import {
  dome,
  furEdge,
  neonEdge,
  paint,
  part,
  triangle,
  tube,
  type P,
  type Ramp,
} from '../sprites/sculpt.ts';
import { nicheField } from './deco.ts';
import { INTRO_ART, INTRO_STREET } from './introLayout.ts';
import {
  neon,
  NEON_CYAN,
  NEON_GOLD,
  NEON_PINK,
  neonWord,
  PINK_LIGHT,
  relight,
  type LightRamp,
  type Path,
} from './light.ts';
import { mod } from './pieces.ts';
import { drawRays, fanCloud } from './sky.ts';

const { w: W, h: H } = INTRO_ART;
const CX = W / 2;
/** Donde el edificio toca la vereda. */
const GROUND = 262;

/** La luz cálida que sale por la puerta y la de los faroles. */
const WARM_LIGHT: LightRamp = {
  ink: 'night_1',
  night_1: 'gold_0',
  night_2: 'gold_1',
  night_3: 'gold_1',
  plum_1: 'gold_0',
  plum_2: 'fur_orange_0',
  velvet_0: 'gold_0',
  velvet_1: 'velvet_2',
  velvet_2: 'velvet_3',
  velvet_3: 'neon_orange',
  gold_0: 'gold_1',
  gold_1: 'gold_2',
  gold_2: 'gold_3',
  gold_3: 'gold_4',
};

/** Un azar fijo para el dibujo (0 a 1), siempre el mismo para el mismo lugar. */
function noise(a: number, b: number): number {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

// ---- El cielo y la calle ---------------------------------------------------------------------------

interface Block {
  x: number;
  w: number;
  top: number;
  /** Ventanas encendidas: columna y fila. */
  lit: readonly (readonly [number, number])[];
}
const BLOCKS: readonly Block[] = [
  {
    x: 60,
    w: 84,
    top: 92,
    lit: [
      [1, 2],
      [4, 5],
      [3, 0],
    ],
  },
  {
    x: -6,
    w: 78,
    top: 128,
    lit: [
      [3, 1],
      [1, 4],
    ],
  },
  { x: 118, w: 70, top: 142, lit: [[1, 1]] },
  {
    x: 498,
    w: 82,
    top: 84,
    lit: [
      [2, 1],
      [4, 3],
      [1, 5],
    ],
  },
  {
    x: 566,
    w: 80,
    top: 120,
    lit: [
      [1, 2],
      [3, 5],
    ],
  },
  { x: 452, w: 66, top: 138, lit: [[3, 2]] },
];

function drawSky(c: PixelCanvas): void {
  drawRays(c, W, GROUND, { x: CX, y: 168 }, 30, (d) => 3.3 - d / 92);
  // Nubes de tormenta: medios abanicos con la panza plana, de donde cae la lluvia.
  for (const [x, y, r] of [
    [22, 58, 34],
    [138, 58, 26],
    [82, 58, 46],
    [502, 48, 24],
    [614, 48, 36],
    [554, 48, 44],
  ] as const)
    fanCloud(c, x, y, r, ['night_3', 'night_2', 'night_1', 'night_2'], 'grey_1');
}

function drawBlock(c: PixelCanvas, { x, w, top, lit }: Block): void {
  c.rect(x, top, w, GROUND - top, 'night_1');
  // Cornisa escalonada y orejas de gato en el techo.
  c.rect(x - 2, top - 3, w + 4, 4, 'night_2');
  c.hline(x - 2, top - 3, w + 4, 'night_3');
  for (const [ear, dir] of [
    [x + 4, 1],
    [x + w - 5, -1],
  ] as const)
    for (let i = 0; i < 12; i++) c.vline(ear + dir * i, top - 3 - (12 - i), 12 - i, 'night_1');
  // El borde que mira al casino recibe su neón.
  const near = x + w / 2 < CX ? x + w - 1 : x;
  c.vline(near, top + 1, GROUND - top, 'plum_2');
  for (let row = 0; top + 12 + row * 20 < GROUND - 26; row++)
    for (let col = 0; 8 + col * 15 < w - 10; col++) {
      const [wx, wy] = [x + 8 + col * 15, top + 12 + row * 20];
      const on = lit.some(([a, b]) => a === col && b === row);
      c.rect(wx - 1, wy - 1, 9, 13, 'ink');
      c.rect(wx, wy, 7, 11, on ? 'gold_2' : 'night_2');
      if (on) {
        c.rect(wx, wy, 7, 4, 'gold_3');
        c.vline(wx + 3, wy, 11, 'gold_1');
        c.hline(wx, wy + 5, 7, 'gold_1');
      } else c.hline(wx, wy, 7, 'night_3');
    }
}

/** Un farol con orejas y su cono de luz. */
function drawLamp(c: PixelCanvas, x: number): void {
  const top = 150;
  relight(c, x - 46, top - 34, x + 46, GROUND, WARM_LIGHT, (px, py) => {
    const [dx, dy] = [Math.abs(px + 0.5 - x), py - top];
    const halo = 2.2 * Math.max(0, 1 - Math.hypot(dx, dy) / 32);
    const cone = dy > 6 && dx < 8 + dy * 0.3 ? 1 - dy / 170 : 0;
    return Math.max(halo, cone);
  });
  const pole: readonly PaletteName[] = ['ink', 'gold_1', 'night_3', 'night_1', 'ink'];
  pole.forEach((color, i) => c.vline(x - 2 + i, top + 12, GROUND + 4 - top - 12, color));
  for (const [y, half] of [
    [top + 12, 5],
    [top + 34, 4],
    [GROUND - 16, 5],
    [GROUND, 7],
  ] as const) {
    c.rect(x - half, y - 1, half * 2 + 1, 5, 'ink');
    c.rect(x - half + 1, y, half * 2 - 1, 3, 'gold_2');
    c.hline(x - half + 1, y, half * 2 - 1, 'gold_3');
  }
  // La lámpara: una cabecita de gato de vidrio.
  part(c, (p) => {
    for (const side of [-1, 1] as const)
      paint(
        p,
        triangle([x + side * 9, top - 18], [x + side * 2, top - 8], [x + side * 10, top - 5]),
        {
          ramp: ['gold_3', 'gold_2', 'gold_1', 'gold_0'],
        },
      );
    paint(p, dome(x + 0.5, top, 11, 10, 2.6), { ramp: ['white', 'gold_4', 'gold_4', 'gold_3'] });
  });
  c.hline(x - 10, top + 8, 21, 'gold_1');
  c.rect(x - 5, top - 1, 2, 3, 'gold_1');
  c.rect(x + 4, top - 1, 2, 3, 'gold_1');
  c.rect(x, top + 3, 1, 2, 'gold_1');
}

// ---- El casino --------------------------------------------------------------------------------------

const FACE = { cx: CX, half: 150, top: 50, floor: GROUND } as const;
const EYE = { dx: 78, y: 124, r: 23 } as const;
const WHISKERS: readonly Path[] = [-1, 1].flatMap((side) =>
  (
    [
      [96, 150, 196, 132],
      [92, 162, 204, 160],
      [96, 174, 196, 188],
    ] as const
  ).map(([x0, y0, x1, y1]): Path => [
    [CX + side * x0, y0],
    [CX + side * ((x0 + x1) / 2), (y0 + y1) / 2 - 2],
    [CX + side * x1, y1],
  ]),
);

function drawFacade(c: PixelCanvas, field: (x: number, y: number) => number): void {
  for (let y = 0; y < GROUND; y++)
    for (let x = CX - FACE.half - 12; x < CX + FACE.half + 12; x++) {
      const d = field(x, y);
      if (d <= 0) {
        if (d > -2.4) c.set(x, y, 'ink');
        continue;
      }
      // Un filete de oro, el canal del neón y la pared de bloques.
      if (d < 4) {
        c.set(x, y, d < 1.4 ? 'gold_3' : d < 2.8 ? 'gold_2' : 'gold_1');
        continue;
      }
      if (d < 6 || (d >= 11 && d < 12.4)) {
        c.set(x, y, d < 6 ? 'ink' : 'night_1');
        continue;
      }
      const row = Math.floor(y / 11);
      const col = mod(x - CX + (row % 2) * 13, 26);
      const seam = y % 11 === 0 || col === 0;
      const lit = y % 11 === 1 || col === 1;
      c.set(x, y, seam ? 'ink' : lit ? 'night_3' : 'night_2');
    }
  // Las orejas por dentro, forradas de rojo.
  for (let y = 0; y < 86; y++)
    for (let x = CX - FACE.half; x < CX + FACE.half; x++) {
      const dx = Math.abs(x + 0.5 - CX);
      if (field(x, y) < 15 || dx < 78 || y > 86 - (dx - 78) * 0.2) continue;
      const fold = mod(Math.floor(dx + y * 0.35), 7);
      c.set(x, y, fold === 0 ? 'velvet_0' : fold < 3 ? 'velvet_2' : 'velvet_1');
    }
  // El tubo rosa que recorre toda la cabeza, y su luz en la pared.
  relight(c, CX - FACE.half, 0, CX + FACE.half, GROUND, PINK_LIGHT, (x, y) => {
    const d = field(x, y);
    return d < 6 ? 0 : 2.1 * Math.max(0, 1 - Math.abs(d - 8.5) / 20);
  });
  for (let y = 0; y < GROUND; y++)
    for (let x = CX - FACE.half; x < CX + FACE.half; x++) {
      const d = field(x, y);
      if (d >= 7 && d < 10) c.set(x, y, d >= 8 && d < 9 ? 'pink' : 'rare_mythic');
    }
}

/** El cartel. Apagado, quedan los tubos grises. */
function drawSign(c: PixelCanvas, on: boolean): void {
  const words = [
    { paths: neonWord('GAMBLE', CX, 62, 15, 15, 5), colors: NEON_CYAN },
    { paths: neonWord('CATS', CX, 82, 20, 19, 6), colors: NEON_GOLD },
  ];
  for (const { paths, colors } of words) {
    if (on) neon(c, paths, colors, { reach: 13, power: 2.2, radius: 1.5 });
    else neon(c, paths, { core: 'grey_1', tube: 'night_3', ramp: {} }, { reach: 3, radius: 1.5 });
  }
}

/** Las ventanas redondas: dos ojos de vidrio amarillo con la pupila finita. */
function drawEyes(c: PixelCanvas, closed: number): void {
  for (const side of [-1, 1] as const) {
    const cx = CX + side * EYE.dx;
    const { y: cy, r } = EYE;
    const lid = closed === 2 ? cy + 11 : closed === 1 ? cy - 1 : cy - 13;
    if (closed < 2)
      relight(c, cx - 36, cy - 36, cx + 36, cy + 36, WARM_LIGHT, (x, y) => {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        return d < r ? 0 : (closed === 1 ? 0.9 : 1.5) * Math.max(0, 1 - (d - r) / 12);
      });
    for (let y = cy - r - 1; y <= cy + r; y++)
      for (let x = cx - r - 1; x <= cx + r; x++) {
        const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
        const d = Math.hypot(dx, dy);
        if (d > r) continue;
        const light = -dx * 0.5 - dy * 0.8;
        if (d > r - 1.2 || (d > r - 5 && d < r - 4)) {
          c.set(x, y, 'ink');
          continue;
        }
        if (d >= r - 4) {
          c.set(x, y, light > 10 ? 'gold_4' : light > -6 ? 'gold_3' : 'gold_1');
          continue;
        }
        // El párpado cae hacia la nariz: el edificio te mira con ganas.
        const edge =
          lid - side * dx * (closed === 2 ? 0 : 0.22) + (closed === 2 ? -((dx / 8) ** 2) : 0);
        if (y < edge) {
          c.set(x, y, y > edge - 2 ? 'ink' : mod(x - cx, 6) === 0 ? 'plum_1' : 'plum_2');
          continue;
        }
        const slit = Math.abs(dx) < 3.4 * Math.sqrt(Math.max(0, 1 - (dy / 17) ** 2));
        const spokes =
          Math.abs(d - 11.5) < 0.5 || (Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.6 && d > 11);
        let color: PaletteName = dy < -6 ? 'neon_orange' : dy < 7 ? 'gold_3' : 'gold_4';
        if (spokes) color = 'gold_2';
        if (slit) color = 'ink';
        if (Math.hypot(dx + 7, dy + 5) < 3) color = 'white';
        c.set(x, y, color);
      }
  }
}

/** La marquesina: el hocico, con la nariz de neón apoyada encima y bombitas en el borde. */
function drawMuzzle(c: PixelCanvas): void {
  const [dx, cy, rx, ry] = [27, 151, 32, 18];
  const lobe = (side: number, grow: number) => dome(CX + side * dx, cy, rx + grow, ry + grow, 2.2);
  for (const side of [-1, 1]) {
    part(c, (p) =>
      paint(p, lobe(side, 0), {
        ramp: ['gold_4', 'gold_3', 'gold_2', 'gold_1'],
        cuts: [0.1, -0.3],
      }),
    );
    const inner = lobe(side, -4);
    for (let y = cy - ry; y < cy + ry; y++)
      for (let x = CX + side * dx - rx; x < CX + side * dx + rx; x++) {
        if (!inner(x + 0.5, y + 0.5)) continue;
        // Gajos de toldo, que se abren desde arriba.
        const fan = mod(Math.floor(((x + 0.5 - CX - side * dx) / (y - cy + 46)) * 34), 6);
        c.set(
          x,
          y,
          fan === 0 ? 'velvet_0' : fan < 3 ? 'velvet_3' : fan < 5 ? 'velvet_2' : 'velvet_1',
        );
      }
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * (i + 0.6)) / 7.2;
      const bx = Math.round(CX + side * (dx + Math.cos(a) * (rx - 2)));
      const by = Math.round(cy + Math.sin(a) * (ry - 2));
      c.rect(bx - 1, by - 1, 3, 3, 'gold_3');
      c.set(bx, by, 'white');
      c.set(bx - 1, by, 'gold_4');
      c.set(bx, by - 1, 'gold_4');
    }
  }
  const nose: Path = [
    [CX - 11, 125],
    [CX + 11, 125],
    [CX + 2, 136],
    [CX - 2, 136],
    [CX - 11, 125],
  ];
  for (let y = 126; y < 136; y++) {
    const half = 10 - (y - 126) * 0.85;
    for (let x = Math.ceil(CX - half); x < CX + half; x++)
      c.set(x, y, y < 129 ? 'plum_3' : 'plum_2');
  }
  neon(c, [nose], NEON_PINK, { reach: 12, power: 1.8 });
}

/** Dos carteles a los costados de la puerta: el dueño de la casa (solo su sombra) y la carta más alta. */
function drawPosters(c: PixelCanvas): void {
  const [w, h, y0] = [34, 50, 192];
  const frame = (x0: number, paper: PaletteName): void => {
    c.rect(x0 - 3, y0 - 3, w + 6, h + 6, 'ink');
    c.rect(x0 - 2, y0 - 2, w + 4, h + 4, 'gold_2');
    c.hline(x0 - 2, y0 - 2, w + 4, 'gold_3');
    c.vline(x0 - 2, y0 - 2, h + 4, 'gold_3');
    c.rect(x0 - 1, y0 - 1, w + 2, h + 2, 'ink');
    c.rect(x0, y0, w, h, paper);
  };
  // La sombra del Barón, sobre rayos rojos: orejas, melena, el cuello de la capa y el bigote enroscado.
  const left = CX - 126;
  frame(left, 'velvet_1');
  const cx = left + w / 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [dx, dy] = [x + 0.5 - w / 2, y + 0.5 - 28];
      const ray = Math.floor((Math.atan2(dy, dx) / Math.PI) * 9 + 18) % 2;
      if (ray) c.set(left + x, y0 + y, 'velvet_2');
      const ax = Math.abs(dx);
      const lean = 12.5 + (4 - dy) * 0.14;
      const collar = dy > -21 && dy < 14 && Math.abs(ax - lean) < Math.min(3.4, (dy + 21) * 0.3);
      const head = (ax / 9.5) ** 2.2 + (Math.abs(dy) / 7.5) ** 2.2 < 1;
      const ear = dy < -2 && ax < 8.5 && ax > 2.5 && dy > -14 + (8.5 - ax) * 1.5;
      const coat = dy > 5 && ax < 11 + (dy - 5) * 0.4;
      if (head || ear || coat) c.set(left + x, y0 + y, 'ink');
      else if (collar) c.set(left + x, y0 + y, ax > lean + 1.6 ? 'gold_2' : 'ink');
    }
  for (const side of [-1, 1] as const) {
    const dot = (x: number, y: number, color: PaletteName): void =>
      c.set(cx + side * x - (side < 0 ? 1 : 0), y0 + y, color);
    for (const x of [2, 3, 4]) dot(x, 26, x === 4 ? 'gold_4' : 'neon_orange');
    for (const [x, y] of [
      [1, 31],
      [2, 31],
      [3, 32],
      [4, 32],
      [5, 32],
      [6, 32],
      [7, 31],
      [8, 30],
      [8, 29],
      [7, 28],
      [6, 29],
    ] as const)
      dot(x, y, 'rare_common');
  }
  // El as, con una cabecita de gato en el medio.
  const right = CX + 126 - w;
  frame(right, 'teal_1');
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (mod(x + y, 8) === 0 || mod(x - y, 8) === 0) c.set(right + x, y0 + y, 'teal_2');
  c.rect(right + 6, y0 + 7, 22, 36, 'ink');
  c.rect(right + 7, y0 + 8, 20, 34, 'cream');
  c.vline(right + 26, y0 + 8, 34, 'fur_cream_1');
  c.hline(right + 7, y0 + 41, 20, 'fur_cream_1');
  c.stamp(CAT_STAMP, { '#': 'velvet_2' }, right + 9, y0 + 18);
  for (const [px, py] of [
    [9, 10],
    [23, 38],
  ] as const)
    c.rect(right + px, y0 + py, 2, 2, 'velvet_3');
}

// ---- La puerta y tus patitas ----------------------------------------------------------------------------

const DOOR = { half: 58, top: 160 } as const;
const DOOR_H = GROUND - DOOR.top;
/** Ancho que se ve de cada hoja a medida que se abre hacia adentro. */
const LEAF_W = [57, 53, 47, 38] as const;

/** Una hoja cerrada, de frente: roja, con su ventanita de orejas, un abanico y la barra de oro. */
function flatLeaf(): PixelCanvas {
  const [w, h] = [DOOR.half, DOOR_H];
  const c = new PixelCanvas(w, h, 'velvet_1');
  const frame = (inset: number, color: PaletteName): void => {
    c.hline(inset, inset, w - inset * 2, color);
    c.hline(inset, h - 1 - inset, w - inset * 2, color);
    c.vline(inset, inset, h - inset * 2, color);
    c.vline(w - 1 - inset, inset, h - inset * 2, color);
  };
  frame(0, 'ink');
  frame(1, 'gold_3');
  frame(2, 'gold_2');
  frame(3, 'gold_1');
  frame(4, 'ink');
  // Tablones.
  for (let x = 6; x < w - 6; x++) {
    const k = (x - 6) % 9;
    c.vline(
      x,
      5,
      h - 10,
      k === 0 ? 'velvet_0' : k === 1 ? 'velvet_3' : k < 6 ? 'velvet_2' : 'velvet_1',
    );
  }
  // La ventana, con la luz de adentro.
  const [mx, my] = [28, 27];
  for (let y = 8; y < 46; y++)
    for (let x = 8; x < 48; x++) {
      const [dx, dy] = [Math.abs(x + 0.5 - mx), y + 0.5 - my];
      const head = (g: number): boolean =>
        (dx / (14 + g)) ** 2.6 + (Math.abs(dy) / (12 + g)) ** 2.6 < 1 ||
        (dy < 0 && dy > -18 - g && dx > 13 - (dy + 18 + g) * 0.75 && dx < 13 + g + (dy + 18) * 0.1);
      if (head(3)) c.set(x, y, 'ink');
      if (head(2)) c.set(x, y, 'gold_2');
      if (head(0)) c.set(x, y, dy < -6 ? 'neon_orange' : dy < 4 ? 'gold_3' : 'gold_4');
    }
  c.vline(mx, my - 12, 24, 'gold_1');
  c.hline(mx - 14, my, 28, 'gold_1');
  // El abanico déco de abajo.
  for (let y = 58; y < h - 6; y++)
    for (let x = 7; x < w - 7; x++) {
      const d = Math.hypot(x + 0.5 - mx, y + 0.5 - (h - 6));
      if (d > 27) continue;
      const ring = Math.floor(d) % 7;
      if (d > 25.5 || ring === 0) c.set(x, y, 'gold_2');
      else if (ring === 1) c.set(x, y, 'gold_1');
    }
  return c;
}

/** La puerta abierta `k`: la luz de adentro y las dos hojas, que se achican hacia el fondo al girar. */
function drawDoor(c: PixelCanvas, k: number): void {
  const [x0, w] = [CX - DOOR.half, DOOR.half * 2];
  for (let y = DOOR.top; y < GROUND; y++)
    for (let x = x0; x < x0 + w; x++) {
      const d = Math.abs(x + 0.5 - CX);
      c.set(x, y, d < 5 ? 'white' : d < 12 ? 'gold_4' : d < 20 ? 'gold_3' : 'neon_orange');
    }
  const leaf = flatLeaf();
  const seen = LEAF_W[k] ?? DOOR.half;
  for (const side of [-1, 1])
    for (let i = 0; i < seen; i++) {
      const u = (i + 0.5) / seen;
      const squeeze = 1 - ((DOOR.half - seen) / DOOR.half) * 0.3 * u;
      const x = side < 0 ? x0 + i : x0 + w - 1 - i;
      const tall = DOOR_H * squeeze;
      const top = DOOR.top + (DOOR_H - tall) / 2;
      for (let y = Math.round(top); y < Math.round(top + tall); y++) {
        const sy = Math.floor(((y - top) / tall) * DOOR_H);
        let color = leaf.get(Math.min(DOOR.half - 1, Math.floor(u * DOOR.half)), Math.max(0, sy));
        // El canto que toca la luz.
        if (i >= seen - 2) color = i === seen - 1 ? 'gold_4' : 'gold_3';
        c.set(x, y, color);
      }
      // Arriba y abajo de la hoja, el marco en sombra.
      for (let y = DOOR.top; y < Math.round(top); y++) c.set(x, y, 'velvet_0');
      for (let y = Math.round(top + tall); y < GROUND; y++) c.set(x, y, 'gold_0');
    }
  // El marco: tres filetes escalonados.
  const frame: readonly PaletteName[] = [
    'ink',
    'gold_3',
    'gold_2',
    'gold_1',
    'ink',
    'plum_1',
    'ink',
  ];
  frame.forEach((color, i) => {
    c.vline(x0 - 1 - i, DOOR.top + 4 - i, GROUND - DOOR.top - 4 + i, color);
    c.vline(x0 + w + i, DOOR.top + 4 - i, GROUND - DOOR.top - 4 + i, color);
  });
}

const FUR: Ramp = ['fur_orange_2', 'fur_orange_1', 'fur_orange_0', 'line_warm'];
const SOCK: Ramp = ['white', 'fur_cream', 'fur_cream_1', 'fur_cream_0'];

/** Tus patitas, apoyadas en las hojas. Es lo único tuyo que se ve en todo el juego. */
function drawPaws(target: PixelCanvas, k: number): void {
  // Aparte, para que la luz de la puerta les pinte el borde solo a ellas.
  const c = new PixelCanvas(W, H);
  const push = [0, 3, 6, 11][k] ?? 0;
  const out = [0, 2, 5, 9][k] ?? 0;
  for (const side of [-1, 1] as const) {
    const at = (x: number, y: number): P => [CX + side * x, y];
    const paw: P = at(29 + out, 216 - push);
    const elbow: P = at(52 + out * 0.6, 268 - push * 0.6);
    // El brazo, que viene de abajo y se afina hacia la puerta.
    part(c, (p) => {
      paint(
        p,
        tube([
          [...at(82, 338), 33],
          [...elbow, 24],
          [paw[0], paw[1] + 8, 17],
        ]),
        { ramp: FUR, cuts: [0.24, -0.2] },
      );
      furEdge(p, FUR);
      // Las rayas de atigrado: gruesas en los costados, se afinan hacia el lomo del brazo.
      const [ax, ay] = [at(82, 338)[0] - paw[0], 338 - paw[1]];
      const long = Math.hypot(ax, ay);
      p.forEach((x, y, color) => {
        const tone = color === null ? -1 : FUR.indexOf(color);
        if (tone < 0) return;
        const [dx, dy] = [x + 0.5 - paw[0], y + 0.5 - paw[1]];
        const along = (dx * ax + dy * ay) / long;
        const v = Math.abs(dx * ay - dy * ax) / long / (15 + along * 0.14);
        if (along < 26 || mod(along - v * v * 9, 19) > 9.5 * (v - 0.12)) return;
        p.set(x, y, FUR[Math.min(3, tone + (tone === 0 ? 2 : 1))] ?? 'line_warm');
      });
      neonEdge(p, CX);
    });
    // La patita: cuatro deditos y el dorso, con su media blanca.
    for (const [dx, dy] of [
      [-14, -7],
      [14, -7],
      [-5, -12],
      [5, -12],
    ] as const)
      part(
        c,
        (p) => {
          paint(p, dome(paw[0] + dx, paw[1] + dy, 6.6, 8, 2.2), { ramp: SOCK, cuts: [0.1, -0.3] });
          if (dx * side > 10) neonEdge(p, CX);
        },
        { fold: 'fur_cream_0' },
      );
    part(
      c,
      (p) => {
        paint(p, dome(paw[0], paw[1] + 1, 20, 14, 2.5), {
          ramp: (x, y) => (y < paw[1] + 9 + (Math.floor(x) % 4 < 2 ? 0 : 2) ? SOCK : FUR),
          cuts: [0.1, -0.34],
        });
        neonEdge(p, CX);
      },
      { skip: () => true },
    );
    // La luz de la rendija en el lado de adentro.
    const glow = 1 + Math.min(2, k);
    for (let y = Math.round(paw[1] - 15); y < H; y++) {
      let left = glow;
      for (let i = 0; i < 40 && left > 0; i++) {
        const x = CX + side * i - (side < 0 ? 1 : 0);
        const color = c.get(x, y);
        if (!color || !(FUR.includes(color) || SOCK.includes(color))) continue;
        c.set(x, y, left === glow ? 'gold_4' : 'gold_3');
        left--;
      }
    }
  }
  c.forEach((x, y, color) => {
    if (color !== null) target.set(x, y, color);
  });
}

// ---- El piso mojado --------------------------------------------------------------------------------------

/** Una luz reflejada: una mancha vertical cortada en rayitas, más floja cuanto más cerca de ti. */
function streak(
  c: PixelCanvas,
  x: number,
  w: number,
  [core, mid, far]: readonly [PaletteName, PaletteName, PaletteName],
  reach = 1,
): void {
  const end = GROUND + (H - GROUND) * reach;
  for (let y = GROUND + 2; y < end; y++) {
    const t = (y - GROUND) / (end - GROUND);
    if (noise(y, x) < 0.16 + t * 0.4) continue;
    const half = (w / 2) * (0.5 + noise(x, y) * 0.6) * (1 - t * 0.35);
    const shift = Math.round((noise(y * 3, x + 7) - 0.5) * 6);
    for (let i = Math.round(-half); i <= half; i++) {
      const u = Math.abs(i) / half;
      const tone = u < 0.35 && t < 0.55 ? core : u < 0.7 && t < 0.8 ? mid : far;
      c.set(Math.round(x + shift + i), y, tone);
    }
  }
}

const PUDDLES = [
  [112, 294, 44, 7],
  [540, 280, 36, 5],
  [604, 299, 34, 6],
  [38, 276, 28, 4],
] as const;
const PUDDLE_LIGHT: LightRamp = { ink: 'night_1', night_1: 'night_2', night_2: 'night_3' };

function drawGround(c: PixelCanvas, k: number): void {
  // Baldosas que se van hacia la puerta.
  const vanish = 150;
  for (let y = GROUND; y < H; y++)
    for (let x = 0; x < W; x++) {
      const lane = (x + 0.5 - CX) / ((y + 0.5 - vanish) / (GROUND - vanish)) / 40;
      const next = (x + 1.5 - CX) / ((y + 0.5 - vanish) / (GROUND - vanish)) / 40;
      const joint = Math.floor(lane) !== Math.floor(next);
      const tile = Math.floor(lane) + (y < 271 ? 0 : y < 285 ? 1 : 2);
      c.set(x, y, joint ? 'ink' : mod(tile, 2) === 0 ? 'night_1' : 'night_2');
    }
  c.hline(0, GROUND, W, 'ink');
  c.hline(0, GROUND + 1, W, 'night_3');
  for (const y of [271, 285, 303]) c.hline(0, y, W, 'ink');
  // Los charcos, más claros que las baldosas.
  for (const [px, py, rx, ry] of PUDDLES)
    relight(c, px - rx, py - ry, px + rx, py + ry + 1, PUDDLE_LIGHT, (x, y) =>
      ((x + 0.5 - px) / rx) ** 2 + ((y + 0.5 - py) / ry) ** 2 < 1 ? 1 : 0,
    );
  // Las luces de la calle, reflejadas.
  for (const side of [-1, 1]) {
    streak(c, CX + side * 224, 22, ['gold_4', 'gold_2', 'gold_1']);
    streak(c, CX + side * 78, 44, ['gold_3', 'gold_2', 'gold_1'], 0.9);
    streak(c, CX + side * 138, 26, ['pink', 'rare_mythic', 'plum_3']);
    streak(c, CX + side * 176, 34, ['rare_special', 'teal_2', 'teal_1'], 0.85);
    streak(c, CX + side * 290, 16, ['plum_3', 'plum_2', 'plum_1'], 0.7);
  }
  // El borde de los charcos, que brilla del lado de acá.
  for (const [px, py, rx, ry] of PUDDLES)
    for (let x = px - rx; x <= px + rx; x++) {
      const h = ry * Math.sqrt(Math.max(0, 1 - ((x - px) / rx) ** 2));
      if (h < 0.6) continue;
      c.set(x, Math.round(py - h), 'ink');
      c.set(x, Math.round(py + h), 'grey_1');
      if (noise(x >> 2, py) > 0.45) c.set(x, Math.round(py + h), 'pastel_blue');
    }
  // La alfombra roja, empapada.
  const edge = (y: number): number => 50 + (y - GROUND) * 1.05;
  for (let y = GROUND + 1; y < H; y++) {
    const half = edge(y);
    for (let x = Math.round(CX - half); x < CX + half; x++) {
      const d = half - Math.abs(x + 0.5 - CX);
      const sheen = noise(x >> 3, y) > 0.8;
      c.set(
        x,
        y,
        d < 1
          ? 'ink'
          : d < 4
            ? 'gold_2'
            : d < 5
              ? 'gold_1'
              : sheen
                ? 'velvet_3'
                : y % 7 === 0
                  ? 'velvet_1'
                  : 'velvet_2',
      );
    }
  }
  // La luz que se escapa por la rendija y crece con la puerta.
  const gap = DOOR.half - (LEAF_W[k] ?? DOOR.half);
  relight(c, CX - 110, GROUND + 1, CX + 110, H, WARM_LIGHT, (x, y) => {
    const d = Math.abs(x + 0.5 - CX);
    const half = 3 + gap * 0.9 + (y - GROUND) * (0.12 + gap * 0.028);
    return d < half
      ? 2.4 - (y - GROUND) / 60
      : d < half + 8 + gap
        ? 1.1 - (d - half) / (8 + gap)
        : 0;
  });
}

// ---- La página y sus pedazos -------------------------------------------------------------------------------

function copy(from: PixelCanvas): PixelCanvas {
  const to = new PixelCanvas(from.width, from.height);
  from.forEach((x, y, color) => to.set(x, y, color));
  return to;
}

export const introStreet = defineBackground({
  id: 'bg_intro_street',
  size: [INTRO_STREET.size.w, INTRO_STREET.size.h],
  transparent: true,
  draw(c) {
    // Lo que no cambia nunca.
    const street = new PixelCanvas(W, H, 'ink');
    drawSky(street);
    for (const block of BLOCKS) drawBlock(street, block);
    for (const side of [-1, 1]) drawLamp(street, CX + side * 224);
    drawFacade(street, nicheField(FACE));

    neon(street, WHISKERS, NEON_CYAN, { reach: 9, power: 1.4, radius: 1.3 });
    drawPosters(street);

    const paste = (
      from: PixelCanvas,
      piece: { x: number; y: number; w: number; h: number; sheet: { x: number; y: number } },
      i: number,
    ): void => {
      for (let y = 0; y < piece.h; y++)
        for (let x = 0; x < piece.w; x++)
          c.set(
            piece.sheet.x + i * piece.w + x,
            piece.sheet.y + y,
            from.get(piece.x + x, piece.y + y),
          );
    };
    // La fachada, con el cartel prendido o apagado y los ojos más o menos abiertos.
    const front = (sign: boolean, eyes: number): PixelCanvas => {
      const p = copy(street);
      drawSign(p, sign);
      drawEyes(p, eyes);
      drawMuzzle(p);
      return p;
    };
    const awake = front(true, 0);
    // La puerta abierta `k`, con lo que ilumina y tus patitas.
    const pushed = (k: number): PixelCanvas => {
      const p = copy(awake);
      drawDoor(p, k);
      drawMuzzle(p);
      drawGround(p, k);
      drawPaws(p, k);
      return p;
    };
    pushed(0).forEach((x, y, color) => c.set(x, y, color));
    for (const k of [1, 2, 3]) paste(pushed(k), INTRO_STREET.door, k - 1);
    paste(front(false, 0), INTRO_STREET.sign, 0);
    for (const k of [1, 2]) paste(front(true, k), INTRO_STREET.eyes, k - 1);
  },
});
