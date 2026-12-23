/**
 * El Crupier de la mesa de Blackjack (`blackjack_dealer`, 200×164): el gato esmoquin del Catdex (negro
 * con el hocico y los deditos blancos, ojos dorados, visera verde, ligas de oro, chaleco rojo y moño), grande, sentado
 * frente a ti del otro lado de la mesa. De la fila `BLACKJACK_DEALER_SIZE.table` para abajo lo tapa la
 * mesa: solo asoman los brazos, que se apoyan en la caja de fichas.
 *
 * Se dibuja por partes con volumen, como la Gata Ruleta (`sculpt.ts`). Una pose dice dónde va cada pata y qué cara pone;
 * cada cuadro es una pose. Tiene cara de póquer: casi nunca se le mueve un bigote. El juego elige qué animación toca:
 *
 * - `idle` (en bucle): respira. De vez en cuando, `blink` (parpadea), `twitch` (mueve una oreja) o
 *   `look` (mira tus cartas y las suyas).
 * - `shuffle` (en bucle): baraja mientras la mesa espera.
 * - `deal`: saca una carta del zapato (a su izquierda, a tu derecha) y la empuja por el paño.
 * - `flip`: da vuelta la carta tapada. `peek`: con un As o un 10 a la vista, la espía.
 * - `tip`: ganaste: se toca la visera. `pay`: te paga de su caja de fichas.
 * - `smirk`: ganó la casa: una sonrisita apenas, y arrastra tus fichas.
 * - `cheer`: el Blackjack es de la casa: se le rompe la cara de póquer y festeja a los saltitos, con la visera por el aire.
 * - `angry` y `sulk`: el Blackjack es tuyo: se queda helado, baja las orejas, echa vapor y golpea la mesa; después se queda
 *   ofendido, de brazos cruzados.
 * - `watch_down`: mira tus cartas y espera que decidas.
 */
import {
  BLACKJACK_DEALER_SIZE,
  DEALER_PARTY,
  DEALER_TANTRUM,
} from '../backgrounds/blackjackLayout.ts';
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from './canvas.ts';
import { drawn } from './canvasSprite.ts';
import { hold, STD_LEGEND, type Rows, type TimedFrame } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';
import { catMark } from './objectKit.ts';
import {
  bowTie,
  dome,
  line,
  paint,
  part,
  triangle,
  tube,
  type P,
  type Ramp,
  type Surface,
} from './sculpt.ts';

const { w: W, h: H, table: TABLE } = BLACKJACK_DEALER_SIZE;
const CX = W / 2;

const FUR: Ramp = ['fur_black_1', 'fur_black', 'night_2', 'night_1'];
const WHITE: Ramp = ['white', 'white', 'rare_common', 'grey_2'];
const VEST: Ramp = ['velvet_3', 'velvet_2', 'velvet_1', 'velvet_0'];
const SATIN: Ramp = ['grey_2', 'fur_black_1', 'fur_black', 'ink'];
/** El neón del salón en el pelaje negro: celeste de un lado y rosa del otro. */
const NEON = { left: 'rare_special', right: 'rare_mythic' } as const;

/** Un brazo: el codo y la pata (el hombro sale del cuerpo). `palm`: muestra las almohadillas. */
interface Arm {
  elbow: P;
  paw: P;
  palm?: boolean;
}

interface Pose {
  /** Respira: baja todo el cuerpo 1 px. */
  breath?: boolean;
  /** Salta: sube todo el cuerpo (px). */
  hop?: number;
  /** La visera, por el aire (px sobre la cabeza). */
  visorUp?: number;
  /** La cabeza, aparte (agacharla para espiar o tocarse la visera). */
  headDy?: number;
  eyes?: 'open' | 'closed' | 'half' | 'happy' | 'wide' | 'angry' | 'sulk';
  /** Hacia dónde miran las pupilas (px). */
  look?: P;
  /** Mueve la oreja derecha (la de tu derecha). */
  twitch?: boolean;
  /** Las orejas para los costados: enojado. */
  flatEars?: boolean;
  /** Los cachetes colorados. */
  blush?: PaletteName;
  /** La venita del enojo y el vapor que le sale de las orejas (1 o 2: cuánto subió). */
  vein?: boolean;
  steam?: 1 | 2;
  mouth?: 'flat' | 'smirk' | 'open' | 'gasp' | 'teeth' | 'pout';
  left?: Arm;
  right?: Arm;
  /** De brazos cruzados: el derecho tapa la otra pata. */
  crossed?: boolean;
  deck?: 'flat' | 'left' | 'right' | 'riffle';
}

// ---- Los brazos ------------------------------------------------------------------------------------

