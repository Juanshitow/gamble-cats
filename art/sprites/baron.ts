/**
 * El Barón Zarpas (`bg_baron`), dueño del casino: un persa plateado enorme, de cara chata y cachetes largos. Lo que lo
 * hace inconfundible, de lejos y en silueta: el cuello altísimo de la capa, los bigotes enroscados de aristócrata y las
 * garras de oro. Cada fila de la hoja es una pose y cada columna, una cara (`baronLayout.ts`).
 */
import {
  BARON_FRAME,
  BARON_SHEET,
  baronFrames,
  type BaronBody,
} from '../backgrounds/baronLayout.ts';
import type { GuideFace } from '../backgrounds/guideLayout.ts';
import type { PaletteName } from '../palette.ts';
import { PixelCanvas, defineBackground } from './canvas.ts';
import { STD_LEGEND } from './dsl.ts';
import { catMark } from './objectKit.ts';
import { dome, line, paint, part, triangle, tube, type Disc, type P, type Ramp } from './sculpt.ts';

const { w: W, h: H } = BARON_FRAME;
const CX = 122;

const FUR: Ramp = ['white', 'rare_common', 'grey_2', 'grey_1'];
const PALE: Ramp = ['white', 'white', 'rare_common', 'grey_2'];
const COAT: Ramp = ['plum_3', 'plum_2', 'plum_1', 'night_1'];
/** El saco y las mangas: sin el tono más claro, que en formas tan grandes queda como una mancha. */
const VELVET: Ramp = ['plum_2', 'plum_2', 'plum_1', 'night_1'];
const LINING: Ramp = ['velvet_3', 'velvet_2', 'velvet_1', 'velvet_0'];
const SATIN: Ramp = ['grey_1', 'night_2', 'night_1', 'ink'];
const GOLD: Ramp = ['gold_4', 'gold_3', 'gold_2', 'gold_1'];
const SHIRT: Ramp = ['white', 'white', 'rare_common', 'grey_2'];

type Eyes = 'lazy' | 'shut' | 'joy' | 'rage' | 'scared';
type Mouth = 'frown' | 'say' | 'shout' | 'teeth' | 'wobble' | 'grin';

interface Arm {
  elbow: P;
  paw: P;
  /** Las garras: hacia dónde apuntan (en alto, para arriba). */
  claws: 'down' | 'up' | 'in';
}

interface Pose {
  /** La cabeza: cuánto baja. */
  headDy: number;
  eyes: Eyes;
  /** Ceño: cuánto cae la ceja hacia la nariz (px por px); negativo = preocupado. */
  brow: number;
  /** Los bigotes: 1 enroscados para arriba, -1 caídos. */
  curl: 1 | -1;
  left: Arm;
  right: Arm;
  cane?: boolean;
  /** Todo erizado y despeinado. */
  ruffled?: boolean;
  sweat?: boolean;
  /** La boca cuando está callado. */
  rest: Mouth;
}

const POSES: Record<BaronBody, Pose> = {
  calm: {
    headDy: 0,
    eyes: 'lazy',
    brow: 0.32,
    curl: 1,
    left: { elbow: [46, 196], paw: [104, 206], claws: 'down' },
    right: { elbow: [198, 196], paw: [138, 201], claws: 'down' },
    cane: true,
    rest: 'frown',
  },
  laugh: {
    headDy: -4,
    eyes: 'joy',
    brow: 0.1,
    curl: 1,
    left: { elbow: [42, 194], paw: [92, 214], claws: 'in' },
    right: { elbow: [208, 184], paw: [200, 146], claws: 'up' },
    rest: 'grin',
  },
  angry: {
    headDy: 3,
    eyes: 'rage',
    brow: 0.62,
    curl: 1,
    left: { elbow: [34, 184], paw: [36, 142], claws: 'up' },
    right: { elbow: [210, 184], paw: [208, 142], claws: 'up' },
    ruffled: true,
    rest: 'teeth',
  },
  nervous: {
    headDy: 5,
    eyes: 'scared',
    brow: -0.4,
    curl: -1,
    left: { elbow: [48, 200], paw: [104, 208], claws: 'in' },
    right: { elbow: [196, 200], paw: [140, 208], claws: 'in' },
    ruffled: true,
    sweat: true,
    rest: 'wobble',
  },
};

// ---- La capa y el cuerpo ---------------------------------------------------------------------------

