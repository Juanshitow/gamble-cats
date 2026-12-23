/**
 * La Gata Ruleta de crupier (`roulette_dealer`, 190×158): la gata del Catdex (blanca, oreja y ojo rojos, oreja y
 * ojo negros, corona dorada y moño), grande, echada sobre el paño a la izquierda de la rueda, con una pata
 * apoyada en el aro. Su cola (`roulette_dealer_tail`) es otro sprite, que se mece siempre, haga lo que haga.
 *
 * Se dibuja con el lienzo, por partes. Cada parte es una superficie con volumen (`Surface`: hacia dónde mira la
 * piel en cada píxel; ver `sculpt.ts`), así la luz de arriba a la izquierda la sombrea sola. Una pose dice qué cara pone y dónde
 * va cada pata; cada cuadro es una pose. El juego elige qué animación toca según lo que pasa en la mesa:
 *
 * - `idle` (en bucle): respira. De vez en cuando, `blink` (parpadea), `twitch` (mueve una oreja) o `look`
 *   (mira la rueda y te mira).
 * - `throw`: le da un zarpazo a la rueda y sale la bola.
 * - `watch_up` · `watch_mid` · `watch_down`: sigue la bola con la mirada mientras gira.
 * - `happy` (en bucle): ganaste: ojos felices y la patita en alto, como el gato de la suerte.
 * - `smug`: ganó la casa: sonrisa pícara y arrastra las fichas con la pata.
 */
import { ROULETTE_DEALER_SIZE, ROULETTE_TAIL } from '../backgrounds/rouletteLayout.ts';
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from './canvas.ts';
import { drawn } from './canvasSprite.ts';
import { hold, type Rows } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';
import {
  bowTie,
  dome,
  line,
  paint,
  part,
  triangle,
  tube,
  type Disc,
  type P,
  type Ramp,
  type Surface,
} from './sculpt.ts';

const { w: W, h: H } = ROULETTE_DEALER_SIZE;

const NEON = { left: 'pastel_blue', right: 'pink' } as const;
const WHITE: Ramp = ['white', 'white', 'rare_common', 'grey_2'];
const RED: Ramp = ['velvet_3', 'velvet_3', 'velvet_2', 'velvet_1'];
const BLACK: Ramp = ['fur_black_1', 'fur_black', 'fur_black', 'ink'];

// ---- El cuerpo ---------------------------------------------------------------------------------------

const HEAD: P = [112, 60];
/** Hasta dónde llega el cuerpo apoyado en el paño. */
const GROUND = 148;

/** Manchas de los colores de la ruleta: negra en el anca y roja en el lomo, con el borde de pelo. */
function coat(x: number, y: number): Ramp {
  const zig = Math.floor(x) % 5 < 2 ? 1.5 : 0;
  if (((x - 26) / 20) ** 2 + ((y - 101 + zig) / 15) ** 2 < 1) return BLACK;
  if (((x - 64) / 13) ** 2 + ((y - 79 + zig) / 12) ** 2 < 1) return RED;
  return WHITE;
}

/** El lomo, del anca al pecho. */
const back = (breath: number): Surface =>
  tube([
    [35, 119, 28],
    [58, 111, 32 + breath],
    [84, 107, 33 + breath],
    [113, 113, 31],
  ]);

/** Echada de costado: el lomo, el muslo con su pie y el pecho mullido. */
function body(c: PixelCanvas, breath: number): void {
  const onGround =
    (s: Surface): Surface =>
    (x, y) =>
      y < GROUND ? s(x, y) : null;
  part(c, (p) => {
    // La cabeza le hace sombra al lomo.
    const drop = (x: number, y: number): number =>
      ((x - HEAD[0]) / 50) ** 2 + ((y - HEAD[1] - 7) / 41) ** 2 < 1 ? 1 : 0;
    paint(p, onGround(back(breath)), { ramp: coat, drop, neon: { ...NEON, on: WHITE } });
  });
  // El muslo no se recorta entero: solo su pliegue de adelante.
  const [tx, ty, tw, th] = [42, 124, 27, 24];
  for (let a = -78; a < 62; a += 0.8) {
    const at: P = [
      tx + Math.cos((a * Math.PI) / 180) * tw,
      ty + Math.sin((a * Math.PI) / 180) * th,
    ];
    const [x, y] = [Math.round(at[0]), Math.round(at[1])];
    if (y >= GROUND) continue;
    const dark = c.get(x, y) === 'fur_black' || c.get(x, y) === 'fur_black_1';
    c.set(x, y, dark ? 'ink' : 'grey_2');
    if (!dark && c.get(x + 1, y) === 'white') c.set(x + 1, y, 'rare_common');
  }
  // El pie de atrás, con la planta a la vista.
  part(
    c,
    (p) =>
      paint(
        p,
        onGround(
          tube([
            [56, 142, 7],
            [72, 140, 8.5],
          ]),
        ),
        { ramp: WHITE },
      ),
    { fold: 'grey_1' },
  );
  c.ellipse(72.5, 141.5, 3.4, 2.8, 'pink');
  c.hline(71, 143, 4, 'plum_3');
  for (const [x, y] of [
    [69, 135],
    [73, 134],
    [77, 136],
  ] as const) {
    c.rect(x, y, 2, 2, 'pink');
  }
}