/** Los brazos de tu izquierda (su derecha, hacia la caja y tus fichas) y de tu derecha (al zapato). */
const LEFT = {
  rest: { elbow: [55, 119], paw: [76, 130] },
  tray: { elbow: [57, 119], paw: [88, 128] },
  push: { elbow: [53, 125], paw: [70, 150] },
  sweepOut: { elbow: [46, 124], paw: [54, 148] },
  sweepIn: { elbow: [54, 123], paw: [81, 140] },
  clapUp: { elbow: [51, 114], paw: [80, 98], palm: true },
  clapIn: { elbow: [55, 115], paw: [91, 103] },
  shuffle: { elbow: [57, 119], paw: [81, 127] },
  party: { elbow: [45, 107], paw: [39, 84], palm: true },
  partyLow: { elbow: [45, 112], paw: [43, 93], palm: true },
  fist: { elbow: [47, 110], paw: [57, 90] },
  slam: { elbow: [51, 121], paw: [69, 137] },
  cross: { elbow: [58, 121], paw: [117, 107] },
  lift: { elbow: [57, 117], paw: [81, 121] },
} as const satisfies Record<string, Arm>;

const RIGHT = {
  rest: { elbow: [145, 119], paw: [124, 130] },
  reach: { elbow: [157, 109], paw: [174, 122] },
  slide: { elbow: [151, 122], paw: [126, 145] },
  lift: { elbow: [149, 117], paw: [137, 127] },
  peek: { elbow: [148, 122], paw: [115, 140] },
  visor: { elbow: [157, 84], paw: [145, 43] },
  clapUp: { elbow: [149, 114], paw: [120, 98], palm: true },
  clapIn: { elbow: [145, 115], paw: [109, 103] },
  shuffle: { elbow: [143, 119], paw: [119, 127] },
  party: { elbow: [155, 107], paw: [161, 84], palm: true },
  partyLow: { elbow: [155, 112], paw: [157, 93], palm: true },
  fist: { elbow: [153, 110], paw: [143, 90] },
  slam: { elbow: [149, 121], paw: [131, 137] },
  cross: { elbow: [142, 122], paw: [84, 112] },
  lift2: { elbow: [143, 117], paw: [119, 121] },
} as const satisfies Record<string, Arm>;

/** La manga de la camisa, del hombro a la muñeca: blanca, con la liga dorada y el puño con su gemelo. */
function sleeve(c: PixelCanvas, shoulder: P, { elbow, paw }: Arm): void {
  const wrist: P = [paw[0] + (elbow[0] - paw[0]) * 0.34, paw[1] + (elbow[1] - paw[1]) * 0.34];
  const path = [
    [...shoulder, 9.5],
    [...elbow, 8.5],
    [...wrist, 7],
  ] as const;
  // La liga, cruzada al brazo un poco antes del codo.
  const [ux, uy] = [elbow[0] - shoulder[0], elbow[1] - shoulder[1]];
  const len = Math.hypot(ux, uy);
  part(c, (p) => {
    paint(p, tube(path), { ramp: WHITE, cuts: [0.12, -0.3] });
    p.forEach((x, y, color) => {
      if (color === null) return;
      const along = ((x + 0.5 - shoulder[0]) * ux + (y + 0.5 - shoulder[1]) * uy) / len;
      if (along < len * 0.42 || along >= len * 0.42 + 4) return;
      const edge = along < len * 0.42 + 1;
      p.set(x, y, edge ? 'gold_4' : color === 'white' ? 'gold_3' : 'gold_2');
    });
  });
  part(c, (p) => paint(p, dome(wrist[0], wrist[1], 7.5, 7), { ramp: WHITE }), { fold: 'grey_1' });
  c.stamp(catMark(5, 'y'), STD_LEGEND, Math.round(wrist[0]) - 2, Math.round(wrist[1]) - 2);
}

/** La pata: negra, con los deditos blancos (o la palma, con sus almohadillas). */
function paw(c: PixelCanvas, { paw: at, palm }: Arm): void {
  const [x, y] = [Math.round(at[0]), Math.round(at[1])];
  part(c, (p) => {
    const ramp = (px: number, py: number): Ramp =>
      palm || py > y - 1.5 + (Math.floor(px) % 3 === 0 ? 1 : 0) ? WHITE : FUR;
    paint(p, dome(x, y, 10, palm ? 9 : 7.5, 2.3), { ramp });
  });
  if (palm) {
    c.ellipse(x, y + 3, 4.2, 3, 'pink');
    c.hline(x - 2, y + 5, 5, 'plum_3');
    for (const [dx, dy] of [
      [-6, -1],
      [-2, -4],
      [3, -4],
      [6, -1],
    ] as const)
      c.ellipse(x + dx, y + dy, 1.6, 1.8, 'pink');
    return;
  }
  for (const dx of [-3, 3]) c.vline(x + dx, y + 3, 4, 'grey_1');
}

// ---- El cuerpo ---------------------------------------------------------------------------------