/** El cuello de la capa: dos alas altísimas detrás de la cabeza, forradas de rojo y con vivo de oro. */
function cape(c: PixelCanvas): void {
  // La capa, que cae por los costados.
  part(c, (p) => paint(p, dome(CX, 268, 112, 112, 2.6), { ramp: COAT, cuts: [0.5, 0.02] }));
  for (const side of [-1, 1] as const) {
    const at = (x: number, y: number): P => [CX + side * x, y];
    const wing = (grow: number): readonly [P, P, P] => [
      at(98 + grow, 34 - grow * 1.6),
      at(20, 172 + grow),
      at(60 + grow, 178 + grow),
    ];
    part(c, (p) => paint(p, triangle(...wing(4)), { ramp: GOLD }));
    part(c, (p) => {
      paint(p, triangle(...wing(0)), { ramp: LINING, cuts: [0.55, 0.1] });
      // Pliegues del forro, desde la punta.
      p.forEach((x, y, color) => {
        if (color === null) return;
        const slope = (side * (x - CX) - 98) / (y - 20);
        const k = Math.abs(slope * 9) % 1;
        if (k < 0.14) p.set(x, y, 'velvet_0');
      });
    });
  }
}

/** El saco de terciopelo cruzado, con solapas de satén, la pechera con volados y el medallón. */
function body(c: PixelCanvas): void {
  part(c, (p) => {
    const belly = dome(CX, 222, 84, 74, 2.5);
    paint(p, (x, y) => (y < H ? belly(x, Math.min(y, 226)) : null), {
      ramp: VELVET,
      cuts: [0.42, -0.02],
      drop: (x, y) => (((x - CX) / 66) ** 2 + ((y - 118) / 48) ** 2 < 1 ? 1 : 0),
    });
  });
  // La pechera.
  part(c, (p) => paint(p, triangle([CX - 30, 138], [CX + 30, 138], [CX, 216]), { ramp: SHIRT }));
  for (let i = 0; i < 4; i++) {
    const y = 160 + i * 13;
    const half = 17 - i * 3;
    part(c, (p) => paint(p, dome(CX, y, half, 8, 2.4), { ramp: SHIRT }), { fold: 'grey_2' });
    for (let x = -half + 4; x < half - 1; x += 5) c.vline(CX + x, y + 2, 4, 'rare_common');
  }
  for (const side of [-1, 1] as const) {
    const at = (x: number, y: number): P => [CX + side * x, y];
    part(c, (p) => {
      paint(p, triangle(at(24, 134), at(56, 150), at(4, 224)), { ramp: SATIN, cuts: [0.5, 0] });
    });
    line(c, at(56, 150), at(5, 222), 'gold_2');
  }
  // Botones cruzados.
  for (const side of [-1, 1] as const)
    for (const y of [214, 230]) {
      c.ellipse(CX + side * 19 + 0.5, y, 3.6, 3.6, 'ink');
      c.ellipse(CX + side * 19 + 0.5, y, 2.6, 2.6, 'gold_2');
      c.rect(CX + side * 19 - 1, y - 2, 2, 2, 'gold_4');
    }
}

/** El medallón de la casa: una moneda de oro con cabeza de gato, prendida al cuello. */
function medal(c: PixelCanvas, dy: number): void {
  const y = 152 + dy;
  part(c, (p) => paint(p, dome(CX, y, 11, 11), { ramp: GOLD }));
  c.ellipse(CX, y, 7.6, 7.6, 'velvet_1');
  c.ellipse(CX, y, 6.6, 6.6, 'velvet_2');
  c.stamp(catMark(6, 'y'), STD_LEGEND, CX - 3, y - 3);
}

function cane(c: PixelCanvas): void {
  c.rect(CX - 3, 206, 7, H - 206, 'ink');
  c.rect(CX - 2, 206, 5, H - 206, 'night_1');
  c.vline(CX - 1, 206, H - 206, 'grey_1');
}

function caneHead(c: PixelCanvas): void {
  part(c, (p) => {
    for (const side of [-1, 1] as const)
      paint(p, triangle([CX + side * 9, 176], [CX + side * 2, 184], [CX + side * 11, 188]), {
        ramp: GOLD,
      });
    paint(p, dome(CX, 190, 12, 10, 2.2), { ramp: GOLD });
  });
  for (const x of [-6, 4]) c.rect(CX + x, 188, 3, 2, 'ink');
  c.rect(CX - 1, 192, 2, 2, 'ink');
}

// ---- Los brazos ----------------------------------------------------------------------------------------