function chest(c: PixelCanvas): void {
  const surface = dome(114, 116, 26, 31, 2.2);
  part(
    c,
    (p) => {
      const drop = (x: number, y: number): number =>
        ((x - HEAD[0] - 2) / 40) ** 2 + ((y - HEAD[1] - 5) / 36) ** 2 < 1 ? 1 : 0;
      paint(p, (x, y) => (y < GROUND ? surface(x, y) : null), { ramp: WHITE, drop });
    },
    // Se funde con el lomo: solo se marca el pliegue de abajo.
    { fold: 'grey_2', skip: (x, y) => x < 114 && y < 118 },
  );
  // La pechera mullida, en mechones.
  const fluff: readonly P[] = [
    [94, 107],
    [97, 115],
    [102, 111],
    [106, 121],
    [111, 115],
    [115, 124],
    [119, 115],
    [125, 120],
    [128, 110],
    [133, 113],
    [135, 105],
  ];
  fluff.slice(1).forEach((b, i) => line(c, fluff[i] ?? b, b, 'grey_2'));
  fluff.slice(1, -1).forEach(([x, y], i) => {
    if (i % 2 === 0) c.vline(x, y - 4, 3, 'rare_common');
  });
}

/** Una pata: el brazo y la patita redonda con sus deditos. `beans`: de frente, con las almohadillas. */
interface Arm {
  path: readonly Disc[];
  /** Los deditos: hacia dónde apuntan (`down`: apoyada en el paño; `rim`: agarrada del aro). */
  toes: 'down' | 'rim' | 'beans';
}

function arm(c: PixelCanvas, { path, toes }: Arm, fold?: PaletteName): void {
  const [x, y, r] = path[path.length - 1] ?? [0, 0, 0];
  const [sx, sy, sr] = path[0] ?? [0, 0, 0];
  part(c, (p) => paint(p, tube(path), { ramp: WHITE }), {
    ...(fold ? { fold } : {}),
    // El hombro se funde con el pecho.
    skip: (px, py) =>
      fold !== undefined && Math.hypot(px - sx, py - sy) < sr + 2 && px < sx + sr * 0.5,
  });
  if (toes === 'beans') {
    c.ellipse(x, y + 2.5, 4.4, 3.4, 'pink');
    c.hline(Math.round(x) - 2, Math.round(y) + 5, 5, 'plum_3');
    for (const [dx, dy] of [
      [-6, -2],
      [-2, -5],
      [3, -5],
      [6, -1],
    ] as const) {
      c.ellipse(x + dx, y + dy, 1.7, 1.9, 'pink');
    }
    return;
  }
  // Dos rayitas curvas separan tres dedos.
  for (const k of [-1, 1]) {
    if (toes === 'down') {
      const [tx, ty] = [x + 2.5 + k * 3.2, y + r * 0.35];
      line(c, [tx, ty], [tx + 1, ty + r * 0.5], 'grey_1');
    } else {
      const [tx, ty] = [x + r * 0.35, y + 1.5 + k * 3.2];
      line(c, [tx, ty], [tx + r * 0.5, ty + 1], 'grey_1');
    }
  }
}

