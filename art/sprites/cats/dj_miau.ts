/**
 * DJ Miau (Épico): gato violeta con lentes de visor, audífonos de neón y una consola con dos bandejas. Hace
 * scratch, cabecea, y el ecualizador y el visor bailan con el ritmo. "Pone la música del casino a las 3
 * a.m."
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  mirror,
  overlay,
  recolor,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { DECO, FUR, cheek, finish, litHead, litIcon, muzzle, pawFront, tube } from './deco.ts';

// ---- Cabeza (36×26) -------------------------------------------------------------------------------------------------------
const headBase = litHead({
  ch: 'E',
  ramps: FUR.violet,
  half: 18,
  h: 26,
  inset: 2,
  top: 6,
  bottom: 24,
  ear: [
    [5, 0.5],
    [3, 12],
    [14, 8],
  ],
  inner: [
    [6.2, 4],
    [5.8, 10.4],
    [11, 8.2],
  ],
  tufts: [
    [
      [4, 15],
      [1, 20],
      [6, 22],
    ],
  ],
});

/** Alto de cada barra (0..4) en el tiempo `beat`: parejo, pero nunca igual entre vecinas. */
const level = (i: number, beat: number): number =>
  Math.max(
    0,
    Math.min(4, Math.round(2 + 2.3 * Math.sin(i * 1.9 + beat * 1.57) * Math.cos(i * 0.7 - beat))),
  );

/** Visor de una pieza: el ecualizador se refleja adentro. */
function visor(beat: number): Rows {
  let v = art`
    ............................
    .nnnnnnnnnnnnnnnnnnnnnnnbbb.
    .nkkkkkkkkkkkkkkkkkkkkkkkkb.
    .nkkkkkkkkkkkkkkkkkkkkkkkkb.
    .nkkkkkkkkkkkkkkkkkkkkkkkkb.
    ..kkkkkkkkkkkkkkkkkkkkkkkk..
    ..kkkkkkkkkk....kkkkkkkkkk..
    ...kkkkkkkk......kkkkkkkk...
    ............................
  `;
  for (let i = 0; i < 9; i++) {
    const n = Math.min(3, level(i, beat));
    for (let j = 0; j <= n; j++)
      v = overlay(v, [j > 2 ? 'm' : j > 1 ? 'E' : 'N'], 4 + i * 2 + (i > 4 ? 3 : 0), 5 - j);
  }
  return v;
}

/** Audífonos: vincha por detrás de las orejas y dos copas con aro de neón que late. */
const band = finish(
  tube(
    46,
    24,
    [
      [4, 20, 1.6],
      [5.6, 11, 1.7],
      [12, 4.6, 1.8],
      [23, 2.8, 1.9],
      [34, 4.6, 1.8],
      [40.4, 11, 1.7],
      [42, 20, 1.6],
    ],
    'b',
  ).map((row, y, all) =>
    [...row].map((c, x) => (c !== '.' && all[y - 1]?.[x] === '.' ? 'n' : c)).join(''),
  ),
  { left: null, right: null },
);
const cup = (on: boolean): Rows =>
  finish(
    recolor(
      art`
        ..........
        ...nbbb...
        ..nbNNbB..
        .nbNNNNbB.
        .bNNwwNNB.
        .bNwkkNNB.
        .bNwkkNNB.
        .bNNkkNNB.
        .bNNNNNNB.
        .BbNNNNbB.
        ..BbNNbB..
        ...BBBB...
        ..........
      `,
      on ? { N: 'm', w: 'p' } : { w: 'i' },
    ),
    { left: null, right: null },
  );

function head(beat: number, on: boolean): Rows {
  let h = overlay(headBase, visor(beat), 4, 10);
  h = overlay(h, recolor(muzzle, { K: 'k' }), 14, 18);
  h = overlay(h, cheek, 7, 19);
  h = overlay(h, cheek, 26, 19);
  h = finish(h, { left: null, right: null });
  return compose(46, 28, [
    { rows: band, x: 0, y: 2 },
    { rows: h, x: 5, y: 1 },
    { rows: cup(on), x: 0, y: 11 },
    { rows: mirror(cup(on)), x: 36, y: 11 },
  ]);
}

// ---- Consola (48×17): dos bandejas, perillas y ecualizador ---------------------------------------------------------------------
const DECK = { rx: 9, ry: 3.6 } as const;
function disc(turn: number): Rows {
  return Array.from({ length: 9 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 20; x++) {
      const dx = (x + 0.5 - 10) / DECK.rx;
      const dy = (y + 0.5 - 4.5) / DECK.ry;
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx) + turn;
      // Dos reflejos opuestos que giran con el vinilo.
      const shine = Math.cos(a * 2) > 0.82;
      row +=
        d > 1
          ? '.'
          : d < 0.16
            ? 'w'
            : d < 0.4
              ? Math.cos(a) > 0
                ? 'm'
                : 'p'
              : shine
                ? 'n'
                : d > 0.88
                  ? 'b'
                  : 'k';
    }
    return row;
  });
}
function mixer(beat: number, left: number, right: number): Rows {
  let c: Rows = Array.from({ length: 17 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 48; x++) {
      const inset = y < 8 ? 4 - Math.floor(y / 2) : 1;
      if (y < 1 || y > 15 || x < inset || x >= 48 - inset) row += '.';
      else if (y < 8) row += x < 20 ? '3' : '2';
      else if (y === 8) row += x < 30 ? 'n' : 'b';
      else row += '1';
    }
    return row;
  });
  c = overlay(c, disc(left), 3, 0);
  c = overlay(c, disc(right), 25, 0);
  // Mezclador en el medio: perillas y el control que va y viene.
  c = overlay(c, ['ly', 'UU'], 23, 2);
  c = overlay(c, ['N'], 23, 5);
  c = overlay(c, ['m'], 24, 6);
  for (let i = 0; i < 15; i++) {
    const n = level(i, beat);
    for (let j = 0; j < 5; j++) {
      const on = j <= n;
      const color = j > 3 ? 'm' : j > 2 ? 'E' : 'N';
      c = overlay(c, [on ? color.repeat(2) : '22'], 2 + i * 3, 14 - j);
    }
  }
  return finish(c, { left: null, right: null });
}

