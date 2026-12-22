/**
 * El Crupier de la mesa de Blackjack (`blackjack_dealer`, 200×164): el gato esmoquin del Catdex (negro
 * con el hocico y el pecho blancos, ojos amarillos, visera verde, chaleco rojo y moño), grande, sentado
 * frente a ti del otro lado de la mesa. De la fila `BLACKJACK_DEALER_SIZE.table` para abajo lo tapa la
 * mesa: solo asoman los brazos, que se apoyan en la caja de fichas.
 *
 * Se dibuja con el lienzo, por partes (el torso, la cabeza, cada brazo y cada pata), cada una con su
 * contorno de tinta. Una pose dice dónde va cada pata y qué cara pone; cada cuadro es una pose. Tiene
 * cara de póquer: casi nunca se le mueve un bigote. El juego elige qué animación toca:
 *
 * - `idle` (en bucle): respira. De vez en cuando, `blink` (parpadea), `twitch` (mueve una oreja) o
 *   `look` (mira tus cartas y las suyas).
 * - `shuffle` (en bucle): baraja mientras la mesa espera.
 * - `deal`: saca una carta del zapato (a su izquierda, a tu derecha) y la empuja por el paño.
 * - `flip`: da vuelta la carta tapada. `peek`: con un As o un 10 a la vista, la espía.
 * - `tip`: ganaste: se toca la visera. `pay`: te paga de su caja de fichas.
 * - `smirk`: ganó la casa: una sonrisita apenas, y arrastra tus fichas.
 * - `cheer` (en bucle): solo con un Blackjack natural se le rompe la cara de póquer y aplaude.
 * - `watch_down`: mira tus cartas y espera que decidas.
 */
import { BLACKJACK_DEALER_SIZE } from '../backgrounds/blackjackLayout.ts';
import type { PaletteName } from '../palette.ts';
import { PixelCanvas } from './canvas.ts';
import { drawn, inkOutline } from './canvasSprite.ts';
import { hold, type Rows } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';

const { w: W, h: H, table: TABLE } = BLACKJACK_DEALER_SIZE;
const CX = W / 2;

type P = readonly [x: number, y: number];
/** Un brazo: el codo y la pata (el hombro sale del cuerpo). */
interface Arm {
  elbow: P;
  paw: P;
}

interface Pose {
  /** Respira: baja todo el cuerpo 1 px. */
  breath?: boolean;
  /** La cabeza, aparte (agacharla para espiar o tocarse la visera). */
  headDy?: number;
  eyes?: 'open' | 'closed' | 'half' | 'happy';
  /** Hacia dónde miran las pupilas (px). */
  look?: P;
  /** Mueve la oreja derecha (la de tu derecha). */
  twitch?: boolean;
  mouth?: 'flat' | 'smirk' | 'open';
  left?: Arm;
  right?: Arm;
  deck?: 'flat' | 'left' | 'right' | 'riffle';
}

// ---- Los brazos ------------------------------------------------------------------------------------

/** Los brazos de tu izquierda (su derecha, hacia la caja y tus fichas) y de tu derecha (al zapato). */
const LEFT = {
  rest: { elbow: [56, 120], paw: [76, 130] },
  tray: { elbow: [58, 120], paw: [88, 128] },
  push: { elbow: [54, 126], paw: [70, 152] },
  sweepOut: { elbow: [44, 126], paw: [52, 150] },
  sweepIn: { elbow: [54, 124], paw: [82, 140] },
  clapUp: { elbow: [50, 112], paw: [86, 86] },
  clapIn: { elbow: [54, 112], paw: [95, 94] },
  shuffle: { elbow: [58, 120], paw: [82, 126] },
  lift: { elbow: [58, 118], paw: [82, 120] },
} as const satisfies Record<string, Arm>;

const RIGHT = {
  rest: { elbow: [144, 120], paw: [124, 130] },
  reach: { elbow: [160, 108], paw: [174, 122] },
  slide: { elbow: [154, 122], paw: [124, 146] },
  lift: { elbow: [150, 116], paw: [138, 126] },
  peek: { elbow: [148, 122], paw: [114, 140] },
  visor: { elbow: [156, 94], paw: [130, 38] },
  clapUp: { elbow: [150, 112], paw: [114, 86] },
  clapIn: { elbow: [146, 112], paw: [105, 94] },
  shuffle: { elbow: [142, 120], paw: [118, 126] },
  lift2: { elbow: [142, 118], paw: [118, 120] },
} as const satisfies Record<string, Arm>;