/** El torso: camisa blanca, chaleco de terciopelo con vivo dorado y botones, hasta el borde de la mesa. */
function torso(c: PixelCanvas, dy: number): void {
  const open = (y: number): number => (117 + dy - y) * 0.62;
  part(c, (p) => {
    const chest = dome(CX, 126 + dy, 50, 42, 2.4);
    const ramp = (x: number, y: number): Ramp => {
      const d = Math.abs(x - CX);
      const armhole = y < 106 + dy && d > 33 + (y - 86 - dy) * 0.25;
      return armhole || d < open(y) ? WHITE : VEST;
    };
    // La cabeza le hace sombra a los hombros y al cuello.
    const drop = (x: number, y: number): number =>
      ((x - CX) / 42) ** 2 + ((y - 62 - dy) / 31) ** 2 < 1 ? 1 : 0;
    paint(p, (x, y) => (y < TABLE ? chest(x, y) : null), { ramp, drop, cuts: [0.42, -0.02] });
    // El vivo dorado del escote, las tablas de la camisa y los botones.
    for (let y = 86 + dy; y < 117 + dy; y++) {
      const half = Math.round(open(y));
      p.rect(CX - half - 2, y, 2, 1, 'gold_3');
      p.rect(CX + half, y, 2, 1, 'gold_2');
      if (half > 7) {
        p.set(CX - 6, y, 'rare_common');
        p.set(CX + 5, y, 'rare_common');
      }
    }
  });
  c.vline(CX - 1, 116 + dy, TABLE - 116 - dy, 'velvet_0');
  c.rect(CX - 1, 107 + dy, 2, 2, 'gold_2');
  c.rect(CX + 2, 118 + dy, 3, 3, 'gold_2');
  c.rect(CX + 2, 118 + dy, 2, 2, 'gold_4');
  // El bolsillo con una carta, y la cadenita del reloj que cuelga hasta el botón.
  const [px, py] = [CX + 20, 112 + dy];
  c.rect(px - 1, py - 6, 9, 7, 'ink');
  c.rect(px, py - 5, 7, 6, 'white');
  for (const [hx, hy] of [
    [2, -3],
    [4, -3],
    [2, -2],
    [3, -2],
    [4, -2],
    [3, -1],
  ] as const)
    c.set(px + hx, py + hy, 'velvet_3');
  c.hline(px - 2, py + 1, 11, 'gold_2');
  c.hline(px - 2, py + 2, 11, 'velvet_0');
  for (let x = CX + 6; x < px + 3; x++) {
    const t = (x - CX - 6) / (px - CX - 3);
    c.set(
      x,
      Math.round(py + 7 - t * 5 + Math.sin(t * Math.PI) * 3),
      x % 2 === 0 ? 'gold_4' : 'gold_2',
    );
  }
}

/** El cuello de la camisa, con las puntas dobladas. */
function collar(c: PixelCanvas, dy: number): void {
  for (const side of [-1, 1] as const) {
    const at = (x: number, y: number): P => [CX + side * x, 84 + dy + y];
    part(c, (p) => paint(p, triangle(at(0, -2), at(22, -4), at(13, 13)), { ramp: WHITE }), {
      fold: 'grey_1',
    });
  }
}

// ---- La cabeza ---------------------------------------------------------------------------------

/** El filo de neón en los bordes empinados: 1 px, celeste a la izquierda y rosa a la derecha. */
function neonEdge(p: PixelCanvas): void {
  const edges: [number, number, PaletteName][] = [];
  p.forEach((x, y, color) => {
    if (color === null) return;
    const side = x < CX ? -1 : 1;
    if (p.get(x + side, y) !== null) return;
    // Empinado: arriba y abajo el borde sigue en la misma columna o, a lo sumo, un escalón más adentro.
    const goes = (dy: number): boolean => {
      const inner = p.get(x - side, y + dy) !== null && p.get(x - side, y + dy * 2) !== null;
      return p.get(x, y + dy) !== null || inner;
    };
    if (goes(-1) && goes(1)) edges.push([x, y, side < 0 ? NEON.left : NEON.right]);
  });
  for (const [x, y, color] of edges) p.set(x, y, color);
}

function ear(c: PixelCanvas, side: -1 | 1, twitch: boolean, hy: number, flat = false): void {
  const at = (x: number, y: number): P => [CX + side * x, hy + y];
  if (flat) {
    // De avioncito: apuntan para afuera y un poco para abajo.
    part(c, (p) => {
      paint(p, triangle(at(66, -17), at(24, -30), at(38, 2)), { ramp: FUR });
      neonEdge(p);
    });
    const inner = triangle(at(60, -15), at(34, -20), at(38, -5));
    c.forEach((x, y) => {
      if (inner(x + 0.5, y + 0.5)) c.set(x, y, y < hy - 14 ? 'plum_3' : 'pink');
    });
    return;
  }
  const tip = twitch ? at(43, -38) : at(36, -48);
  part(c, (p) => {
    paint(p, triangle(tip, at(11, -24), at(42, -6)), { ramp: FUR });
    neonEdge(p);
  });
  const pink = triangle(twitch ? at(39, -31) : at(34, -39), at(19, -23), at(37, -13));
  const shade = hy + (twitch ? -27 : -31);
  c.forEach((x, y) => {
    if (pink(x + 0.5, y + 0.5)) c.set(x, y, y < shade - 2 ? 'plum_3' : 'pink');
  });
}

