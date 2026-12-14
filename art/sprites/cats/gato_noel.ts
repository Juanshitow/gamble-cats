/**
 * Gato Noel (Legendario): gato calicó (oreja naranja, oreja negra) con gorro rojo de pompón, barba
 * blanca enorme, traje rojo con cinturón dorado, bastón de caramelo y una guirnalda de luces que le
 * cruza el pecho y se le enreda en la cola. Las luces titilan.
 * "Trae regalos a los gatos que se portaron bien. Este año, a ninguno." (Boceto del dueño.)
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  outline,
  overlay,
  polygon,
  recolor,
  shade,
  stroke,
  type Rows,
} from '../dsl.ts';
import {
  catBody,
  catHead,
  catPaw,
  catTail,
  eyeClosed,
  eyeDark,
  iconEyeDark,
  iconHead,
  mouth,
  nose,
  EYES,
} from './parts.ts';

const SIZE = 48;
const LEGEND = { N: 'rare_special', V: 'rare_uncommon' } as const;
const FUR = { base: 'c', shade: 'o', deep: 'O' };
const SUIT = { base: 'r', shade: 'R', deep: 'R', light: 't' };
const HEAD = { x: 6, y: 7 } as const;

// ---- Cabeza calicó (las orejas asoman a los lados del gorro) -----------------------------------
function head(eyes: Rows): Rows {
  let h = catHead(FUR);
  // Oreja izquierda naranja, derecha negra, y una mancha naranja junto al ojo izquierdo.
  h = recolor(h, { c: 'o', o: 'O' }, { x: 0, y: 0, w: 12, h: 8 });
  h = recolor(h, { c: 'b', o: 'b', O: 'k' }, { x: 24, y: 0, w: 12, h: 8 });
  h = recolor(h, { c: 'o' }, { x: 1, y: 8, w: 5, h: 5 });
  h = overlay(h, eyes, EYES.left.x, EYES.left.y);
  h = overlay(h, eyes, EYES.right.x, EYES.right.y);
  h = overlay(h, nose, 16, 18);
  return outline(h);
}

const mouthO = art`
  k.kk.k
  .kppk.
  ..kk..
`;
const curl = art`
  q.
  .q
`;
const CURLS: readonly [number, number][] = [
  [13, 31],
  [33, 31],
  [18, 34],
  [28, 34],
  [23, 36],
];

// ---- Barba: blanca y enrulada, tapa la boca y baja sobre el pecho ------------------------------
function beard(mouthOpen: boolean): Rows {
  const cx = 24;
  let b: Rows = Array.from({ length: SIZE }, (_, y) => {
    let row = '';
    for (let x = 0; x < SIZE; x++) {
      const dx = Math.abs(x + 0.5 - cx);
      const nx = (x + 0.5 - cx) / 15.5;
      const ny = (y + 0.5 - 27) / 12;
      // Debajo de los ojos (que son grandes) y subiendo por las mejillas de los costados.
      const top = dx < 11 ? 26 : dx < 13 ? 24 : 22;
      row += nx * nx + ny * ny <= 1 && y >= top ? 'w' : '.';
    }
    return row;
  });
  // Bordes de rulos: el borde de abajo sube y baja como una nube.
  b = b.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === '.' || y < 34) return ch;
        const below = b[y + 1]?.[x] ?? '.';
        return below === '.' && (x + Math.floor(x / 3)) % 3 === 0 ? '.' : ch;
      })
      .join(''),
  );
  b = shade(b, { side: 'right', depth: 2, from: 'w', to: 'q' });
  b = shade(b, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  // Boquita de gato justo bajo la nariz (una "o" cuando se ríe) y mechones de la barba.
  b = overlay(b, mouthOpen ? mouthO : mouth, 21, 27);
  for (const [x, y] of CURLS) b = overlay(b, curl, x, y);
  // Mejillas rosadas sobre el borde de la barba.
  b = overlay(b, art`ppp`, 10, 26);
  b = overlay(b, art`ppp`, 35, 26);
  return outline(b);
}

// ---- Gorro con borde de piel y pompón (la punta cae a la derecha) ------------------------------
const hat = (() => {
  let crown = polygon(
    SIZE,
    20,
    [
      [13, 12],
      [15, 5],
      [20, 1.5],
      [27, 1],
      [33, 3],
      [38.5, 7],
      [42, 12.5],
      [39, 12],
      [35.5, 9.5],
      [35, 12],
    ],
    'r',
  );
  crown = shade(crown, { side: 'top', depth: 1, from: 'r', to: 't' });
  crown = shade(crown, { side: 'bottom', depth: 2, from: 'r', to: 'R' });
  let brim = ellipse(SIZE, 20, 24, 13.5, 16.5, 2.9, 'w');
  brim = shade(brim, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  brim = shade(brim, { side: 'right', depth: 2, from: 'w', to: 'q' });
  let pom = ellipse(SIZE, 20, 42.5, 14.5, 3.2, 3.2, 'w');
  pom = shade(pom, { side: 'right', depth: 1, from: 'w', to: 'q' });
  pom = shade(pom, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  return compose(SIZE, 20, [
    { rows: outline(crown), x: 0, y: 0 },
    { rows: outline(brim), x: 0, y: 0 },
    { rows: outline(pom), x: 0, y: 0 },
  ]);
})();

// ---- Traje rojo con cinturón y borde blanco ----------------------------------------------------
const suit = (() => {
  let s = catBody(SUIT);
  // Cinturón negro con hebilla dorada.
  s = s.map((row, y) =>
    y === 11 || y === 12
      ? [...row].map((ch) => (ch === 'k' || ch === '.' ? ch : 'b')).join('')
      : row,
  );
  s = overlay(
    s,
    art`
      yyyy
      y..y
    `.map((r) => r.replaceAll('.', 'b')),
    11,
    11,
  );
  // Borde blanco abajo y al frente.
  s = s.map((row, y) =>
    y >= 14 && y <= 15 ? [...row].map((ch) => (ch === 'k' || ch === '.' ? ch : 'w')).join('') : row,
  );
  for (let y = 13; y < 14; y++) s = overlay(s, art`ww`, 12, y);
  return s;
})();

// ---- Bastón de caramelo (rayado en diagonal) ---------------------------------------------------
const cane = (() => {
  let c = stroke(
    SIZE,
    SIZE,
    [
      [7.5, 46],
      [7.5, 21],
      [6.5, 18.5],
      [4.5, 17.8],
      [2.6, 19.2],
      [2.4, 22],
    ],
    1.15,
    'w',
  );
  c = c.map((row, y) =>
    [...row].map((ch, x) => (ch === 'w' && (x + y) % 4 < 2 ? 't' : ch)).join(''),
  );
  return outline(c);
})();

/** Manito (crema) que agarra el bastón. */
const mitten = outline(
  art`
    .cc.
    cccc
    ccoo
    .oo.
  `,
);

