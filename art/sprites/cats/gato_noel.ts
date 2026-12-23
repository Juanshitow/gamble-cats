/**
 * Gato Noel (Legendario): gato calicó (oreja naranja, oreja negra) con gorro rojo de pompón, barba blanca
 * enorme, traje rojo con cinturón dorado, bastón de caramelo y una guirnalda de luces que le cruza la barba
 * y se le enreda en la cola. Se ríe, le tiembla la barba y las luces corren en fila.
 * "Trae regalos a los gatos que se portaron bien. Este año, a ninguno." (Boceto del dueño.)
 */
import { compose, defineSprite, ellipse, hold, outline, overlay, type Rows } from '../dsl.ts';
import { volume, type Ramps } from '../volume.ts';
import {
  DECO,
  FUR,
  cheek,
  eyeGlossy,
  eyeHappy,
  eyeSleepy,
  finish,
  iconEye,
  line,
  pair,
  pawFront,
  poly,
  tube,
} from './deco.ts';

const SUIT: Ramps = { r: ['t', 'r', 'R', 'v'] };
const PLAIN = { left: null, right: null } as const;

/** Nube de rulos: cada bola tiene su propia sombra abajo a la derecha. */
type Puff = readonly [x: number, y: number, r: number];
function puffs(w: number, h: number, list: readonly Puff[]): Rows {
  return Array.from({ length: h }, (_, y) => {
    let row = '';
    for (let x = 0; x < w; x++) {
      let ch = '.';
      for (const [cx, cy, r] of list) {
        const dx = (x + 0.5 - cx) / r;
        const dy = (y + 0.5 - cy) / r;
        if (Math.hypot(dx, dy) > 1) continue;
        const low = dx * 0.5 + dy * 0.8;
        ch = low > 0.93 ? 's' : low > 0.6 ? 'q' : 'w';
      }
      row += ch;
    }
    return row;
  });
}

// ---- Cara calicó (48×48): las orejas asoman a los lados del gorro ------------------------------------------------
const faceBase = (() => {
  const ear = (pts: readonly (readonly [number, number])[], ch: string) => poly(48, 48, pts, ch);
  let f = overlay(
    ear(
      [
        [2, 5.5],
        [5, 19],
        [15, 13],
      ],
      'o',
    ),
    ear(
      [
        [46, 5.5],
        [43, 19],
        [33, 13],
      ],
      'b',
    ),
  );
  f = overlay(f, ellipse(48, 48, 24, 21, 18.5, 11, 'c'));
  f = overlay(
    f,
    ellipse(48, 48, 8, 17, 5, 5.5, 'o').map((r, y) => (y < 12 ? '.'.repeat(48) : r)),
  );
  f = volume(f, { cx: 23, cy: 21, rx: 20, ry: 15 }, { ...FUR.cream, ...FUR.orange, ...FUR.black });
  f = overlay(
    f,
    ear(
      [
        [4.2, 8.8],
        [6.2, 15.5],
        [11, 12.5],
      ],
      'p',
    ),
  );
  return overlay(
    f,
    ear(
      [
        [43.8, 8.8],
        [41.8, 15.5],
        [37, 12.5],
      ],
      'P',
    ),
  );
})();
const EYES = { open: eyeGlossy('o', 'O'), happy: eyeHappy, shut: eyeSleepy } as const;

// ---- Barba: tiembla cuando se ríe ---------------------------------------------------------------------------------
const BEARD: readonly Puff[] = [
  [8.6, 25, 4],
  [39.4, 25, 4],
  [11, 30, 5],
  [37, 30, 5],
  [17.5, 34, 5],
  [30.5, 34, 5],
  [24, 35.6, 5.2],
  [17, 28.6, 5],
  [31, 28.6, 5],
  [24, 30.4, 5.4],
];
const MOUSTACHE: readonly Puff[] = [
  [15.4, 25.4, 2.6],
  [32.6, 25.4, 2.6],
  [19.6, 25.6, 3.6],
  [28.4, 25.6, 3.6],
];
/** Rulos sueltos, marcados en gris violeta. */
const curl = ['n..', '.nn'] as const;
const CURLS = [
  [11, 31],
  [18, 35],
  [28, 35],
  [35, 31],
] as const;
/** Cara y barba van en una sola pieza: así no queda una línea negra entre las dos. */
function face(eyes: keyof typeof EYES, shake: number, open: boolean): Rows {
  const move = (list: readonly Puff[], k: number) =>
    list.map(([x, y, r], i): Puff => [x, y + (shake ? (i % 2 ? shake : -shake) * k : 0), r]);
  let f = pair(faceBase, cheek, 8, 21);
  // Línea cálida arriba de la barba y debajo del bigote (`from`: dónde está el pelo): también separa en dorado.
  const edged = (list: readonly Puff[], from: 1 | -1, over: Rows) => {
    const hair = puffs(48, 48, list);
    return outline(hair, 'Q').map((row, y) =>
      [...row]
        .map((c, x) => {
          const keep = (hair[y + from]?.[x] ?? '.') !== '.' && (over[y]?.[x] ?? '.') !== '.';
          return c === 'Q' && !keep ? '.' : c;
        })
        .join(''),
    );
  };
  f = overlay(f, edged(move(BEARD, 0.8), 1, f));
  for (const [x, y] of CURLS) f = overlay(f, curl, x, y + (shake && x % 2 ? shake : 0));
  if (open) f = overlay(f, ['kkkkkk', 'krrrrk', 'krpprk', '.kkkk.'], 21, 27);
  f = overlay(f, edged(move(MOUSTACHE, 0.5), -1, f));
  f = pair(f, EYES[eyes], 12, 14);
  f = overlay(f, ['PppP', '.PP.'], 22, 22);
  if (!open) f = overlay(f, ['k..k', '.kk.'], 22, 28);
  return finish(f, { y0: 12, y1: 34 });
}