/** Dibuja `layer` en un lienzo aparte, le pone contorno y lo pega encima de `c`. */
function part(c: PixelCanvas, layer: (p: PixelCanvas) => void): void {
  const p = new PixelCanvas(W, H);
  layer(p);
  inkOutline(p);
  p.forEach((x, y, color) => {
    if (color !== null) c.set(x, y, color);
  });
}

/** Una línea gruesa (discos a lo largo del tramo). */
function thick(p: PixelCanvas, a: P, b: P, r: number, color: PaletteName, dx = 0, dy = 0): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    p.ellipse(a[0] + (b[0] - a[0]) * t + dx, a[1] + (b[1] - a[1]) * t + dy, r, r, color);
  }
}

/** La manga de la camisa, del hombro a la muñeca: blanca, con sombra abajo y el gemelo dorado. */
function sleeve(c: PixelCanvas, shoulder: P, arm: Arm): void {
  const { elbow, paw } = arm;
  const wrist: P = [paw[0] + (elbow[0] - paw[0]) * 0.28, paw[1] + (elbow[1] - paw[1]) * 0.28];
  part(c, (p) => {
    thick(p, shoulder, elbow, 7, 'rare_common');
    thick(p, elbow, wrist, 6, 'rare_common');
    thick(p, shoulder, elbow, 5.5, 'white', -1, -1.5);
    thick(p, elbow, wrist, 4.5, 'white', -1, -1.5);
    // El puño, con su gemelo.
    p.ellipse(wrist[0], wrist[1], 6, 6, 'rare_common');
    p.ellipse(wrist[0] - 1, wrist[1] - 1, 4.5, 4.5, 'white');
    p.rect(Math.round(wrist[0]) - 1, Math.round(wrist[1]), 2, 2, 'gold_3');
  });
}

/** La pata blanca (es un gato esmoquin), con los deditos. */
function paw(c: PixelCanvas, at: P): void {
  const [x, y] = [Math.round(at[0]), Math.round(at[1])];
  part(c, (p) => {
    p.ellipse(x, y, 8.5, 6.5, 'rare_common');
    p.ellipse(x - 1, y - 1, 7, 5, 'white');
    for (const dx of [-3, 0, 3]) p.vline(x + dx, y + 3, 3, 'ink');
  });
}

// ---- El cuerpo ---------------------------------------------------------------------------------

/** El torso: camisa blanca, chaleco rojo con su escote en V y botones, hasta el borde de la mesa. */
function torso(c: PixelCanvas, dy: number): void {
  part(c, (p) => {
    for (let y = 84 + dy; y < TABLE; y++) {
      for (let x = 0; x < W; x++) {
        const ex = (x + 0.5 - CX) / 50;
        const ey = (y + 0.5 - (124 + dy)) / 36;
        if (ex * ex + ey * ey > 1) continue;
        const shoulder = y < 104 + dy && Math.abs(x + 0.5 - CX) > 34;
        const vNeck = Math.abs(x + 0.5 - CX) < (114 + dy - y) * 0.55;
        let color: PaletteName = shoulder || vNeck ? 'white' : 'velvet_2';
        if (color === 'velvet_2' && Math.abs(x + 0.5 - CX) > 40) color = 'velvet_1';
        if (color === 'white' && shoulder && y > 98 + dy) color = 'rare_common';
        p.set(x, y, color);
      }
    }
    // Las solapas del chaleco y los botones dorados.
    for (let y = 86 + dy; y < 114 + dy; y++) {
      const half = Math.round((114 + dy - y) * 0.55);
      p.set(CX - half - 1, y, 'velvet_3');
      p.set(CX + half, y, 'velvet_3');
    }
    for (const by of [116, 121]) {
      p.rect(CX - 1, by + dy - 1, 2, 2, 'gold_3');
      p.set(CX - 1, by + dy - 1, 'gold_4');
    }
    // La pechera de la camisa, con su línea de botones.
    for (let y = 90 + dy; y < 112 + dy; y += 5) p.set(CX - 1, y, 'grey_2');
  });
}