const paw = pawFront('E', 'Z');
const arm = finish(
  art`
    ............
    .LEEE.......
    .LEEEEZ.....
    ..EEEEEZ....
    ...EEEEEZ...
    ............
  `,
  { left: null, right: null },
);

const note = art`
  .kkkkk
  .kNNNk
  .kNkNk
  kkNkNk
  kNNNNk
  kNNkkk
  kkkk..
`;
const noteSmall = art`
  ..kkk
  ..kmk
  ..kmk
  kkkmk
  kmmmk
  kkkkk
`;

interface Pose {
  beat: number;
  dy?: number;
  /** Cuánto giró la bandeja izquierda: el scratch la lleva y la trae. */
  scratch?: number;
  on?: boolean;
  notes?: readonly (readonly [big: boolean, x: number, y: number])[];
}

function frame({ beat, dy = 0, scratch = 0, on = false, notes = [] }: Pose): Rows {
  const push = Math.round(scratch * 2);
  const layers: Layer[] = [
    ...notes.map(([big, x, y]) => ({ rows: big ? note : noteSmall, x, y })),
    { rows: head(beat, on), x: 1, y: 4 + dy },
    { rows: arm, x: 9 + push, y: 28 },
    { rows: mirror(arm), x: 27, y: 28 },
    { rows: mixer(beat, scratch * 0.9, beat * 0.8), x: 0, y: 31 },
    { rows: paw, x: 9 + push, y: 30 },
    { rows: paw, x: 30, y: 30 },
  ];
  return compose(48, 48, layers);
}

export const djMiau = defineSprite({
  id: 'cat_dj_miau',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  animations: {
    // Cabecea en el golpe, hace scratch (atrás-adelante-atrás) y saltan las notas; todo late en cian y rosa.
    idle: {
      fps: 8,
      loop: true,
      frames: [
        hold(frame({ beat: 0, dy: 1, on: true, notes: [[true, 0, 5]] }), 150),
        hold(frame({ beat: 1, notes: [[true, 1, 3]] }), 150),
        hold(frame({ beat: 2, notes: [[true, 0, 1]] }), 150),
        hold(frame({ beat: 3, scratch: -1, notes: [[false, 42, 6]] }), 100),
        hold(frame({ beat: 4, dy: 1, on: true, scratch: 1, notes: [[false, 43, 4]] }), 100),
        hold(frame({ beat: 5, dy: 1, on: true, scratch: -1, notes: [[false, 42, 2]] }), 100),
        hold(frame({ beat: 6, scratch: 1, notes: [[false, 43, 0]] }), 100),
        hold(frame({ beat: 7 }), 150),
        hold(frame({ beat: 8, dy: 1, on: true, notes: [[false, 0, 6]] }), 150),
        hold(frame({ beat: 9, notes: [[false, 1, 4]] }), 150),
        hold(frame({ beat: 10, notes: [[false, 0, 2]] }), 150),
        hold(frame({ beat: 11, notes: [[false, 1, 0]] }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) --------------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'E',
    ramps: FUR.violet,
    inset: 3,
    top: 7,
    ear: [
      [4, 1.5],
      [3, 11],
      [9.6, 8],
    ],
    inner: [
      [5, 4.6],
      [4.8, 9.4],
      [7.6, 8],
    ],
  });
  h = overlay(
    h,
    art`
      nnnnnnnnnnnnnb
      nkkkkkkkkkkkkb
      nNkkEkkkmkkNkb
      .NkNEkkNEkNNk.
      ..kkkk..kkkk..
    `,
    5,
    11,
  );
  h = overlay(h, ['.pp.', 'k..k', '.kk.'], 10, 16);
  h = finish(h, { left: null, right: null });
  const cupIcon = finish(
    art`
      ......
      ..nb..
      .nNNb.
      .bNwN.
      .bNkN.
      .bNNN.
      .BNNB.
      ..BB..
      ......
    `,
    { left: null, right: null },
  );
  const bandIcon = finish(
    tube(
      24,
      14,
      [
        [2.6, 13, 0.9],
        [4, 7.6, 0.9],
        [8, 5, 1],
        [12, 4.4, 1],
        [16, 5, 1],
        [20, 7.6, 0.9],
        [21.4, 13, 0.9],
      ],
      'n',
    ),
    { left: null, right: null },
  );
  return compose(24, 24, [
    { rows: bandIcon, x: 0, y: 0 },
    { rows: h, x: 0, y: 0 },
    { rows: cupIcon, x: 0, y: 11 },
    { rows: mirror(cupIcon), x: 18, y: 11 },
  ]);
})();

export const djMiauIcon = defineSprite({
  id: 'cat_dj_miau_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