/** Ojo grande y dorado, de pupila rasgada; el párpado, casi recto: mirada de jugador. */
function eye(c: PixelCanvas, cx: number, cy: number, side: -1 | 1, pose: Pose): void {
  const eyes = pose.eyes ?? 'open';
  if (eyes === 'closed' || eyes === 'happy') {
    for (let dx = -9; dx <= 9; dx++) {
      const bend = Math.round((dx / 9) ** 2 * 6);
      const y = cy + (eyes === 'happy' ? bend - 4 : 4 - bend);
      c.rect(cx + dx, y - 1, 1, 4, 'ink');
      c.rect(cx + dx, y, 1, 2, eyes === 'happy' ? 'gold_3' : 'grey_1');
    }
    return;
  }
  const [lx, ly] = pose.look ?? [0, 0];
  if (eyes === 'wide' || eyes === 'angry' || eyes === 'sulk') {
    moodyEye(c, cx, cy, side, eyes, [lx, ly]);
    return;
  }
  const lid = (x: number): number =>
    cy +
    (eyes === 'half' ? 0 : -7) +
    Math.round(((x - cx) * side * (eyes === 'half' ? 0 : -1)) / 9);
  const oval = (x: number, y: number, ox: number, oy: number, rx: number, ry: number): boolean =>
    ((x - ox) / rx) ** 2 + ((y - oy) / ry) ** 2 <= 1;
  for (let y = cy - 13; y <= cy + 12; y++)
    for (let x = cx - 12; x <= cx + 12; x++) {
      const [ux, uy] = [x + 0.5, y + 0.5];
      const top = lid(x);
      if (!oval(ux, uy, cx + 0.5, cy, 11.3, 11.6) || y < top - 1) continue;
      let color: PaletteName = 'ink';
      if (y > top && oval(ux, uy, cx + 0.5, cy, 9.8, 10.1)) {
        const t = (uy - cy) / 10;
        color = t < -0.35 ? 'gold_2' : t < 0.5 ? 'gold_3' : 'gold_4';
        if (oval(ux, uy, cx + 0.5 + lx, cy + 0.5 + ly, 3.6, 7.6)) color = 'ink';
        const gy = eyes === 'half' ? 3.5 : -2.5;
        if (oval(ux, uy, cx - 3 + lx, cy + gy + ly * 0.6, 2.4, eyes === 'half' ? 1.6 : 2.6))
          color = 'white';
        if (oval(ux, uy, cx + 4.5 + lx, cy + 4.5 + ly * 0.6, 1.3, 1.3)) color = 'white';
      }
      c.set(x, y, color);
    }
  if (eyes === 'half') c.hline(cx - 11, cy - 2, 23, 'fur_black_1');
}

/** Los ojos de cuando se le va la cara de póquer: como platos, furiosos (el párpado cae hacia la nariz) u ofendidos. */
function moodyEye(
  c: PixelCanvas,
  cx: number,
  cy: number,
  side: -1 | 1,
  mood: 'wide' | 'angry' | 'sulk',
  [lx, ly]: P,
): void {
  const [rx, ry] = mood === 'wide' ? [12.6, 13.4] : [11.3, 11.6];
  // Hacia la nariz, el párpado baja; hacia afuera, sube.
  const lid = (x: number): number => {
    const inward = -(x - cx) * side;
    if (mood === 'wide') return -99;
    return cy + (mood === 'angry' ? -4 : 0) + Math.round(inward * (mood === 'angry' ? 0.55 : 0.25));
  };
  const pupil: P = mood === 'wide' ? [1.8, 2.6] : mood === 'angry' ? [2.3, 4.6] : [3.4, 6];
  for (let y = cy - 14; y <= cy + 14; y++)
    for (let x = cx - 13; x <= cx + 13; x++) {
      const [dx, dy] = [x + 0.5 - cx - 0.5, y + 0.5 - cy];
      const top = lid(x);
      const d = Math.hypot(dx / rx, dy / ry);
      if (d > 1 || y < top - 2) continue;
      let color: PaletteName = 'ink';
      if (y > top && d < 0.87) {
        const t = dy / ry;
        if (mood === 'angry') color = t < 0.1 ? 'neon_orange' : t < 0.55 ? 'gold_3' : 'gold_4';
        else color = t < -0.35 ? 'gold_2' : t < 0.5 ? 'gold_3' : 'gold_4';
        const [px, py] = [dx - lx, dy - ly - (mood === 'wide' ? 0 : 2)];
        if (Math.hypot(px / pupil[0], py / pupil[1]) <= 1) color = 'ink';
        if (mood === 'wide' && Math.hypot((dx + 5) / 2.4, (dy + 5) / 2.6) <= 1) color = 'white';
        if (mood !== 'wide' && Math.hypot((px + 3) / 1.6, (py - 1) / 1.4) <= 1) color = 'white';
      }
      c.set(x, y, color);
    }
  if (mood === 'wide') return;
  // La ceja, gruesa y clara para que se lea sobre el pelo negro.
  for (let x = cx - 11; x <= cx + 11; x++) c.rect(x, lid(x) - 4, 1, 2, 'grey_1');
}