function arm(c: PixelCanvas, side: -1 | 1, { elbow, paw, claws }: Arm): void {
  const wrist: P = [paw[0] + (elbow[0] - paw[0]) * 0.36, paw[1] + (elbow[1] - paw[1]) * 0.36];
  part(c, (p) =>
    paint(
      p,
      tube([
        [CX + side * 68, 168, 20],
        [...elbow, 18],
        [...wrist, 14],
      ]),
      { ramp: VELVET, cuts: [0.35, -0.12] },
    ),
  );
  // El brillo del terciopelo en el hombro.
  c.ellipse(CX + side * 68 - 6, 156, 5, 2.5, 'plum_3');
  // Puño de encaje y gemelo.
  part(c, (p) => paint(p, dome(wrist[0], wrist[1], 14.5, 12.5, 2.4), { ramp: SHIRT }), {
    fold: 'grey_2',
  });
  c.ellipse(wrist[0], wrist[1], 2.6, 2.6, 'gold_2');
  c.rect(Math.round(wrist[0]) - 1, Math.round(wrist[1]) - 2, 2, 2, 'gold_4');
  hand(c, paw, claws);
}

/** Una pata enorme con cuatro garras de oro. */
function hand(c: PixelCanvas, [x, y]: P, claws: Arm['claws']): void {
  const up = claws === 'up';
  const dir = up ? -1 : 1;
  const len = claws === 'in' ? 6 : 11;
  const toes = [-12, -4, 4, 12] as const;
  const claw = (dx: number): void => {
    const [bx, by] = [x + dx, y + dir * (9 - Math.abs(dx) * 0.22)];
    part(c, (p) =>
      paint(p, triangle([bx - 3, by], [bx + 3, by], [bx + dx * 0.16, by + dir * len]), {
        ramp: GOLD,
      }),
    );
  };
  if (up) toes.forEach(claw);
  part(c, (p) => paint(p, dome(x, y, 18, 13, 2.4), { ramp: FUR }));
  for (const dx of toes) {
    const cy = y + dir * (6 - Math.abs(dx) * 0.2);
    part(c, (p) => paint(p, dome(x + dx, cy, 5.4, 6), { ramp: PALE }), { fold: 'grey_2' });
  }
  if (up) {
    c.ellipse(x, y + 4, 7, 5, 'plum_3');
    c.ellipse(x - 0.5, y + 3.2, 6, 4, 'pink');
    for (const dx of toes) c.ellipse(x + dx, y - 4 + Math.abs(dx) * 0.2, 2.2, 2.4, 'pink');
    return;
  }
  toes.forEach(claw);
}

// ---- La cabeza --------------------------------------------------------------------------------------------

function ears(c: PixelCanvas, dy: number, flat: boolean): void {
  for (const side of [-1, 1] as const) {
    const at = (x: number, y: number): P => [CX + side * x, y + dy];
    const tip = flat ? at(66, 50) : at(47, 39);
    part(c, (p) => paint(p, triangle(tip, at(24, 56), at(54, 74)), { ramp: FUR }));
    const inner = triangle(flat ? at(60, 53) : at(45, 46), at(33, 57), at(50, 68));
    c.forEach((x, y) => {
      if (inner(x + 0.5, y + 0.5)) c.set(x, y, 'plum_3');
    });
  }
}

/** Mechones de pelo largo: van de atrás para adelante, cada uno con su luz. */
function mane(c: PixelCanvas, dy: number, ruffled: boolean): void {
  const tufts: readonly [from: P, to: P, half: number][] = [
    [[40, 74], [79, 84], 13],
    [[42, 92], [84, 108], 14],
    [[38, 108], [78, 132], 15],
    [[28, 120], [58, 152], 15],
    [[12, 126], [30, 160], 14],
  ];
  for (const side of [-1, 1] as const)
    for (const [from, to, half] of tufts) {
      const [fx, fy] = [CX + side * from[0], from[1] + dy];
      const lift = ruffled ? -13 : 0;
      const [tx, ty] = [CX + side * (to[0] + (ruffled ? 5 : 0)), to[1] + dy + lift];
      const len = Math.hypot(tx - fx, ty - fy);
      const [nx, ny] = [(-(ty - fy) / len) * half, ((tx - fx) / len) * half];
      part(
        c,
        (p) => paint(p, triangle([fx + nx, fy + ny], [fx - nx, fy - ny], [tx, ty]), { ramp: FUR }),
        {
          fold: 'grey_1',
        },
      );
    }
}