/** El cuello de la camisa y el moño rojo. */
function collar(c: PixelCanvas, dy: number): void {
  const y = 84 + dy;
  part(c, (p) => {
    for (let i = 0; i < 8; i++) {
      p.hline(CX - 14 + i, y + i, 12 - i, 'white');
      p.hline(CX + 2, y + i, 12 - i, 'white');
    }
  });
  part(c, (p) => {
    for (let i = 0; i < 11; i++) {
      const h = Math.round(2 + i * 0.6);
      p.vline(CX - 3 - i, y + 4 - h, h * 2, i > 7 ? 'velvet_2' : 'velvet_3');
      p.vline(CX + 2 + i, y + 4 - h, h * 2, i > 7 ? 'velvet_2' : 'velvet_3');
    }
    p.rect(CX - 3, y, 6, 8, 'velvet_2');
    p.rect(CX - 2, y + 1, 4, 6, 'velvet_3');
    p.set(CX - 9, y + 2, 'pink');
    p.set(CX + 8, y + 2, 'pink');
  });
}

// ---- La cabeza ---------------------------------------------------------------------------------

function ear(p: PixelCanvas, side: -1 | 1, twitch: boolean, top: number): void {
  // Un triángulo: la base sobre la cabeza y la punta arriba (con la oreja movida, más afuera y abajo).
  const tip: P = twitch ? [CX + side * 42, top + 10] : [CX + side * 36, top];
  const a: P = [CX + side * 14, top + 26];
  const b: P = [CX + side * 40, top + 38];
  const inside = (x: number, y: number, s: number): boolean => {
    const [p0, p1, p2] = [tip, a, b];
    const d = (q: P, r: P) => (r[0] - q[0]) * (y - q[1]) - (r[1] - q[1]) * (x - q[0]);
    const d1 = d(p0, p1) * s;
    const d2 = d(p1, p2) * s;
    const d3 = d(p2, p0) * s;
    return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
  };
  for (let y = top - 2; y < top + 40; y++)
    for (let x = CX - 50; x < CX + 50; x++) {
      if (!inside(x + 0.5, y + 0.5, 1)) continue;
      p.set(x, y, 'fur_black');
    }
  // Lo de adentro, rosa y más chico.
  const mid: P = [(tip[0] + a[0] + b[0]) / 3, (tip[1] + a[1] + b[1]) / 3 + 3];
  const shrink = (q: P): P => [mid[0] + (q[0] - mid[0]) * 0.55, mid[1] + (q[1] - mid[1]) * 0.55];
  const [t2, a2, b2] = [shrink(tip), shrink(a), shrink(b)];
  for (let y = top; y < top + 40; y++)
    for (let x = CX - 50; x < CX + 50; x++) {
      const cross = (q: P, r: P) =>
        (r[0] - q[0]) * (y + 0.5 - q[1]) - (r[1] - q[1]) * (x + 0.5 - q[0]);
      const s1 = cross(t2, a2);
      const s2 = cross(a2, b2);
      const s3 = cross(b2, t2);
      if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0))
        p.set(x, y, y > mid[1] + 2 ? 'fur_black' : 'pink');
    }
}