/** La venita del enojo, arriba a la derecha. */
function vein(c: PixelCanvas, x: number, y: number): void {
  part(c, (p) => {
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      for (const [dx, dy] of [
        [2, 8],
        [3, 8],
        [2, 7],
        [3, 7],
        [2, 6],
        [3, 6],
        [2, 5],
        [3, 5],
        [4, 4],
        [3, 4],
        [4, 3],
        [5, 3],
        [5, 2],
        [6, 3],
        [6, 2],
        [7, 3],
        [7, 2],
        [8, 3],
        [8, 2],
      ] as const)
        p.set(x + sx * dx, y + sy * dy, dx + dy > 10 ? 'velvet_3' : 'neon_orange');
    }
  });
}

/** Vapor que sale de las orejas: dos nubecitas por lado, que suben y crecen. */
function steam(c: PixelCanvas, hy: number, k: 1 | 2): void {
  const clouds: readonly [number, number, number][] =
    k === 1
      ? [
          [64, -29, 4.5],
          [70, -36, 3],
        ]
      : [
          [67, -36, 6],
          [76, -43, 4.5],
          [63, -26, 3],
        ];
  for (const side of [-1, 1] as const)
    part(c, (p) => {
      for (const [x, y, r] of clouds)
        paint(p, dome(CX + side * x, hy + y, r, r * 0.9), { ramp: WHITE });
    });
}

function muzzle(c: PixelCanvas, y: number, mood: Pose['mouth'] = 'flat'): void {
  c.hline(CX - 5, y, 10, 'pink');
  c.hline(CX - 4, y + 1, 8, 'pink');
  c.hline(CX - 3, y + 2, 6, 'plum_3');
  c.hline(CX - 1, y + 3, 2, 'plum_3');
  c.hline(CX - 4, y, 2, 'white');
  c.rect(CX - 1, y + 4, 2, 2, 'line_warm');
  const curve = [0, 1, 2, 2, 2, 1, 0];
  if (mood === 'open') {
    // Una carcajada: los colmillitos arriba y la lengua abajo.
    for (let i = 0; i < 11; i++) {
      const half = i < 2 ? 10 : Math.round(10 * Math.sqrt(1 - ((i - 1) / 10.5) ** 2));
      c.hline(CX - half, y + 6 + i, half * 2, i === 0 ? 'line_warm' : 'velvet_0');
      if (i > 5) c.hline(CX - half + 2, y + 6 + i, half * 2 - 4, 'pink');
    }
    for (const x of [CX - 8, CX + 6]) {
      c.rect(x, y + 7, 2, 2, 'white');
      c.set(x + (x < CX ? 0 : 1), y + 9, 'white');
    }
    return whiskerDots(c, y);
  }
  if (mood === 'gasp') {
    c.ellipse(CX, y + 11, 4.5, 5, 'line_warm');
    c.ellipse(CX, y + 11, 3.4, 4, 'velvet_0');
    return whiskerDots(c, y);
  }
  if (mood === 'teeth') {
    // Los dientes apretados.
    for (let i = 0; i < 9; i++) {
      const half = i === 0 || i === 8 ? 10 : 12;
      c.hline(CX - half, y + 6 + i, half * 2, 'line_warm');
      if (i > 0 && i < 8 && i !== 4)
        c.hline(CX - 11, y + 6 + i, 22, i < 4 ? 'white' : 'rare_common');
    }
    for (let x = CX - 8; x < CX + 10; x += 4) c.vline(x, y + 7, 7, 'grey_2');
    c.hline(CX - 11, y + 10, 22, 'line_warm');
    return whiskerDots(c, y);
  }
  if (mood === 'pout') {
    [0, 0, 1, 1, 2, 3].forEach((dy, i) => {
      c.rect(CX + i, y + 7 + dy, 1, 2, 'line_warm');
      c.rect(CX - 1 - i, y + 7 + dy, 1, 2, 'line_warm');
    });
    return whiskerDots(c, y);
  }
  curve.forEach((dy, i) => {
    c.set(CX - 1 - i, y + 6 + dy, 'line_warm');
    if (mood !== 'smirk') c.set(CX + i, y + 6 + dy, 'line_warm');
  });
  if (mood === 'smirk') {
    // Apenas, de un solo lado.
    for (let i = 0; i < 12; i++) {
      const up = i < 4 ? 8 : 8 - Math.round((i - 3) * 0.65);
      c.rect(CX + i, y + up - (i < 2 ? 1 : 0), 1, i > 5 ? 2 : 1, 'line_warm');
    }
    c.set(CX + 12, y + 1, 'line_warm');
    c.set(CX + 13, y + 2, 'line_warm');
  }
  whiskerDots(c, y);
}