/** La pata de la rueda y la que apoya en el paño, en cada gesto. */
const WHEEL_ARM = {
  rest: {
    path: [
      [136, 113, 13],
      [153, 108, 10.5],
      [168, 101, 10],
    ],
    toes: 'rim',
  },
  windUp: {
    path: [
      [136, 113, 13],
      [152, 105, 10.5],
      [158, 90, 10],
    ],
    toes: 'rim',
  },
  swipe: {
    path: [
      [137, 112, 13],
      [157, 102, 10.5],
      [177, 90, 10],
    ],
    toes: 'rim',
  },
  follow: {
    path: [
      [137, 113, 13],
      [157, 110, 10.5],
      [174, 111, 10],
    ],
    toes: 'rim',
  },
  waveUp: {
    path: [
      [136, 113, 13],
      [157, 108, 10.5],
      [165, 88, 11],
    ],
    toes: 'beans',
  },
  waveDown: {
    path: [
      [136, 113, 13],
      [158, 110, 10.5],
      [168, 95, 11],
    ],
    toes: 'beans',
  },
} as const satisfies Record<string, Arm>;
const FRONT_ARM = {
  rest: {
    path: [
      [107, 130, 11],
      [124, 139, 10],
      [141, 138, 10],
    ],
    toes: 'down',
  },
  reach: {
    path: [
      [109, 129, 11],
      [132, 138, 10],
      [155, 139, 10],
    ],
    toes: 'down',
  },
  drag: {
    path: [
      [108, 130, 11],
      [128, 139, 10],
      [147, 138, 10],
    ],
    toes: 'down',
  },
} as const satisfies Record<string, Arm>;

// ---- La cabeza ------------------------------------------------------------------------------------

interface Face {
  /** Hacia dónde mira: corre las pupilas y, un poco, toda la cara. */
  dx?: number;
  dy?: number;
  mood?: 'blink' | 'half' | 'happy' | 'smug';
  /** La oreja negra, doblada un instante. */
  twitch?: boolean;
}

function ear(c: PixelCanvas, [hx, hy]: P, side: -1 | 1, twitch: boolean): void {
  const at = (x: number, y: number): P => [hx + side * x, hy + y];
  const tip = twitch ? at(41, -40) : at(34, -50);
  const [inner, outer] = [at(9, -26), at(41, -7)];
  part(c, (p) => {
    paint(p, triangle(tip, inner, outer), { ramp: side < 0 ? RED : BLACK });
  });
  // Adentro: rosa con sombra arriba, y mechones blancos que salen de la base.
  const pink = triangle(twitch ? at(38, -33) : at(32, -41), at(17, -25), at(36, -14));
  const shadeY = hy + (twitch ? -27 : -32);
  c.forEach((x, y) => {
    if (pink(x + 0.5, y + 0.5)) c.set(x, y, y < shadeY ? 'plum_3' : 'pink');
  });
  for (const [x, y, h] of [
    [20, -20, 9],
    [25, -18, 12],
    [30, -15, 9],
  ] as const) {
    const tuft = triangle(at(x - 3, y), at(x + 3, y + 2), at(x + 3, y - h));
    c.forEach((px, py) => {
      if (tuft(px + 0.5, py + 0.5)) c.set(px, py, 'white');
    });
  }
}

const IRIS = {
  left: ['velvet_1', 'velvet_2', 'velvet_3', 'pink'],
  right: ['fur_black', 'grey_1', 'grey_2', 'rare_common'],
} as const satisfies Record<string, readonly PaletteName[]>;

function openEye(
  c: PixelCanvas,
  cx: number,
  cy: number,
  side: -1 | 1,
  f: Face,
  half: boolean,
): void {
  const iris = side < 0 ? IRIS.left : IRIS.right;
  const [px, py] = [cx + (f.dx ?? 0) * 2.5, cy + (f.dy ?? 0) * 2.5];
  const top = half ? cy - 1 : -Infinity;
  const oval = (x: number, y: number, ox: number, oy: number, rx: number, ry: number): boolean =>
    ((x - ox) / rx) ** 2 + ((y - oy) / ry) ** 2 <= 1;
  for (let y = Math.floor(cy - 13); y <= cy + 13; y++) {
    for (let x = Math.floor(cx - 13); x <= cx + 13; x++) {
      const [ux, uy] = [x + 0.5, y + 0.5];
      if (uy < top || !oval(ux, uy, cx, cy, 11.4, 12.4)) continue;
      let color: PaletteName = 'ink';
      // El iris, más claro abajo; el párpado de arriba es más grueso.
      if (oval(ux, uy, cx, cy + 0.6, 10, 10.5) && uy > top + 2) {
        const t = (uy - cy) / 10;
        color = iris[t < -0.35 ? 0 : t < 0.15 ? 1 : t < 0.62 ? 2 : 3] ?? 'ink';
        if (oval(ux, uy, px, py + 0.5, 5.6, 7.6)) color = 'ink';
        if (oval(ux, uy, px - 3, half ? py + 3 : py - 3.5, 2.9, half ? 1.8 : 3.3)) color = 'white';
        if (oval(ux, uy, px + 3.4, py + 5, 1.5, 1.5)) color = 'white';
      }
      c.set(x, y, color);
    }
  }
  if (half) {
    // Párpado recto: cara de sobrada.
    c.hline(Math.round(cx) - 12, Math.round(top), 24, 'ink');
    c.hline(Math.round(cx) - 11, Math.round(top) + 1, 22, 'ink');
    return;
  }
  // Las pestañas, hacia afuera.
  const lash = (x0: number, y0: number, x1: number, y1: number): void =>
    line(c, [cx + side * x0, cy + y0], [cx + side * x1, cy + y1], 'ink');
  lash(8, -8, 14, -11);
  lash(9, -6, 15, -8);
  lash(10, -4, 14, -5);
}