// ---- Gorro con borde de piel y pompón ------------------------------------------------------------------------------
const hat = (() => {
  let crown = volume(
    poly(
      48,
      22,
      [
        [9, 14],
        [12, 6.5],
        [18, 1.8],
        [26, 1],
        [34, 2.6],
        [40, 6.5],
        [44, 13],
        [40.5, 13.5],
        [37, 10],
        [38, 14],
      ],
      'r',
    ),
    { cx: 24, cy: 13, rx: 18, ry: 13 },
    SUIT,
  );
  // Pliegue donde la punta se dobla.
  crown = overlay(
    crown,
    line(
      48,
      22,
      [
        [33, 4],
        [35.5, 8],
        [36.5, 12],
      ],
      0.6,
      'R',
    ),
  );
  const brim: Puff[] = Array.from({ length: 9 }, (_, i) => {
    const x = 8.5 + i * 3.9;
    return [x, 12.4 - Math.sin((i / 8) * Math.PI) * 1.8, 2.7];
  });
  return compose(48, 22, [
    { rows: finish(crown, { left: 'i', right: 'p', y0: 2, y1: 12 }), x: 0, y: 0 },
    { rows: finish(puffs(48, 22, brim), PLAIN), x: 0, y: 0 },
    { rows: finish(puffs(48, 22, [[43.2, 14.6, 3.7]]), PLAIN), x: 0, y: 0 },
  ]);
})();

// ---- Traje, cinturón, botas y bastón -------------------------------------------------------------------------------
const suit = (() => {
  let s = volume(ellipse(34, 20, 17, 11, 15, 10.5, 'r'), { cx: 15, cy: 9, rx: 16, ry: 13 }, SUIT);
  s = s.map((row, y) =>
    y > 17
      ? '.'.repeat(34)
      : y > 15
        ? row.replace(/[tr]/g, 'w').replace(/[Rv]/g, 'q')
        : y > 11 && y < 14
          ? row.replace(/[trRv]/g, 'b')
          : row,
  );
  s = overlay(s, ['lyyyY', 'ybbbY', 'ybbbU', 'yYYUU'], 14, 11);
  return finish(s, { y0: 3, y1: 15 });
})();
const boot = pawFront('n', 'b');
const cane = finish(
  tube(
    12,
    32,
    [
      [8, 31, 1.7],
      [8, 7, 1.7],
      [7.2, 4.4, 1.7],
      [5.2, 3.2, 1.7],
      [3.4, 4.6, 1.7],
      [3.2, 7.4, 1.7],
    ],
    'w',
  ).map((row, y) =>
    [...row]
      .map((c, x) => (c !== 'w' ? c : (x + y) % 6 < 3 ? (x > 7 ? 'r' : 't') : x > 7 ? 'q' : 'w'))
      .join(''),
  ),
  PLAIN,
);
const mitten = pawFront('c', 'd');
const tail = finish(
  volume(
    tube(
      48,
      48,
      [
        [34, 44, 2.6],
        [41, 42, 2.8],
        [44, 36, 2.8],
        [43.6, 30, 2.6],
        [45, 26, 1.8],
      ],
      'o',
    ),
    { cx: 40, cy: 34, rx: 9, ry: 12 },
    FUR.orange,
  ),
  { left: null },
);