// ---- Guirnalda de luces ------------------------------------------------------------------------
/** Foquitos a lo largo de la guirnalda: [x, y, color]. */
const BULBS: readonly [number, number, string][] = [
  [13, 37, 't'],
  [17, 38, 'y'],
  [22, 39, 'N'],
  [27, 39, 'V'],
  [31, 38, 'x'],
  [35, 36, 't'],
  [40, 33, 'y'],
  [43, 29, 'N'],
];

function garland(step: number): Rows {
  let g = stroke(
    SIZE,
    SIZE,
    [
      [12, 36.5],
      [17, 38],
      [24, 39],
      [31, 38],
      [36, 36],
      [40, 33],
      [43.5, 28],
    ],
    0.5,
    'g',
  );
  BULBS.forEach(([x, y, color], i) => {
    g = overlay(g, [color, color], x, y);
    // Titilan de a uno sí y uno no: el encendido tiene un brillo blanco.
    if ((i + step) % 2 === 0) g = overlay(g, art`w`, x, y);
  });
  return g;
}

// ---- Fotograma ---------------------------------------------------------------------------------
function frame(eyes: Rows, step: number, breathe = 0, mouthOpen = false): Rows {
  const boot = catPaw('b', 'k');
  return compose(SIZE, SIZE, [
    { rows: catTail({ base: 'o', shade: 'O', deep: 'O' }), x: 37, y: 25 },
    { rows: suit, x: 11, y: 30 },
    { rows: boot, x: 16, y: 43 },
    { rows: boot, x: 27, y: 43 },
    { rows: head(eyes), x: HEAD.x, y: HEAD.y + breathe },
    { rows: beard(mouthOpen), x: 0, y: breathe },
    { rows: hat, x: 0, y: breathe },
    { rows: garland(step), x: 0, y: 0 },
    { rows: cane, x: 0, y: 0 },
    { rows: mitten, x: 5, y: 32 },
  ]);
}