/** Ojos cerrados: un arco de 2 px (`up`: feliz, ^ ^; si no, dormida). */
function closedEye(c: PixelCanvas, cx: number, cy: number, side: -1 | 1, up: boolean): void {
  for (let x = -9; x <= 9; x++) {
    const bend = Math.round((x / 9) ** 2 * 6);
    const y = Math.round(cy) + (up ? -4 + bend : 5 - bend);
    c.rect(Math.round(cx) + x, y, 1, 2, 'ink');
  }
  if (!up) line(c, [cx + side * 9, cy], [cx + side * 13, cy - 2], 'ink');
}

function mouth(c: PixelCanvas, x: number, y: number, mood: Face['mood']): void {
  // La nariz.
  c.hline(x - 4, y, 8, 'pink');
  c.hline(x - 3, y + 1, 6, 'pink');
  c.hline(x - 2, y + 2, 4, 'plum_3');
  c.hline(x - 1, y + 3, 2, 'plum_3');
  c.set(x - 3, y, 'white');
  c.vline(x - 1, y + 4, 2, 'line_warm');
  c.vline(x, y + 4, 2, 'line_warm');
  const curve = [0, 1, 2, 2, 2, 1, 0];
  if (mood === 'happy') {
    // Abierta, con la lengüita.
    for (let i = 0; i < 9; i++) {
      const half = i < 2 ? 8 : Math.round(8 * Math.sqrt(1 - ((i - 1) / 8.5) ** 2));
      c.hline(x - half, y + 5 + i, half * 2, 'velvet_0');
      if (i > 3) c.hline(x - half + 2, y + 5 + i, half * 2 - 4, i > 4 ? 'pink' : 'plum_3');
    }
    curve.forEach((dy, i) => {
      c.set(x - 2 - i, y + 5 + dy, 'line_warm');
      c.set(x + 1 + i, y + 5 + dy, 'line_warm');
    });
    return;
  }
  curve.forEach((dy, i) => {
    c.set(x - 1 - i, y + 5 + dy, 'line_warm');
    c.set(x + i, y + 5 + dy, 'line_warm');
  });
  if (mood === 'smug') {
    // Sube de un solo lado.
    for (let i = 0; i < 6; i++) c.rect(x + 7 + i, y + 5 - Math.round(i * 0.8), 1, 2, 'line_warm');
    c.set(x + 13, y, 'line_warm');
    c.set(x + 14, y + 1, 'line_warm');
  }
}

/** La corona: el remate dorado de la rueda, con sus tres perillas y un rubí. */
function crown(c: PixelCanvas, cx: number, cy: number): void {
  // El aro de atrás, en sombra.
  part(c, (p) => p.ellipse(cx, cy - 1, 15, 4, 'gold_1'));
  part(c, (p) => {
    const points = [-14, 0, 14] as const;
    for (let dx = -16; dx <= 15; dx++) {
      const u = (dx + 0.5) / 16;
      const bottom = cy + Math.round(Math.sqrt(1 - u * u) * 4) + 1;
      const rise = Math.max(
        ...points.map((k) => (k === 0 ? 15 : 12) - Math.abs(dx + 0.5 - k) * 1.7),
        0,
      );
      const top = bottom - 7 - Math.round(rise);
      for (let y = top; y <= bottom; y++) {
        const color: PaletteName = u < -0.45 ? 'gold_4' : u < 0.35 ? 'gold_3' : 'gold_2';
        p.set(cx + dx, y, y === bottom - 6 ? 'gold_1' : y === bottom ? 'gold_1' : color);
      }
    }
  });
  for (const [k, y] of [
    [-14, -13],
    [0, -13],
    [14, -13],
  ] as const) {
    part(c, (p) => p.ellipse(cx + k, cy + y, 3, 3, 'gold_3'));
    c.rect(cx + k - 2, cy + y - 2, 2, 2, 'gold_4');
    c.hline(cx + k - 1, cy + y + 2, 3, 'gold_2');
  }
  // El rubí del medio y dos piedritas.
  for (let i = -3; i <= 3; i++) {
    const half = 3 - Math.abs(i);
    c.hline(cx - half - 1, cy + 1 + i, half * 2 + 2, i < 0 ? 'velvet_3' : 'velvet_2');
  }
  c.set(cx - 1, cy - 1, 'pink');
  for (const k of [-10, 9]) c.rect(cx + k, cy, 2, 2, 'rare_special');
}