// ---- Guirnalda: un foquito encendido de cada tres, que avanza en fila ----------------------------------------------
const WIRE = [
  [8, 32],
  [14, 36],
  [24, 38.5],
  [33, 36.5],
  [39, 34],
  [45, 33],
] as const;
const BULBS: readonly [x: number, y: number, on: string, off: string][] = [
  [8, 33, 't', 'r'],
  [13, 36, 'l', 'Y'],
  [18, 38, 'N', 'T'],
  [24, 39, 'H', 'g'],
  [30, 38, 'm', 'P'],
  [35, 36, 'l', 'Y'],
  [40, 34, 'N', 'T'],
  [44, 28, 't', 'r'],
];
const wire = line(48, 48, WIRE, 0.5, 'G');
function garland(step: number): Rows {
  return BULBS.reduce<Rows>((g, [x, y, on, off], i) => {
    const lit = (((i - step) % 3) + 3) % 3 === 0;
    return overlay(
      g,
      lit
        ? [`k${on}k`, `${on}w${on}`, `${on}${on}${on}`, '.k.']
        : ['.k.', `k${off}k`, `k${off}k`, '.k.'],
      x - 1,
      y - 1,
    );
  }, wire);
}

interface Pose {
  eyes?: keyof typeof EYES;
  dy?: number;
  shake?: number;
  open?: boolean;
}
function frame({ eyes = 'open', dy = 0, shake = 0, open = false }: Pose, step: number): Rows {
  return compose(48, 48, [
    { rows: tail, x: 0, y: 0 },
    { rows: suit, x: 7, y: 30 },
    { rows: boot, x: 13, y: 42 },
    { rows: boot, x: 26, y: 42 },
    { rows: face(eyes, shake, open), x: 0, y: dy },
    { rows: hat, x: 0, y: dy },
    { rows: garland(step), x: 0, y: Math.max(0, dy) },
    { rows: cane, x: 0, y: 16 },
    { rows: mitten, x: 3, y: 35 },
  ]);
}

export const gatoNoel = defineSprite({
  id: 'cat_gato_noel',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Te mira, se le escapa el "¡jo, jo, jo!" con la barba temblando, y las luces no paran de correr.
    idle: {
      fps: 6,
      loop: true,
      frames: [
        hold(frame({}, 0), 300),
        hold(frame({}, 1), 300),
        hold(frame({ dy: 1 }, 2), 300),
        hold(frame({ dy: 1 }, 0), 300),
        hold(frame({ eyes: 'happy', open: true, shake: 1, dy: -1 }, 1), 110),
        hold(frame({ eyes: 'happy', open: true, shake: -1 }, 2), 110),
        hold(frame({ eyes: 'happy', open: true, shake: 1, dy: -1 }, 0), 110),
        hold(frame({ eyes: 'happy', open: true, shake: -1 }, 1), 110),
        hold(frame({ eyes: 'happy', open: true, shake: 1, dy: -1 }, 2), 110),
        hold(frame({ eyes: 'happy' }, 0), 300),
        hold(frame({}, 1), 300),
        hold(frame({ eyes: 'shut' }, 2), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let f = overlay(
    poly(
      24,
      24,
      [
        [0.8, 3.5],
        [2, 11],
        [8, 8],
      ],
      'o',
    ),
    poly(
      24,
      24,
      [
        [23.2, 3.5],
        [22, 11],
        [16, 8],
      ],
      'b',
    ),
  );
  f = overlay(f, ellipse(24, 24, 12, 13, 10.6, 7.5, 'c'));
  f = volume(f, { cx: 11, cy: 13, rx: 11, ry: 10 }, { ...FUR.cream, ...FUR.orange, ...FUR.black });
  f = overlay(f, ['p', 'p'], 3, 6);
  f = finish(pair(f, iconEye('o', 'O'), 5, 10), { y0: 8, y1: 17 });
  f = overlay(
    f,
    finish(
      puffs(24, 24, [
        [4.2, 16.5, 2.6],
        [19.8, 16.5, 2.6],
        [7.5, 19, 3.2],
        [16.5, 19, 3.2],
        [12, 20, 3.4],
        [9.7, 16.6, 2.2],
        [14.3, 16.6, 2.2],
      ]),
      PLAIN,
    ),
  );
  f = overlay(overlay(f, ['pp'], 11, 14), ['KK'], 11, 17);
  const crown = volume(
    poly(
      24,
      12,
      [
        [4, 8],
        [6, 3.5],
        [10, 1],
        [15, 1],
        [20, 4],
        [22, 8],
      ],
      'r',
    ),
    { cx: 12, cy: 7, rx: 10, ry: 7 },
    SUIT,
  );
  const brim: Puff[] = [4.5, 7.5, 10.5, 13.5, 16.5, 19.5].map((x) => [x, 7.4, 1.8]);
  f = overlay(f, finish(crown, PLAIN));
  f = overlay(f, finish(puffs(24, 12, brim), PLAIN));
  return overlay(f, finish(puffs(24, 14, [[21.4, 8.8, 2.2]]), PLAIN));
})();

export const gatoNoelIcon = defineSprite({
  id: 'cat_gato_noel_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