function skull(c: PixelCanvas, dy: number): void {
  part(
    c,
    (p) =>
      paint(p, dome(CX, 94 + dy, 59, 45, 2.3), {
        ramp: FUR,
        cuts: [0.24, -0.16],
      }),
    // Por los costados se funde con los mechones.
    { fold: 'grey_2', skip: (_x, y) => y > 78 + dy },
  );
  // El copete: tres rayas de humo en la frente.
  for (const [x, top, len] of [
    [-9, 55, 14],
    [0, 52, 19],
    [9, 55, 14],
  ] as const)
    for (let i = 0; i < len; i++) {
      const half = i < len * 0.6 ? 2 : 1;
      c.rect(CX + x - half, top + dy + i, half * 2, 1, 'grey_1');
    }
}

function eye(c: PixelCanvas, side: -1 | 1, dy: number, eyes: Eyes, brow: number): void {
  const [cx, cy] = [CX + side * 27, 92 + dy];
  if (eyes === 'shut' || eyes === 'joy') {
    for (let dx = -12; dx <= 12; dx++) {
      const bend = Math.round((dx / 12) ** 2 * 7);
      const y = cy + (eyes === 'joy' ? bend - 4 : 4 - bend);
      c.rect(cx + dx, y - 1, 1, 3, 'ink');
    }
  } else {
    const wide = eyes === 'scared';
    const [rx, ry] = wide ? [14, 14] : [14, 12];
    const lid = (x: number): number => {
      const inward = -(x - cx) * side;
      if (wide) return -99;
      return cy + (eyes === 'lazy' ? -3 : -4) + Math.round(inward * brow * 0.8);
    };
    const pupil: P = wide ? [2.4, 3.2] : eyes === 'rage' ? [2, 5] : [3.4, 8];
    for (let y = cy - 15; y <= cy + 15; y++)
      for (let x = cx - 15; x <= cx + 15; x++) {
        const [px, py] = [x - cx, y + 0.5 - cy];
        const d = Math.hypot(px / rx, py / ry);
        const top = lid(x);
        if (d > 1 || y < top - 1) continue;
        let color: PaletteName = 'ink';
        if (y > top && d < 0.87) {
          const t = py / ry;
          if (wide) color = t < -0.45 ? 'rare_common' : 'white';
          else if (eyes === 'rage') color = t < 0 ? 'velvet_3' : t < 0.5 ? 'neon_orange' : 'gold_3';
          else color = t < 0.1 ? 'velvet_3' : t < 0.55 ? 'neon_orange' : 'gold_3';
          if (wide && Math.hypot(px / 6.6, py / 7) <= 1) color = 'neon_orange';
          if (Math.hypot(px / pupil[0], (py - (wide ? 0 : 1)) / pupil[1]) <= 1) color = 'ink';
          if (Math.hypot((px + 5) / 2.6, (py - (wide ? -5 : 1)) / 2.4) <= 1) color = 'white';
        }
        c.set(x, y, color);
      }
  }
  // La ceja: un mechón espeso.
  const h = eyes === 'joy' ? 15 : eyes === 'scared' ? 19 : 11;
  /** `inward`: 1 = la punta que da a la nariz. */
  const at = (inward: number): number => cy - h + inward * 14 * brow;
  part(
    c,
    (p) =>
      paint(
        p,
        tube([
          [cx - 14, at(side), 2.4],
          [cx, cy - h - 2, 4.4],
          [cx + 14, at(-side), 2.4],
        ]),
        { ramp: PALE },
      ),
    { fold: 'grey_1' },
  );
}

function mouth(c: PixelCanvas, dy: number, kind: Mouth): void {
  const y = 121 + dy;
  if (kind === 'frown' || kind === 'wobble') {
    for (let dx = -15; dx <= 15; dx++) {
      const bend =
        kind === 'frown' ? Math.round((dx / 15) ** 2 * 5) : Math.round(Math.sin(dx * 0.75) * 1.6);
      c.rect(CX + dx, y + 2 + bend, 1, 2, 'ink');
    }
    return;
  }
  const [rx, ry, cy] =
    kind === 'say' ? [10, 6, y + 4] : kind === 'shout' ? [17, 12, y + 8] : [19, 7, y + 4];
  part(c, (p) => p.ellipse(CX, cy, rx, ry, 'velvet_0'));
  for (let yy = cy - ry; yy < cy + ry; yy++)
    for (let xx = CX - rx; xx < CX + rx; xx++) {
      if (c.get(Math.round(xx), Math.round(yy)) !== 'velvet_0') continue;
      if (((xx - CX) / (rx * 0.7)) ** 2 + ((yy - cy - ry * 0.75) / (ry * 0.7)) ** 2 < 1)
        c.set(Math.round(xx), Math.round(yy), 'velvet_3');
    }
  if (kind === 'teeth' || kind === 'grin') {
    c.forEach((px, py, color) => {
      if (Math.abs(px - CX) > rx || Math.abs(py - cy) > ry) return;
      if (color === 'velvet_0' || color === 'velvet_3')
        c.set(
          px,
          py,
          (px - CX) % 6 === 0 || Math.round(py) === Math.round(cy) ? 'grey_1' : 'white',
        );
    });
    return;
  }
  for (const side of [-1, 1] as const) {
    const x = CX + side * Math.round(rx * 0.55);
    for (let i = 0; i < (kind === 'shout' ? 6 : 4); i++)
      c.rect(
        x - 1 + Math.floor(i / 3),
        cy - ry + 2 + i,
        Math.max(1, 3 - Math.floor(i / 2)),
        1,
        'white',
      );
  }
}