function eye(p: PixelCanvas, cx: number, cy: number, pose: Pose): void {
  const eyes = pose.eyes ?? 'open';
  if (eyes === 'closed') {
    p.hline(cx - 6, cy + 1, 13, 'ink');
    p.hline(cx - 5, cy + 2, 11, 'ink');
    p.set(cx - 7, cy, 'ink');
    p.set(cx + 7, cy, 'ink');
    return;
  }
  if (eyes === 'happy') {
    for (let dx = -7; dx <= 7; dx++) {
      const y = cy + Math.round((dx * dx) / 12) - 2;
      p.set(cx + dx, y, 'gold_3');
      p.set(cx + dx, y + 1, 'ink');
      p.set(cx + dx, y - 1, 'ink');
    }
    return;
  }
  const [lx, ly] = pose.look ?? [0, 0];
  p.ellipse(cx, cy, 8.5, 9, 'ink');
  p.ellipse(cx, cy, 7, 7.5, 'gold_3');
  p.hline(cx - 4, cy - 6, 9, 'gold_2');
  p.hline(cx - 5, cy - 5, 11, 'gold_2');
  p.hline(cx - 3, cy + 6, 7, 'gold_4');
  p.ellipse(cx + lx, cy + ly, 2.5, 6, 'ink');
  p.rect(cx - 4 + lx, cy - 4 + ly, 2, 2, 'white');
  p.set(cx + 3 + lx, cy + 3 + ly, 'white');
  if (eyes === 'half') {
    // Párpados a media asta: la mitad de arriba, pelaje, con su línea.
    for (let y = cy - 10; y < cy - 1; y++)
      for (let x = cx - 9; x <= cx + 9; x++) if (p.get(x, y) !== null) p.set(x, y, 'fur_black');
    p.hline(cx - 8, cy - 1, 17, 'ink');
    p.hline(cx - 6, cy - 2, 13, 'grey_1');
  }
}

function head(c: PixelCanvas, pose: Pose, dy: number): void {
  const top = 4 + dy;
  const hy = 52 + dy;
  part(c, (p) => {
    ear(p, -1, false, top);
    ear(p, 1, pose.twitch ?? false, top);
    // La cabeza: un óvalo ancho con los cachetes esponjosos.
    p.ellipse(CX, hy, 38, 30, 'fur_black');
    p.ellipse(CX, hy + 10, 41, 21, 'fur_black');
    // El brillo del pelaje arriba (lo separa de la pared) y la sombra de los cachetes.
    for (let x = CX - 30; x <= CX + 30; x++) {
      const y = hy - Math.round(30 * Math.sqrt(Math.max(0, 1 - ((x - CX) / 38) ** 2))) + 1;
      p.set(x, y, 'grey_1');
    }
    // La mancha blanca: sube en punta por la frente y se abre en el hocico y el mentón.
    for (let y = hy - 14; y < hy + 32; y++) {
      for (let x = CX - 24; x <= CX + 24; x++) {
        const blaze = y < hy + 4 && Math.abs(x + 0.5 - CX) < (y - (hy - 14)) * 0.45 + 1;
        const ex = (x + 0.5 - CX) / 19;
        const ey = (y + 0.5 - (hy + 16)) / 14;
        if ((blaze || ex * ex + ey * ey <= 1) && p.get(x, y) !== null) {
          p.set(x, y, y > hy + 26 ? 'rare_common' : 'white');
        }
      }
    }
    eye(p, CX - 17, hy + 3, pose);
    eye(p, CX + 17, hy + 3, pose);
    // La nariz rosa y la boca.
    const ny = hy + 12;
    p.hline(CX - 4, ny, 8, 'pink');
    p.hline(CX - 3, ny + 1, 6, 'pink');
    p.hline(CX - 2, ny + 2, 4, 'pink');
    p.hline(CX - 3, ny, 2, 'white');
    p.vline(CX - 1, ny + 3, 3, 'ink');
    p.vline(CX, ny + 3, 3, 'ink');
    const mouth = pose.mouth ?? 'flat';
    if (mouth === 'open') {
      p.ellipse(CX, ny + 9, 6, 4, 'ink');
      p.ellipse(CX, ny + 10, 3.5, 2, 'pink');
    }
    for (let i = 1; i <= 6; i++) {
      const left = mouth === 'open' ? 0 : Math.round(Math.sin((i / 6) * Math.PI) * 2);
      const right = mouth === 'smirk' ? Math.round(i * 0.6) : left;
      p.set(CX - 1 - i, ny + 6 + left - (i === 6 ? 1 : 0), 'ink');
      p.set(CX + i, ny + 6 + (mouth === 'smirk' ? -right + 2 : right) - (i === 6 ? 1 : 0), 'ink');
    }
    if (mouth === 'smirk') {
      p.set(CX + 7, ny + 2, 'ink');
      p.set(CX + 8, ny + 2, 'grey_2');
    }
    // La visera: la vincha entre las orejas y el ala que sale hacia ti, con su sombra en la frente.
    for (let y = hy - 31; y < hy - 22; y++)
      for (let x = CX - 34; x <= CX + 34; x++) {
        if (p.get(x, y) === null) continue;
        p.set(x, y, y < hy - 29 ? 'felt_3' : 'felt_2');
      }
    for (let x = CX - 44; x <= CX + 44; x++) {
      const dip = Math.round(((x - CX) * (x - CX)) / 330);
      const y0 = hy - 26 + Math.round(dip / 3);
      const y1 = hy - 17 - dip;
      for (let y = y0; y <= y1; y++)
        p.set(x, y, y === y0 ? 'felt_3' : y > y1 - 2 ? 'felt_1' : 'felt_2');
    }
    p.hline(CX - 30, hy - 25, 61, 'gold_3');
    for (let x = CX - 30; x <= CX + 30; x++)
      for (let y = hy - 16; y < hy - 13; y++)
        if (p.get(x, y) === 'fur_black' && (x + y) % 2 === 0) p.set(x, y, 'ink');
  });
  // Los bigotes, sobre todo lo demás (salen del hocico hacia afuera, por encima de la pared).
  const wy = hy + 20;
  for (const s of [-1, 1] as const) {
    for (const [dy2, len, rise] of [
      [0, 30, -4],
      [3, 32, 0],
      [6, 28, 5],
    ] as const) {
      for (let i = 0; i < len; i++) {
        const x = CX + s * (14 + i);
        const y = wy + dy2 + Math.round((rise * i) / len);
        if (c.get(x, y) === 'fur_black' || c.get(x, y) === null || i > 8) c.set(x, y, 'cream');
      }
    }
  }
}