/** Los puntitos de donde salen los bigotes. */
function whiskerDots(c: PixelCanvas, y: number): void {
  for (const side of [-1, 1] as const)
    for (const [dx, dy] of [
      [10, 4],
      [13, 6],
      [10, 8],
    ] as const)
      c.set(CX + side * dx - (side < 0 ? 1 : 0), y + dy, 'grey_2');
}

/** La visera de croupier: la vincha con su filete de oro y el ala verde, translúcida, que sale hacia ti. */
function visor(c: PixelCanvas, hy: number): void {
  part(c, (p) => {
    for (let dx = -37; dx <= 36; dx++) {
      const top = hy - 30 + Math.round((dx * dx) / 330);
      for (let y = top; y < hy - 18; y++) {
        const row = y - top;
        p.set(
          CX + dx,
          y,
          row === 0
            ? 'felt_2'
            : row < 4
              ? 'felt_1'
              : row < 6
                ? dx < 6
                  ? 'gold_3'
                  : 'gold_2'
                : 'felt_0',
        );
      }
      if (dx < -8 && dx > -30) p.set(CX + dx, top + 4, 'gold_4');
    }
  });
  part(c, (p) => {
    for (let dx = -49; dx <= 48; dx++) {
      const u = (dx + 0.5) / 49;
      const y0 = hy - 22 + Math.round(u * u * 5);
      const y1 = hy - 10 - Math.round(u * u * 6);
      for (let y = y0; y <= y1; y++) {
        const slant = dx + (y - y0) * 1.4;
        const glare = (slant > -34 && slant < -22) || (slant > -19 && slant < -15);
        const color: PaletteName =
          y >= y1 - 1
            ? dx < 14
              ? 'rare_uncommon'
              : 'felt_3'
            : glare
              ? 'felt_3'
              : dx < 14
                ? 'felt_lit'
                : 'felt_2';
        p.set(CX + dx, y, y === y0 ? 'felt_1' : color);
      }
    }
  });
  c.stamp(catMark(6, 'U'), STD_LEGEND, CX - 2, hy - 27);
  c.stamp(catMark(6, 'l'), STD_LEGEND, CX - 3, hy - 28);
}

function head(c: PixelCanvas, pose: Pose, dy: number): void {
  const hy = 52 + dy;
  if (pose.steam) steam(c, hy, pose.steam);
  ear(c, -1, false, hy, pose.flatEars);
  ear(c, 1, pose.twitch ?? false, hy, pose.flatEars);
  part(c, (p) => {
    const skull = dome(CX, hy + 3, 42, 31, 2.5);
    const tufts = ([-1, 1] as const).flatMap((s) => {
      const q = (x: number, y: number): P => [CX + s * x, hy + y];
      return [triangle(q(37, 4), q(46, 17), q(31, 22)), triangle(q(33, 15), q(39, 27), q(21, 30))];
    });
    const surface: Surface = (x, y) => {
      const n = skull(x, y);
      if (n) return n;
      return tufts.some((t) => t(x, y)) ? [x < CX ? -0.8 : 0.8, 0.3, 0.5] : null;
    };
    // La mancha blanca: baja en punta por la frente y se abre en el hocico, con el borde de pelo.
    const ramp = (x: number, y: number): Ramp => {
      const d = Math.abs(x - CX);
      const zig = Math.floor(d) % 4 < 2 ? 0 : 1.5;
      const blaze = d < 2.5 + Math.max(0, y - hy + 6) * 0.42;
      const cheeks = (d / 25) ** 2 + ((y - hy - 21 + zig) / 14) ** 2 < 1;
      return (y < hy + 12 && blaze) || cheeks ? WHITE : FUR;
    };
    // El ala de la visera le hace sombra a la frente.
    const drop = (x: number, y: number): number => (y < hy - 5 - ((x - CX) / 49) ** 2 * 6 ? 1 : 0);
    paint(p, surface, { ramp, drop, cuts: [0, -0.34] });
    neonEdge(p);
  });
  for (const side of [-1, 1] as const)
    eye(c, CX + side * 20 - (side < 0 ? 1 : 0), hy + 5, side, pose);
  if (pose.blush)
    for (const side of [-1, 1] as const) c.ellipse(CX + side * 34, hy + 20, 5, 2.6, pose.blush);
  muzzle(c, hy + 14, pose.mouth);
  visor(c, hy - (pose.visorUp ?? 0));
  if (pose.vein) vein(c, CX + 42, hy - 37);
  // Los bigotes: blancos sobre el pelo negro y la pared, grises sobre el hocico.
  for (const side of [-1, 1] as const)
    for (const [y0, x1, y1] of [
      [18, 57, 13],
      [22, 60, 22],
      [26, 56, 31],
    ] as const) {
      line(c, [CX + side * 26, hy + y0], [CX + side * x1, hy + y1], 'white');
    }
}