/** La trompa chata, con la nariz bien arriba, y los bigotes enroscados. */
function muzzle(c: PixelCanvas, dy: number, curl: 1 | -1): void {
  const y = 110 + dy;
  for (const side of [-1, 1] as const)
    part(c, (p) => paint(p, dome(CX + side * 11, y + 2, 14, 10.5), { ramp: PALE }), {
      fold: 'grey_2',
    });
  // Bigotes: gruesos en la trompa y finitos en la punta, que se enrosca.
  for (const side of [-1, 1] as const) {
    const at = (x: number, yy: number, r: number): Disc => [CX + side * x, y + yy, r];
    const path: readonly Disc[] =
      curl > 0
        ? [
            at(8, 7, 5),
            at(28, 11, 5),
            at(50, 6, 4),
            at(63, -8, 3),
            at(58, -20, 2.4),
            at(49, -16, 1.8),
            at(52, -10, 1.4),
          ]
        : [at(8, 7, 5), at(26, 12, 4.6), at(42, 22, 3.6), at(50, 38, 2.8), at(56, 50, 1.6)];
    part(c, (p) => paint(p, tube(path), { ramp: PALE, cuts: [0.3, -0.1] }), { fold: 'night_3' });
  }
  // Nariz.
  part(c, (p) =>
    paint(p, triangle([CX - 7, y - 9], [CX + 7, y - 9], [CX, y - 1]), {
      ramp: ['pink', 'plum_3', 'plum_2', 'plum_1'],
    }),
  );
  c.hline(CX - 4, y - 8, 4, 'pink');
  c.vline(CX, y - 1, 9, 'grey_1');
}

function drops(c: PixelCanvas, dy: number): void {
  for (const [x, y] of [
    [CX - 58, 58],
    [CX + 62, 66],
    [CX + 50, 44],
  ] as const) {
    part(c, (p) => {
      p.ellipse(x, y + dy, 3, 3.6, 'pastel_blue');
      p.rect(x - 1, y + dy - 6, 2, 4, 'pastel_blue');
    });
    c.rect(x - 2, y + dy - 1, 1, 2, 'white');
  }
}

function drawPose(c: PixelCanvas, bodyId: BaronBody, face: GuideFace): void {
  const pose = POSES[bodyId];
  const dy = pose.headDy;
  const eyes: Eyes = face === 'blink' && pose.eyes !== 'joy' ? 'shut' : pose.eyes;
  const kind: Mouth = face === 'say' ? 'say' : face === 'shout' ? 'shout' : pose.rest;
  cape(c);
  ears(c, dy, bodyId === 'angry' || bodyId === 'nervous');
  body(c);
  mane(c, dy, pose.ruffled === true);
  skull(c, dy);
  mouth(c, dy, kind);
  muzzle(c, dy, pose.curl);
  for (const side of [-1, 1] as const) eye(c, side, dy, eyes, pose.brow);
  medal(c, dy);
  if (pose.cane) cane(c);
  if (pose.cane) caneHead(c);
  arm(c, -1, pose.left);
  arm(c, 1, pose.right);
  if (pose.sweat) drops(c, dy);
}

export const baronSheet = defineBackground({
  id: 'bg_baron',
  size: [BARON_SHEET.w, BARON_SHEET.h],
  transparent: true,
  draw: (c) => {
    for (const { body: id, face, x, y } of baronFrames()) {
      const p = new PixelCanvas(W, H);
      drawPose(p, id, face);
      p.forEach((px, py, color) => {
        if (color !== null) c.set(x + px, y + py, color);
      });
    }
  },
});