// ---- El mazo ----------------------------------------------------------------------------------

function deck(c: PixelCanvas, kind: Pose['deck']): void {
  if (!kind) return;
  part(c, (p) => {
    const pile = (x: number, y: number, w: number, h: number): void => {
      p.rect(x, y, w, h, 'cream');
      for (let yy = y + 1; yy < y + h; yy += 2) p.hline(x, yy, w, 'rare_common');
      p.hline(x, y, w, 'velvet_2');
    };
    if (kind === 'flat') pile(CX - 9, 122, 18, 7);
    if (kind === 'left') {
      pile(CX - 16, 116, 10, 6);
      pile(CX + 3, 123, 10, 5);
    }
    if (kind === 'right') {
      pile(CX - 13, 123, 10, 5);
      pile(CX + 6, 116, 10, 6);
    }
    if (kind === 'riffle') {
      for (let i = 0; i < 9; i++) {
        const x = CX - 9 + i * 2;
        p.vline(x, 118 + Math.abs(i - 4), 9 - Math.abs(i - 4), i % 2 === 0 ? 'cream' : 'velvet_2');
        p.vline(x + 1, 118 + Math.abs(i - 4), 9 - Math.abs(i - 4), 'rare_common');
      }
    }
  });
}

// ---- Las poses ---------------------------------------------------------------------------------

function frame(pose: Pose = {}): Rows {
  return drawn(W, H, (c) => {
    const dy = pose.breath ? 1 : 0;
    const left = pose.left ?? LEFT.rest;
    const right = pose.right ?? RIGHT.rest;
    torso(c, dy);
    collar(c, dy);
    head(c, pose, dy + (pose.headDy ?? 0));
    sleeve(c, [CX - 34, 100 + dy], left);
    sleeve(c, [CX + 34, 100 + dy], right);
    deck(c, pose.deck);
    paw(c, left.paw);
    paw(c, right.paw);
  });
}

const down: P = [0, 3];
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
    frames: [hold(frame({ eyes: 'closed' }), 120), hold(frame(), 60)],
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
  cheer: {
    fps: 6,
    loop: true,
    frames: [
      hold(
        frame({ eyes: 'happy', mouth: 'open', left: LEFT.clapUp, right: RIGHT.clapUp, headDy: -1 }),
        160,
      ),
      hold(frame({ eyes: 'happy', mouth: 'open', left: LEFT.clapIn, right: RIGHT.clapIn }), 160),
    ],
  },
  watch_down: still(frame({ look: down })),
});