function head(c: PixelCanvas, at: P, f: Face): void {
  const [hx, hy] = at;
  ear(c, at, -1, false);
  ear(c, at, 1, f.twitch ?? false);
  part(c, (p) => {
    const skull = dome(hx, hy, 43, 33, 2.5);
    // Los mechones de los cachetes.
    const tufts = ([-1, 1] as const).flatMap((s) => {
      const q = (x: number, y: number): P => [hx + s * x, hy + y];
      return [triangle(q(38, 3), q(46, 15), q(32, 21)), triangle(q(34, 13), q(39, 25), q(22, 28))];
    });
    const surface: Surface = (x, y) => {
      const n = skull(x, y);
      if (n) return n;
      if (!tufts.some((t) => t(x, y))) return null;
      return [x < hx ? -0.8 : 0.8, 0.3, 0.5];
    };
    // Las manchas de la frente bajan de cada oreja, con el borde de pelo.
    const ramp = (x: number, y: number): Ramp => {
      const d = x - hx;
      const zig = Math.floor(x) % 4 < 2 ? 0 : 2;
      const edge = hy - 9 - (42 - Math.abs(d)) * 0.42 + zig;
      if (Math.abs(d) < 11 || y > edge) return WHITE;
      return d < 0 ? RED : BLACK;
    };
    paint(p, surface, { ramp, neon: { ...NEON, on: WHITE }, cuts: [0, -0.34] });
  });

  // La cara se corre un poco hacia donde mira: parece que gira la cabeza.
  const turn = Math.round((f.dx ?? 0) * 2);
  const ex = [hx - 19 + turn, hx + 19 + turn] as const;
  const ey = hy + 3;
  for (const side of [-1, 1] as const) {
    const x = side < 0 ? ex[0] : ex[1];
    if (f.mood === 'blink') closedEye(c, x, ey, side, false);
    else if (f.mood === 'happy') closedEye(c, x, ey, side, true);
    else openEye(c, x, ey, side, f, f.mood === 'half' || f.mood === 'smug');
    // El cachete, con dos rayitas.
    c.ellipse(hx + turn + side * 31, hy + 18, 5.5, 2.8, 'pink');
    for (const k of [-2, 1]) {
      const bx = hx + turn + side * 31 + k;
      line(c, [bx, hy + 18], [bx + 1, hy + 17], 'plum_3');
    }
  }
  mouth(c, hx + turn + Math.sign(turn), hy + 14, f.mood);
  // Los bigotes: blancos sobre el paño, grises sobre el pelo.
  for (const side of [-1, 1] as const) {
    for (const [y0, x1, y1] of [
      [15, 58, 11],
      [19, 60, 19],
      [23, 57, 28],
    ] as const) {
      line(c, [hx + side * 37, hy + y0], [hx + side * x1, hy + y1], 'white', 'grey_2');
    }
  }
  crown(c, hx, hy - 30);
}

// ---- La gata entera ----------------------------------------------------------------------------------

interface Pose {
  face?: Face;
  head?: P;
  breath?: 0 | 1;
  wheel?: Arm;
  front?: Arm;
}

function frame({ face = {}, head: move = [0, 0], breath = 0, wheel, front }: Pose = {}): Rows {
  return drawn(W, H, (c) => {
    const at: P = [HEAD[0] + move[0], HEAD[1] + move[1] + breath];
    body(c, breath);
    arm(c, wheel ?? WHEEL_ARM.rest);
    chest(c);
    arm(c, front ?? FRONT_ARM.rest, 'grey_1');
    bowTie(c, HEAD[0] + 1 + Math.round(move[0] / 2), HEAD[1] + 38);
    head(c, at, face);
  });
}

