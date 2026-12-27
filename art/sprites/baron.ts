/**
 * El Barón Zarpas (`bg_baron`), dueño del casino: un persa plateado enorme, de melena esponjosa y párpado caído. Lo que
 * lo hace inconfundible, de lejos y en silueta: el cuello altísimo de la capa, los bigotes enroscados de aristócrata y
 * las garras de oro. En lo demás es un gato como los otros (ojos redondos, hocico chico, bigotes finos y filo de neón).
 * Cada fila de la hoja es una pose y cada columna, una cara (`baronLayout.ts`).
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
import {
  dome,
  furEdge,
  line,
  neonEdge,
  paint,
  part,
  triangle,
  tube,
  type Disc,
  type P,
  type Ramp,
} from './sculpt.ts';

const { w: W, h: H } = BARON_FRAME;
const CX = 122;

const FUR: Ramp = ['white', 'rare_common', 'grey_2', 'grey_1'];
/** El pelo de la cara: sin el brillo blanco, que en algo tan grande parece plástico. */
const FACE: Ramp = ['rare_common', 'rare_common', 'grey_2', 'grey_1'];
const PALE: Ramp = ['white', 'white', 'rare_common', 'grey_2'];
const COAT: Ramp = ['plum_2', 'plum_1', 'plum_1', 'night_1'];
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

/** El cuello de la capa: dos pétalos altísimos detrás de la cabeza, forrados de rojo y con vivo de oro. */
function cape(c: PixelCanvas): void {
  // La capa, que cae por los costados.
  part(c, (p) => {
    paint(p, dome(CX, 268, 112, 112, 2.6), { ramp: COAT, cuts: [0.5, 0.02] });
    neonEdge(p, CX);
  });
  for (const side of [-1, 1] as const) {
    const petal = (grow: number): readonly Disc[] =>
      (
        [
          [46, 186, 22],
          [66, 140, 27],
          [80, 96, 22],
          [93, 58, 11],
          [101, 32, 2.5],
        ] as const
      ).map(([x, y, r]) => [CX + side * x, y, r + grow]);
    part(c, (p) => paint(p, tube(petal(3)), { ramp: GOLD, cuts: [0.1, -0.4] }));
    part(
      c,
      (p) => {
        paint(p, tube(petal(0)), { ramp: LINING, cuts: [0.45, 0] });
        // Pliegues del forro, que nacen en el cuello y se abren hacia la punta.
        for (const [x0, x1] of [
          [50, 84],
          [62, 94],
          [76, 99],
        ] as const)
          for (let i = 0; i <= 90; i++) {
            const t = i / 90;
            const x = Math.round(CX + side * (x0 + (x1 - x0) * t ** 0.8));
            const y = Math.round(172 - 124 * t);
            if (p.get(x, y) !== null) p.set(x, y, t < 0.75 ? 'velvet_0' : 'velvet_1');
          }
      },
      { fold: 'gold_1' },
    );
  }
}

/** Rombos déco bordados en el terciopelo, tono sobre tono. */
function brocade(p: PixelCanvas, on: PaletteName, thread: PaletteName): void {
  p.forEach((x, y, color) => {
    if (color !== on) return;
    const row = Math.floor(y / 14);
    const [u, v] = [(((x + (row % 2) * 9) % 18) + 18) % 18, y % 14];
    if (Math.abs(u - 9) + Math.abs(v - 7) === 3) p.set(x, y, thread);
  });
}