export const gatoNoel = defineSprite({
  id: 'cat_gato_noel',
  group: 'gatos',
  size: [SIZE, SIZE],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // Como en el boceto: ríe con los ojos cerrados, abre los ojos, se le escapa un "¡jo!" y las
    // luces titilan todo el tiempo.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyeDark, 0), 600),
        hold(frame(eyeDark, 1, 1), 500),
        hold(frame(eyeDark, 0, 0, true), 400),
        hold(frame(eyeDark, 1), 500),
        hold(frame(eyeClosed('c'), 0), 160),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza con gorro y barba ----------------------------------------
const iconRows = (() => {
  let h = iconHead(FUR, iconEyeDark);
  h = recolor(h, { c: 'o', o: 'O' }, { x: 0, y: 0, w: 7, h: 8 });
  h = recolor(h, { c: 'b', o: 'b' }, { x: 17, y: 0, w: 7, h: 8 });
  // Barba: debajo de los ojos, sin contorno propio (la rodea el contorno de la cabeza).
  const beardIcon = shade(
    polygon(
      24,
      24,
      [
        [3, 15],
        [21, 15],
        [19.5, 19.5],
        [15, 22.5],
        [12, 23.5],
        [9, 22.5],
        [4.5, 19.5],
      ],
      'w',
    ),
    { side: 'right', depth: 1, from: 'w', to: 'q' },
  );
  let face = compose(24, 24, [
    { rows: h, x: 0, y: 2 },
    { rows: beardIcon, x: 0, y: 1 },
  ]);
  face = overlay(face, art`pp`, 11, 16);
  face = overlay(
    face,
    art`
      k..k
      .kk.
    `,
    10,
    17,
  );
  face = overlay(face, art`pp`, 3, 16);
  face = overlay(face, art`pp`, 19, 16);
  const hatIcon = compose(24, 10, [
    {
      rows: outline(
        shade(
          polygon(
            24,
            10,
            [
              [6, 7],
              [9, 2],
              [14, 1],
              [19, 4],
              [22, 8],
              [18, 7],
            ],
            'r',
          ),
          { side: 'bottom', depth: 1, from: 'r', to: 'R' },
        ),
      ),
      x: 0,
      y: 0,
    },
    { rows: outline(ellipse(24, 10, 12, 7.5, 9, 1.8, 'w')), x: 0, y: 0 },
    { rows: outline(ellipse(24, 10, 21.5, 7.5, 2, 2, 'w')), x: 0, y: 0 },
  ]);
  return compose(24, 24, [
    { rows: outline(face), x: 0, y: 0 },
    { rows: hatIcon, x: 0, y: 0 },
  ]);
})();

export const gatoNoelIcon = defineSprite({
  id: 'cat_gato_noel_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