/** La cola rodea el anca por delante: la base quieta y la punta negra que sube y baja (`lift`). */
function tail(lift: number): Rows {
  return drawn(ROULETTE_TAIL.w, ROULETTE_TAIL.h, (c) => {
    const { x: ox, y: oy } = ROULETTE_TAIL;
    const points = [
      [17, 128, 7.5],
      [9.5, 139, 7.5],
      [19, 148, 7.5],
      [38, 149.5, 7.5],
      [54, 149 - lift * 0.35, 7.5],
      [67 - lift * 0.25, 146 - lift, 4.5],
    ] as const;
    const path = points.map(([x, y, r]): Disc => [x - ox, y - oy, r]);
    // Nace del anca: ahí no lleva contorno.
    const rump = back(0);
    const skip = (x: number, y: number): boolean => y + oy < 134 && rump(x + ox, y + oy) !== null;
    const ramp = (x: number, y: number): Ramp =>
      x + ox > 44 + (Math.floor(y) % 4 < 2 ? 0 : 3) ? BLACK : WHITE;
    part(c, (p) => paint(p, tube(path), { ramp, neon: { ...NEON, on: WHITE } }), { skip });
  });
}

// ---- Las animaciones -------------------------------------------------------------------------------

const looking = (dx: number, dy = 0): Face => ({ dx, dy });
const happy: Face = { mood: 'happy' };
const smug: Face = { mood: 'smug', dx: 0.6, dy: 1 };

export const rouletteDealer = canvasSprite('roulette_dealer', [W, H], {
  idle: { fps: 2, loop: true, frames: [hold(frame(), 900), hold(frame({ breath: 1 }), 900)] },
  blink: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ face: { mood: 'half' } }), 50),
      hold(frame({ face: { mood: 'blink' } }), 110),
      hold(frame({ face: { mood: 'half' } }), 50),
      hold(frame(), 60),
    ],
  },
  twitch: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ face: { twitch: true } }), 80),
      hold(frame(), 80),
      hold(frame({ face: { twitch: true } }), 80),
      hold(frame(), 60),
    ],
  },
  look: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ face: looking(1), head: [1, 0] }), 700),
      hold(frame(), 160),
      hold(frame({ face: looking(-0.6, 0.6) }), 600),
      hold(frame(), 80),
    ],
  },
  throw: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ face: looking(1, -0.4), wheel: WHEEL_ARM.windUp, head: [-1, 1] }), 130),
      hold(frame({ face: looking(1), wheel: WHEEL_ARM.swipe, head: [3, 0] }), 110),
      hold(frame({ face: looking(1, 0.5), wheel: WHEEL_ARM.follow, head: [3, 1] }), 150),
      hold(frame({ face: looking(1), head: [1, 0] }), 80),
    ],
  },
  watch_up: still(frame({ face: looking(1, -1), head: [1, 0] })),
  watch_mid: still(frame({ face: looking(1), head: [1, 0] })),
  watch_down: still(frame({ face: looking(1, 1), head: [1, 1] })),
  happy: {
    fps: 6,
    loop: true,
    frames: [
      hold(frame({ face: happy, wheel: WHEEL_ARM.waveUp, head: [0, -1] }), 170),
      hold(frame({ face: happy, wheel: WHEEL_ARM.waveDown, head: [0, 1] }), 170),
    ],
  },
  smug: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ face: smug, front: FRONT_ARM.reach, head: [2, 1] }), 240),
      hold(frame({ face: smug, front: FRONT_ARM.drag, head: [1, 0] }), 120),
      hold(frame({ face: smug }), 160),
      hold(frame({ face: smug, front: FRONT_ARM.reach, head: [2, 1] }), 200),
      hold(frame({ face: smug, front: FRONT_ARM.drag, head: [1, 0] }), 120),
      hold(frame({ face: smug }), 800),
    ],
  },
});

export const rouletteDealerTail = canvasSprite(
  'roulette_dealer_tail',
  [ROULETTE_TAIL.w, ROULETTE_TAIL.h],
  {
    idle: {
      fps: 6,
      loop: true,
      frames: [0, 0, 1, 4, 8, 11, 12, 10, 6, 2].map((lift, i) =>
        hold(tail(lift), i === 0 ? 700 : 110),
      ),
    },
  },
);
