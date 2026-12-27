/**
 * El Crupier en grande, por partes: el gato esmoquin del Catdex (negro con el hocico y los deditos blancos, ojos dorados,
 * visera verde, ligas de oro, chaleco rojo y moño). Las comparten el de la mesa de Blackjack (`blackjackDealer.ts`) y el
 * que da el tutorial (`crupierGuide.ts`), así es siempre el mismo gato. Se dibuja con volumen (`sculpt.ts`) en un
 * cuadro de `CRUPIER_W` de ancho: la cabeza va centrada en `CX`.
 */
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from './canvas.ts';
import { STD_LEGEND } from './dsl.ts';
import { catMark } from './objectKit.ts';
import {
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

export const CRUPIER_W = 200;
export const CX = CRUPIER_W / 2;

export const FUR: Ramp = ['fur_black_1', 'fur_black', 'night_2', 'night_1'];
export const WHITE: Ramp = ['white', 'white', 'rare_common', 'grey_2'];
const VEST: Ramp = ['velvet_3', 'velvet_2', 'velvet_1', 'velvet_0'];
export const SATIN: Ramp = ['grey_2', 'fur_black_1', 'fur_black', 'ink'];
/** El neón del salón en el pelaje negro: celeste de un lado y rosa del otro. */
const NEON = { left: 'rare_special', right: 'rare_mythic' } as const;

/** Un brazo: el codo y la pata (el hombro sale del cuerpo). `palm`: muestra las almohadillas. */
export interface Arm {
  elbow: P;
  paw: P;
  palm?: boolean;
}

export interface CrupierPose {
  /** Respira: baja todo el cuerpo 1 px. */
  breath?: boolean;
  /** Salta: sube todo el cuerpo (px). */
  hop?: number;
  /** La visera, por el aire (px sobre la cabeza). */
  visorUp?: number;
  /** La cabeza, aparte (agacharla para espiar o tocarse la visera). */
  headDy?: number;
  eyes?:
    | 'open'
    | 'closed'
    | 'blink'
    | 'half'
    | 'happy'
    | 'wide'
    | 'angry'
    | 'sulk'
    | 'bright'
    | 'worry'
    | 'wink';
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
  mouth?: 'flat' | 'smirk' | 'open' | 'gasp' | 'teeth' | 'pout' | 'smile' | 'say' | 'wobble';
  left?: Arm;
  right?: Arm;
}

// ---- Los brazos ------------------------------------------------------------------------------------

/** La manga de la camisa, del hombro a la muñeca: blanca, con la liga dorada y el puño con su gemelo. */
export function sleeve(c: PixelCanvas, shoulder: P, { elbow, paw }: Arm): void {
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
export function paw(c: PixelCanvas, { paw: at, palm }: Arm): void {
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

/** Qué tan ancho es: la mitad del torso, y a cuánto del centro va el bolsillo (px). */
export interface TorsoShape {
  half: number;
  pocket: number;
}
/** Detrás de la mesa de Blackjack: ancho, con los brazos apoyados. */
const TABLE_TORSO: TorsoShape = { half: 50, pocket: 20 };

/** El torso: camisa blanca, chaleco de terciopelo con vivo dorado y botones, hasta la fila `bottom`. */
export function torso(
  c: PixelCanvas,
  dy: number,
  bottom: number,
  { half: halfW, pocket }: TorsoShape = TABLE_TORSO,
): void {
  const open = (y: number): number => (117 + dy - y) * 0.62;
  part(c, (p) => {
    const chest = dome(CX, 126 + dy, halfW, 42, 2.4);
    const ramp = (x: number, y: number): Ramp => {
      const d = Math.abs(x - CX);
      const armhole = y < 106 + dy && d > halfW - 17 + (y - 86 - dy) * 0.25;
      return armhole || d < open(y) ? WHITE : VEST;
    };
    // La cabeza le hace sombra a los hombros y al cuello.
    const drop = (x: number, y: number): number =>
      ((x - CX) / 42) ** 2 + ((y - 62 - dy) / 31) ** 2 < 1 ? 1 : 0;
    // De la panza para abajo sigue derecho, sin cerrarse.
    paint(p, (x, y) => (y < bottom ? chest(x, Math.min(y, 134 + dy)) : null), {
      ramp,
      drop,
      cuts: [0.42, -0.02],
    });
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
  c.vline(CX - 1, 116 + dy, bottom - 116 - dy, 'velvet_0');
  c.rect(CX - 1, 107 + dy, 2, 2, 'gold_2');
  c.rect(CX + 2, 118 + dy, 3, 3, 'gold_2');
  c.rect(CX + 2, 118 + dy, 2, 2, 'gold_4');
  // Los que en la mesa de Blackjack quedan tapados.
  for (let y = 132 + dy; y < bottom - 4; y += 14) {
    c.rect(CX + 2, y, 3, 3, 'gold_2');
    c.rect(CX + 2, y, 2, 2, 'gold_4');
  }
  // El bolsillo con una carta, y la cadenita del reloj que cuelga hasta el botón.
  const [px, py] = [CX + pocket, 112 + dy];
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
export function collar(c: PixelCanvas, dy: number): void {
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

/** Color de la línea del ojo cerrado. El del parpadeo se tiene que ver sobre el pelo negro. */
const LID = { closed: 'grey_1', blink: 'gold_2', happy: 'gold_3' } as const;

/** Ojo grande y dorado, de pupila rasgada; el párpado, casi recto: mirada de jugador. */
function eye(c: PixelCanvas, cx: number, cy: number, side: -1 | 1, pose: CrupierPose): void {
  const eyes = pose.eyes ?? 'open';
  if (eyes === 'closed' || eyes === 'blink' || eyes === 'happy') {
    for (let dx = -9; dx <= 9; dx++) {
      const bend = Math.round((dx / 9) ** 2 * 6);
      const y = cy + (eyes === 'happy' ? bend - 4 : 4 - bend);
      c.rect(cx + dx, y - 1, 1, 4, 'ink');
      c.rect(cx + dx, y, 1, 2, LID[eyes]);
    }
    return;
  }
  if (eyes === 'wink') {
    // Guiña el de tu derecha.
    eye(c, cx, cy, side, { ...pose, eyes: side < 0 ? 'bright' : 'happy' });
    return;
  }
  const [lx, ly] = pose.look ?? [0, 0];
  if (eyes === 'bright' || eyes === 'worry') {
    warmEye(c, cx, cy, side, eyes, [lx, ly]);
    return;
  }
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

/**
 * Los ojos de cuando te habla a ti, sin cara de póquer: bien abiertos y de pupila grande. Preocupado, el párpado cae
 * hacia afuera.
 */
function warmEye(
  c: PixelCanvas,
  cx: number,
  cy: number,
  side: -1 | 1,
  mood: 'bright' | 'worry',
  [lx, ly]: P,
): void {
  const lid = (x: number): number =>
    mood === 'bright' ? -99 : cy - 7 + Math.round((x - cx) * side * 0.38);
  const inside = (dx: number, dy: number, rx: number, ry: number): boolean =>
    (dx / rx) ** 2 + (dy / ry) ** 2 <= 1;
  for (let y = cy - 13; y <= cy + 12; y++)
    for (let x = cx - 12; x <= cx + 12; x++) {
      const [dx, dy] = [x - cx, y + 0.5 - cy];
      const top = lid(x);
      if (!inside(dx, dy, 11.3, 11.8) || y < top - 1) continue;
      let color: PaletteName = 'ink';
      if (y > top && inside(dx, dy, 9.8, 10.3)) {
        const t = dy / 10;
        color = t < -0.4 ? 'gold_2' : t < 0.45 ? 'gold_3' : 'gold_4';
        if (inside(dx - lx, dy - ly, 5, 8)) color = 'ink';
        if (inside(dx - lx + 3, dy - ly * 0.6 + 3.2, 2.7, 3)) color = 'white';
        if (inside(dx - lx - 3, dy - ly * 0.6 - 4, 1.5, 1.5)) color = 'white';
      }
      c.set(x, y, color);
    }
  if (mood === 'worry') for (let x = cx - 10; x <= cx + 10; x++) c.set(x, lid(x) - 2, 'grey_1');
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

function muzzle(c: PixelCanvas, y: number, mood: CrupierPose['mouth'] = 'flat'): void {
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
  if (mood === 'smile' || mood === 'say') {
    // La boca de gato con las puntas para arriba y, abajo, la boca abierta: apenas (sonríe) o hablando.
    const depth = mood === 'smile' ? 4 : 9;
    for (let i = 0; i < depth; i++) {
      const half = Math.round((mood === 'smile' ? 5.5 : 7) * Math.sqrt(1 - (i / depth) ** 2));
      c.hline(CX - half - 1, y + 8 + i, half * 2 + 2, 'line_warm');
      c.hline(CX - half, y + 8 + i, half * 2, i >= depth / 2 ? 'pink' : 'velvet_0');
      if (i === depth - 1) c.hline(CX - half, y + 9 + i, half * 2, 'line_warm');
    }
    [1, 2, 2, 2, 2, 1, 0, -1].forEach((dy, i) => {
      c.rect(CX + i, y + 6 + dy, 1, i < 6 ? 1 : 2, 'line_warm');
      c.rect(CX - 1 - i, y + 6 + dy, 1, i < 6 ? 1 : 2, 'line_warm');
    });
    return whiskerDots(c, y);
  }
  if (mood === 'wobble') {
    // Sonrisa nerviosa: una línea que tiembla.
    for (let x = -10; x < 10; x++) {
      const wave = Math.round(1.4 * Math.sin((x / 10) * Math.PI * 2.5));
      c.rect(CX + x, y + 9 + wave, 1, 2, 'line_warm');
    }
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

export function head(c: PixelCanvas, pose: CrupierPose, dy: number): void {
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