// ---- El mazo ----------------------------------------------------------------------------------

/** Un taco de cartas de dorso, en perspectiva: la de arriba con su filete y los cantos debajo. */
function pile(p: PixelCanvas, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, 6, 'velvet_2');
  p.hline(x, y, w, 'gold_3');
  p.vline(x, y, 6, 'gold_3');
  p.vline(x + w - 1, y, 6, 'gold_2');
  if (w > 12) p.stamp(catMark(5, 'y'), STD_LEGEND, x + Math.floor(w / 2) - 2, y + 1);
  for (let i = 0; i < h; i++) p.hline(x, y + 6 + i, w, i % 2 === 0 ? 'cream' : 'rare_common');
}

function deck(c: PixelCanvas, kind: Pose['deck']): void {
  if (!kind) return;
  part(c, (p) => {
    if (kind === 'flat') pile(p, CX - 10, 118, 20, 5);
    if (kind === 'left') {
      pile(p, CX - 17, 113, 11, 3);
      pile(p, CX + 3, 121, 11, 3);
    }
    if (kind === 'right') {
      pile(p, CX - 14, 121, 11, 3);
      pile(p, CX + 6, 113, 11, 3);
    }
    if (kind === 'riffle') {
      // Las dos mitades se intercalan: un abanico de cantos y dorsos.
      for (let i = 0; i < 11; i++) {
        const lift = Math.round(Math.abs(i - 5) * 1.1);
        p.rect(CX - 11 + i * 2, 114 + lift, 1, 14 - lift, i % 2 === 0 ? 'cream' : 'velvet_3');
        p.rect(CX - 10 + i * 2, 114 + lift, 1, 14 - lift, i % 2 === 0 ? 'rare_common' : 'velvet_2');
        p.rect(CX - 11 + i * 2, 114 + lift, 2, 1, 'gold_3');
      }
    }
  });
}

// ---- Las poses ---------------------------------------------------------------------------------

function frame(pose: Pose = {}): Rows {
  return drawn(W, H, (c) => {
    const dy = (pose.breath ? 1 : 0) - (pose.hop ?? 0);
    const left = pose.left ?? LEFT.rest;
    const right = pose.right ?? RIGHT.rest;
    torso(c, dy);
    collar(c, dy);
    bowTie(c, CX, 91 + dy, SATIN, 14);
    head(c, pose, dy + (pose.headDy ?? 0));
    sleeve(c, [CX - 37, 102 + dy], left);
    if (pose.crossed) paw(c, left);
    sleeve(c, [CX + 37, 102 + dy], right);
    deck(c, pose.deck);
    if (!pose.crossed) paw(c, left);
    paw(c, right);
  });
}

const down: P = [0, 3];

/** Contento: ojos ^ ^, carcajada y cachetes rosados. */
const JOY = { eyes: 'happy', mouth: 'open', blush: 'pink' } as const satisfies Pose;
/** Furioso: cejas, dientes, orejas para atrás y la venita. */
const FURY = {
  eyes: 'angry',
  mouth: 'teeth',
  blush: 'velvet_3',
  flatEars: true,
  vein: true,
} as const satisfies Pose;

function party(): TimedFrame[] {
  const { gasp, hop, land, hops, clap, claps } = DEALER_PARTY;
  const jump = (i: number): TimedFrame[] => {
    // Un salto con las dos patas arriba y otro balanceándose, para un lado y para el otro.
    const [l, r] = [
      i % 4 === 3 ? LEFT.partyLow : LEFT.party,
      i % 4 === 1 ? RIGHT.partyLow : RIGHT.party,
    ];
    return [
      hold(frame({ ...JOY, hop: 3, visorUp: 9, left: l, right: r }), hop),
      hold(frame({ ...JOY, headDy: 1, left: LEFT.partyLow, right: RIGHT.partyLow }), land),
    ];
  };
  return [
    hold(frame({ eyes: 'wide', mouth: 'gasp', headDy: 1 }), gasp),
    ...Array.from({ length: hops }, (_, i) => jump(i)).flat(),
    ...Array.from({ length: claps }, () => [
      hold(frame({ ...JOY, left: LEFT.clapUp, right: RIGHT.clapUp, headDy: -1 }), clap),
      hold(frame({ ...JOY, left: LEFT.clapIn, right: RIGHT.clapIn }), clap),
    ]).flat(),
  ];
}