/** El saco de terciopelo cruzado, con solapas de satén, la pechera con volados y los botones. */
function body(c: PixelCanvas): void {
  part(c, (p) => {
    const belly = dome(CX, 222, 84, 74, 2.5);
    paint(p, (x, y) => (y < H ? belly(x, Math.min(y, 226)) : null), {
      ramp: VELVET,
      cuts: [0.42, -0.02],
      drop: (x, y) => (((x - CX) / 66) ** 2 + ((y - 118) / 48) ** 2 < 1 ? 1 : 0),
    });
    brocade(p, 'plum_2', 'plum_1');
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
  const y = 157 + dy;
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
  part(c, (p) => {
    paint(
      p,
      tube([
        [CX + side * 66, 170, 19],
        [...elbow, 17],
        [...wrist, 13],
      ]),
      { ramp: VELVET, cuts: [0.3, -0.16] },
    );
    brocade(p, 'plum_2', 'plum_1');
    // Las arrugas del codo.
    for (const [k, len] of [
      [-5, 7],
      [0, 10],
      [5, 6],
    ] as const)
      for (let i = 0; i < len; i++) {
        const [x, y] = [
          Math.round(elbow[0] - side * (4 + i)),
          Math.round(elbow[1] - 8 + k + i * 0.5),
        ];
        if (p.get(x, y) !== null) p.set(x, y, 'night_1');
      }
    neonEdge(p, CX);
  });
  // Puño de encaje y gemelo con cara de gato.
  part(c, (p) => paint(p, dome(wrist[0], wrist[1], 13, 11.5, 2.4), { ramp: SHIRT }), {
    fold: 'grey_2',
  });
  c.stamp(catMark(5, 'y'), STD_LEGEND, Math.round(wrist[0]) - 2, Math.round(wrist[1]) - 3);
  hand(c, paw, claws);
}

/** Una pata gordita, de deditos blancos, con las uñas bañadas en oro. */
function hand(c: PixelCanvas, [px, py]: P, claws: Arm['claws']): void {
  const [x, y] = [Math.round(px), Math.round(py)];
  const up = claws === 'up';
  const toes = [-11, -4, 4, 11] as const;
  const claw = (dx: number): void => {
    const by = up ? y - 12 + Math.abs(dx) * 0.35 : y + 10 - Math.abs(dx) * 0.2;
    const len = claws === 'in' ? 3 : 6;
    part(c, (p) =>
      paint(
        p,
        tube([
          [x + dx, by, 2.7],
          [x + dx * 1.04, by + (up ? -len : len), 0.8],
        ]),
        { ramp: GOLD, cuts: [0, -0.5] },
      ),
    );
  };
  toes.forEach(claw);
  part(c, (p) => {
    const white = (tx: number, ty: number): boolean =>
      up || ty > y - 0.5 + (Math.floor(tx) % 4 < 2 ? 0 : 1.5);
    paint(p, dome(x, y, 16.5, up ? 13.5 : 11.5, 2.4), {
      ramp: (tx, ty) => (white(tx, ty) ? PALE : FACE),
    });
  });
  if (up) {
    c.ellipse(x, y + 5, 6.4, 4.4, 'plum_3');
    c.ellipse(x - 0.5, y + 4.2, 5.8, 3.8, 'pink');
    for (const [dx, dy] of [
      [-10, -1],
      [-4, -6],
      [4, -6],
      [10, -1],
    ] as const)
      c.ellipse(x + dx, y + dy, 2.2, 2.5, 'pink');
    return;
  }
  for (const dx of [-8, 0, 8]) c.vline(x + dx, y + 4, 6, 'grey_1');
}

// ---- La cabeza --------------------------------------------------------------------------------------------

function ears(c: PixelCanvas, dy: number, flat: boolean): void {
  for (const side of [-1, 1] as const) {
    const at = (x: number, y: number): P => [CX + side * x, y + dy];
    const tip = flat ? at(80, 43) : at(50, 28);
    part(c, (p) => {
      paint(p, triangle(tip, at(18, flat ? 50 : 58), at(57, 80)), {
        ramp: FACE,
        cuts: [0.1, -0.3],
      });
      neonEdge(p, CX);
    });
    const inner = flat
      ? triangle(at(70, 49), at(38, 54), at(52, 70))
      : triangle(at(48, 38), at(28, 59), at(51, 74));
    const deep = dy + (flat ? 54 : 50);
    c.forEach((x, y) => {
      if (inner(x + 0.5, y + 0.5)) c.set(x, y, y < deep ? 'plum_3' : 'pink');
    });
    if (flat) continue;
    // El mechoncito que sale de la oreja.
    for (const [x0, x1, y1] of [
      [30, 37, 52],
      [33, 42, 55],
      [36, 46, 60],
    ] as const)
      line(c, at(x0, 68), at(x1, y1), 'white');
  }
}

/** Una corona de mechones alrededor de la cara: ángulos (0 = al costado, 90 = abajo), largo y grosor. */
interface Tufts {
  from: number;
  to: number;
  count: number;
  /** Desde dónde nacen y hasta dónde llegan, en proporción al óvalo de la melena. */
  root: number;
  tip: number;
  r: number;
}
const RUFF = { rx: 72, ry: 47, y: 109 } as const;
const OUTER: Tufts = { from: -34, to: 82, count: 7, root: 0.84, tip: 1.27, r: 10 };
const INNER: Tufts = { from: -12, to: 74, count: 6, root: 0.74, tip: 1.03, r: 9 };

/** La melena de persa: una bola de pelo con dos capas de mechones curvos, que terminan en punta. */
function mane(c: PixelCanvas, dy: number, ruffled: boolean): void {
  const layer = ({ from, to, count, root, tip, r }: Tufts, outer: boolean): void => {
    // De abajo para arriba: cada mechón tapa al de abajo.
    for (let i = count - 1; i >= 0; i--)
      for (const side of [-1, 1] as const) {
        const deg = from + ((to - from) * i) / (count - 1);
        // Uno largo y uno corto; erizado, todos más largos y para arriba.
        const reach = tip - (i % 2 === 0 ? 0 : 0.07) + (ruffled ? 0.06 : 0);
        const at = (k: number, turn: number, radius: number): Disc => {
          const a = ((deg + turn) * Math.PI) / 180;
          const [x, y] = [Math.cos(a) * RUFF.rx * k, Math.sin(a) * RUFF.ry * k];
          return [CX + side * x, RUFF.y + dy + y, radius];
        };
        const bend = ruffled ? -13 : 9;
        const mid = (root + reach) / 2;
        part(
          c,
          (p) => {
            paint(p, tube([at(root, 0, r), at(mid, 1, r * 0.72), at(reach, bend, 1)]), {
              ramp: outer ? FACE : FUR,
              cuts: [0.12, -0.3],
            });
            furEdge(p, outer ? FACE : FUR);
            if (outer) neonEdge(p, CX);
          },
          { fold: outer ? 'grey_1' : 'grey_2' },
        );
      }
  };
  layer(OUTER, true);
  part(
    c,
    (p) => {
      paint(p, dome(CX, RUFF.y + dy, RUFF.rx - 4, RUFF.ry - 1, 2.1), {
        ramp: FACE,
        cuts: [0.05, -0.35],
      });
      furEdge(p, FACE);
    },
    { skip: () => true },
  );
  layer(INNER, false);
}

function skull(c: PixelCanvas, dy: number): void {
  part(
    c,
    (p) => {
      // El hocico y el mentón, blancos, con el borde de pelo.
      const ramp = (x: number, y: number): Ramp => {
        const d = Math.abs(x - CX);
        const zig = Math.floor(d) % 4 < 2 ? 0 : 1.5;
        return (d / 29) ** 2 + ((y - 119 - dy + zig) / 16) ** 2 < 1 ? PALE : FACE;
      };
      paint(p, dome(CX, 95 + dy, 56, 42, 2.4), { ramp, cuts: [0.02, -0.52] });
      furEdge(p, FACE);
    },
    // Por los costados se funde con los mechones.
    { fold: 'grey_2', skip: (_x, y) => y > 76 + dy },
  );
  // Las rayas de humo de la frente, que terminan en punta, y dos en cada cachete.
  const stripe = (discs: readonly Disc[]): void => {
    const inside = tube(discs.map(([x, y, r]): Disc => [CX + x, y + dy, r]));
    c.forEach((x, y) => {
      if (inside(x + 0.5, y + 0.5)) c.set(x, y, 'grey_1');
    });
  };
  stripe([
    [0, 55, 2.6],
    [0, 64, 2.2],
    [0, 74, 0.8],
  ]);
  for (const side of [-1, 1]) {
    stripe([
      [side * 9, 56, 2.2],
      [side * 12, 63, 1.8],
      [side * 11, 70, 0.7],
    ]);
    stripe([
      [side * 19, 59, 1.7],
      [side * 22, 64, 1.4],
      [side * 22, 69, 0.6],
    ]);
    stripe([
      [side * 55, 103, 1.6],
      [side * 47, 105, 0.7],
    ]);
    stripe([
      [side * 53, 111, 1.6],
      [side * 45, 111, 0.7],
    ]);
  }
}

/** Ojos redondos y enormes, como los de todos. El párpado pesado es lo que le da cara de malo. */
function eye(c: PixelCanvas, side: -1 | 1, dy: number, eyes: Eyes, brow: number): void {
  const [cx, cy] = [CX + side * 25, 93 + dy];
  if (eyes === 'shut' || eyes === 'joy') {
    for (let dx = -13; dx <= 13; dx++) {
      const bend = Math.round((dx / 13) ** 2 * 8);
      const y = cy + (eyes === 'joy' ? bend - 4 : 4 - bend);
      c.rect(cx + dx, y - 1, 1, 3, 'ink');
    }
  } else {
    const wide = eyes === 'scared';
    const [rx, ry] = [15.4, 15.6];
    /** Dónde corta el párpado: cae hacia la nariz. */
    const lid = (x: number): number => {
      const inward = -(x - cx) * side;
      return wide ? -99 : cy - (eyes === 'lazy' ? 4 : 5) + Math.round(inward * brow * 0.7);
    };
    const inside = (dx: number, py: number, ax: number, ay: number): boolean =>
      (dx / ax) ** 2 + (py / ay) ** 2 <= 1;
    const pupil: P = wide ? [3, 3.6] : eyes === 'rage' ? [3, 6.5] : [5.6, 9.5];
    for (let y = cy - 16; y <= cy + 16; y++)
      for (let x = cx - 16; x <= cx + 16; x++) {
        const [dx, py] = [x - cx, y + 0.5 - cy];
        if (!inside(dx, py, rx, ry)) continue;
        const top = lid(x);
        let color: PaletteName = 'ink';
        if (y < top - 1) {
          // El párpado, del color del pelo en sombra.
          color = inside(dx, py, rx - 1.4, ry - 1.4) ? 'grey_2' : 'grey_1';
        } else if (y > top && inside(dx, py, rx - 1.7, ry - 1.7)) {
          const t = py / ry;
          color = t < -0.1 ? 'neon_orange' : t < 0.52 ? 'gold_3' : 'gold_4';
          if (eyes === 'rage') color = t < 0.05 ? 'velvet_3' : t < 0.5 ? 'neon_orange' : 'gold_3';
          if (wide) color = t < -0.55 ? 'rare_common' : 'white';
          if (wide && inside(dx, py, 7.4, 7.8)) color = 'neon_orange';
          const low = wide ? 0 : 2;
          if (inside(dx, py - low, ...pupil)) color = 'ink';
          if (inside(dx + (wide ? 7 : 4), py + (wide ? 6 : 0.5), 3.2, 2.8)) color = 'white';
          if (!wide && inside(dx - 4, py - 7, 1.7, 1.7)) color = 'white';
        }
        c.set(x, y, color);
      }
  }
  // La ceja: un mechoncito fino, no una ceja de persona.
  const h = eyes === 'joy' ? 15 : wide(eyes) ? 21 : 17;
  const at = (inward: number): number => cy - h + inward * 11 * brow;
  part(
    c,
    (p) =>
      paint(
        p,
        tube([
          [cx - side * 8, at(1), 1.3],
          [cx + side * 2, cy - h - 1, 1.7],
          [cx + side * 13, at(-1) - 2, 0.6],
        ]),
        { ramp: PALE },
      ),
    { fold: 'grey_2' },
  );
}
const wide = (eyes: Eyes): boolean => eyes === 'scared';

/** Una sonrisa llena de dientes, con los colmillos más largos. `bend`: 1 = comisuras para arriba, -1 = para abajo. */
function teeth(c: PixelCanvas, y: number, half: number, tall: number, bend: 1 | -1): void {
  part(c, (p) => {
    for (let dx = -half; dx <= half; dx++) {
      const u = (dx / half) ** 2;
      const top = Math.round(y - bend * u * 6);
      const h = Math.max(1, Math.round(tall * Math.sqrt(1 - u * 0.96)));
      for (let i = 0; i < h; i++) {
        const gap = Math.abs(dx) % 6 === 3 || i === Math.floor(h / 2);
        p.set(CX + dx, top + i, gap ? 'grey_2' : 'white');
      }
    }
  });
  for (const side of [-1, 1] as const) {
    const [fx, fy] = [CX + side * Math.round(half * 0.55), Math.round(y - bend * 2)];
    part(
      c,
      (p) => paint(p, triangle([fx - 3, fy], [fx + 3, fy], [fx, fy + tall]), { ramp: PALE }),
      {
        fold: 'grey_1',
      },
    );
  }
}

function mouth(c: PixelCanvas, dy: number, kind: Mouth): void {
  const y = 121 + dy;
  if (kind === 'frown' || kind === 'wobble') {
    // La boquita de gato, con las comisuras caídas (o temblando).
    for (let dx = -10; dx <= 10; dx++) {
      const d = Math.abs(dx);
      const bend =
        kind === 'wobble'
          ? Math.round(Math.sin(dx * 0.9) * 1.4)
          : d < 5
            ? 1
            : Math.round((d - 4) * 0.5);
      c.rect(CX + dx, y + 1 + bend, 1, 2, 'line_warm');
    }
    return;
  }
  if (kind === 'teeth') return teeth(c, y, 19, 10, -1);
  if (kind === 'grin') return teeth(c, y + 4, 20, 10, 1);
  // Hablando: los colmillitos arriba y la lengua abajo.
  const [half, tall] = kind === 'say' ? [9, 7] : [15, 15];
  part(c, (p) => {
    for (let i = 0; i < tall; i++) {
      const w = i < 2 ? half : Math.round(half * Math.sqrt(1 - ((i - 1) / tall) ** 2));
      p.hline(CX - w, y + i, w * 2, 'velvet_0');
      if (i > tall * 0.5) p.hline(CX - w + 2, y + i, Math.max(0, w * 2 - 4), 'pink');
    }
  });
  for (const side of [-1, 1] as const) {
    const fx = CX + side * Math.round(half * 0.6) - (side < 0 ? 1 : 0);
    c.rect(fx - 1, y, 3, 2, 'white');
    c.rect(fx, y + 2, 1, kind === 'say' ? 1 : 3, 'white');
  }
}

/** El hocico chico, con la nariz rosa, los bigotes enroscados de aristócrata y los finos de gato. */
function muzzle(c: PixelCanvas, dy: number, curl: 1 | -1): void {
  const y = 106 + dy;
  for (const side of [-1, 1] as const)
    part(c, (p) => paint(p, dome(CX + side * 9, y + 9, 11, 8), { ramp: PALE }), { fold: 'grey_2' });
  // Los de gato: finos y largos, por encima de la melena.
  for (const side of [-1, 1] as const)
    for (const [y0, x1, y1] of [
      [4, 104, -8],
      [8, 110, 4],
      [12, 104, 17],
    ] as const)
      line(c, [CX + side * 34, y + y0], [CX + side * x1, y + y1], 'white');
  // El mostacho: nace en el hocico, se afina y se enrosca.
  for (const side of [-1, 1] as const) {
    const at = (x: number, yy: number, r: number): Disc => [CX + side * x, y + yy, r];
    const path: readonly Disc[] =
      curl > 0
        ? [
            at(4, 10, 2.4),
            at(20, 15, 3),
            at(39, 13, 2.6),
            at(53, 3, 2.1),
            at(53, -7, 1.7),
            at(45, -8, 1.4),
            at(46, -2, 1.1),
          ]
        : [at(4, 10, 2.4), at(20, 15, 3), at(33, 24, 2.5), at(39, 35, 1.9), at(45, 45, 1)];
    part(c, (p) => paint(p, tube(path), { ramp: PALE, cuts: [0.2, -0.25] }), { fold: 'grey_1' });
  }
  // La nariz, como la del Crupier.
  c.hline(CX - 7, y - 1, 14, 'line_warm');
  c.hline(CX - 6, y, 12, 'pink');
  c.hline(CX - 5, y + 1, 10, 'pink');
  c.hline(CX - 4, y + 2, 8, 'pink');
  c.hline(CX - 3, y + 3, 6, 'plum_3');
  c.hline(CX - 1, y + 4, 2, 'plum_3');
  c.hline(CX - 5, y, 3, 'white');
  c.rect(CX - 1, y + 5, 2, 5, 'line_warm');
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

/** Lo que no cambia con la cara: capa, cuerpo y pelo. Es lo que más tarda, así que se dibuja una vez por humor. */
function drawBase(c: PixelCanvas, bodyId: BaronBody): void {
  const pose = POSES[bodyId];
  const dy = pose.headDy;
  cape(c);
  ears(c, dy, bodyId === 'angry' || bodyId === 'nervous');
  body(c);
  mane(c, dy, pose.ruffled === true);
  skull(c, dy);
}

export function drawBaron(
  c: PixelCanvas,
  bodyId: BaronBody,
  face: GuideFace,
  base?: PixelCanvas,
): void {
  const pose = POSES[bodyId];
  const dy = pose.headDy;
  if (base) base.forEach((x, y, color) => c.set(x, y, color));
  else drawBase(c, bodyId);
  const eyes: Eyes = face === 'blink' && pose.eyes !== 'joy' ? 'shut' : pose.eyes;
  const kind: Mouth = face === 'say' ? 'say' : face === 'shout' ? 'shout' : pose.rest;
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
    const bases = new Map<BaronBody, PixelCanvas>();
    for (const { body: id, face, x, y } of baronFrames()) {
      let base = bases.get(id);
      if (!base) {
        base = new PixelCanvas(W, H);
        drawBase(base, id);
        bases.set(id, base);
      }
      const p = new PixelCanvas(W, H);
      drawBaron(p, id, face, base);
      p.forEach((px, py, color) => {
        if (color !== null) c.set(x + px, y + py, color);
      });
    }
  },
});