function tantrum(): TimedFrame[] {
  const { freeze, frown, up, down, slams, drum, drums } = DEALER_TANTRUM;
  return [
    hold(frame({ eyes: 'wide', mouth: 'gasp', headDy: -1 }), freeze),
    hold(frame({ ...FURY, headDy: 1 }), frown),
    ...Array.from({ length: slams }, () => [
      hold(frame({ ...FURY, left: LEFT.fist, right: RIGHT.fist, headDy: -1, steam: 1 }), up),
      hold(frame({ ...FURY, left: LEFT.slam, right: RIGHT.slam, headDy: 3, steam: 2 }), down),
    ]).flat(),
    ...Array.from({ length: drums }, (_, i) => {
      const [left, right] = i % 2 === 0 ? [LEFT.slam, RIGHT.fist] : [LEFT.fist, RIGHT.slam];
      return hold(frame({ ...FURY, left, right, headDy: 1, steam: i % 2 === 0 ? 1 : 2 }), drum);
    }),
  ];
}

const sulking = {
  eyes: 'sulk',
  mouth: 'pout',
  left: LEFT.cross,
  right: RIGHT.cross,
  crossed: true,
} as const;

const shuffleArms = { left: LEFT.shuffle, right: RIGHT.shuffle } as const;

export const blackjackDealer = canvasSprite('blackjack_dealer', [W, H], {
  idle: {
    fps: 10,
    loop: true,
    frames: [hold(frame(), 1100), hold(frame({ breath: true }), 1100)],
  },
  blink: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ eyes: 'half' }), 50),
      hold(frame({ eyes: 'closed' }), 110),
      hold(frame({ eyes: 'half' }), 50),
      hold(frame(), 60),
    ],
  },
  twitch: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ twitch: true }), 90),
      hold(frame(), 90),
      hold(frame({ twitch: true }), 90),
      hold(frame(), 60),
    ],
  },
  look: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ look: [-2, 2] }), 560),
      hold(frame(), 140),
      hold(frame({ look: [2, 2] }), 420),
      hold(frame(), 80),
    ],
  },
  shuffle: {
    fps: 8,
    loop: true,
    frames: [
      hold(frame({ ...shuffleArms, deck: 'flat', look: down }), 220),
      hold(frame({ left: LEFT.lift, right: RIGHT.shuffle, deck: 'left', look: down }), 120),
      hold(frame({ ...shuffleArms, deck: 'riffle', look: down }), 90),
      hold(frame({ left: LEFT.shuffle, right: RIGHT.lift2, deck: 'right', look: down }), 120),
      hold(frame({ ...shuffleArms, deck: 'riffle', look: down }), 90),
      hold(frame({ ...shuffleArms, deck: 'flat', breath: true }), 260),
    ],
  },
  deal: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ right: RIGHT.reach, look: [2, 1] }), 110),
      hold(frame({ right: RIGHT.slide, look: down }), 170),
      hold(frame({ right: RIGHT.lift }), 70),
    ],
  },
  flip: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ right: RIGHT.slide, look: down }), 120),
      hold(frame({ right: RIGHT.lift, look: down }), 140),
      hold(frame(), 60),
    ],
  },
  peek: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ right: RIGHT.slide, look: down }), 140),
      hold(frame({ right: RIGHT.peek, look: [0, 4], headDy: 2 }), 620),
      hold(frame({ right: RIGHT.lift }), 120),
      hold(frame(), 80),
    ],
  },
  tip: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ right: RIGHT.lift }), 80),
      hold(frame({ right: RIGHT.visor, headDy: 1 }), 380),
      hold(frame({ right: RIGHT.lift }), 90),
      hold(frame(), 60),
    ],
  },
  pay: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ left: LEFT.tray, look: [-2, 2] }), 160),
      hold(frame({ left: LEFT.push, look: down }), 240),
      hold(frame(), 80),
    ],
  },
  smirk: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ eyes: 'half', mouth: 'smirk', left: LEFT.sweepOut }), 200),
      hold(frame({ eyes: 'half', mouth: 'smirk', left: LEFT.sweepIn }), 150),
      hold(frame({ eyes: 'half', mouth: 'smirk', left: LEFT.sweepOut }), 180),
      hold(frame({ eyes: 'half', mouth: 'smirk', left: LEFT.sweepIn }), 150),
      hold(frame({ eyes: 'half', mouth: 'smirk' }), 700),
    ],
  },
  cheer: { fps: 10, loop: false, frames: party() },
  angry: { fps: 10, loop: false, frames: tantrum() },
  sulk: {
    fps: 10,
    loop: false,
    frames: [
      hold(frame({ ...sulking, flatEars: true, steam: 2, look: [3, 0] }), 420),
      hold(frame({ ...sulking, look: [3, 0], breath: true }), 520),
      hold(frame({ ...sulking, look: [-2, 0] }), 360),
      hold(frame({ ...sulking, look: [3, 0], breath: true }), 460),
    ],
  },
  watch_down: still(frame({ look: down })),
});
