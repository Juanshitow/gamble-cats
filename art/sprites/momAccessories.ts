/**
 * Accesorios de Mamá (docs/GDD.md §2.5): uno nuevo cada 5 niveles, y cada uno reemplaza al anterior.
 * Son sprites aparte que el juego pone encima de Mamá (así un sombrero de copa puede asomar por
 * arriba de su cuadro de 96×96). Dónde va cada uno y su tamaño están en
 * `MOM_ACCESSORY_LAYOUT` (art/backgrounds/casinoLayout.ts), que comparte con el juego.
 *
 * Llevan la misma luz que Mamá: volumen redondo y el filo de neón (celeste a la izquierda, rosa a la
 * derecha), para que se vean puestos y no pegados encima.
 */
import { MOM_ACCESSORY_LAYOUT, type MomAccessoryId } from '../backgrounds/casinoLayout.ts';
import { poly } from './cats/deco.ts';
import {
  art,
  compose,
  defineSprite,
  ellipse,
  overlay,
  recolor,
  type Rows,
  type SpriteDef,
} from './dsl.ts';
import { finishIcon, MATERIAL, OBJ } from './objectKit.ts';
import { volume, type Ramps } from './volume.ts';

const size = (id: MomAccessoryId) => MOM_ACCESSORY_LAYOUT[id];
const NEON = { left: 'i', right: 'p' } as const;

/**
 * Volumen de cilindro o cono: en cada fila, el tono va de la luz (izquierda) a la sombra (derecha) según
 * dónde cae el píxel entre los dos bordes. Lo que no está en `ramps` queda como está.
 */
function turned(rows: Rows, ramps: Ramps): Rows {
  return rows.map((row) => {
    const left = [...row].findIndex((c) => c !== '.');
    const right = row.length - 1 - [...row].reverse().findIndex((c) => c !== '.');
    return [...row]
      .map((ch, x) => {
        const ramp = ramps[ch];
        if (!ramp) return ch;
        const t = (x + 0.5 - left) / (right - left + 1);
        return ramp[t < 0.1 ? 1 : t < 0.3 ? 0 : t < 0.62 ? 1 : t < 0.86 ? 2 : 3] ?? ch;
      })
      .join('');
  });
}

// ---- Nv. 5: trebolito de la suerte, prendido junto a la oreja derecha ---------------------------
const cloverPin = overlay(
  finishIcon(art`
    .............
    ...Mhh.Mhh...
    ..Mhhh.hhhh..
    .Mhhhg.hhhhg.
    .hhhgg.hhhgg.
    .hhgg...hggG.
    .............
    .Mhhh...hhhg.
    .hhhhg.hhhgg.
    .hhhgg.hhggG.
    ..hhgG.hggG..
    ...gGG.ggG...
    .............
  `),
  art`
    .y.
    lwy
    .Y.
  `,
  5,
  5,
);

// ---- Nv. 10: gorrito de fiesta, ladeado, con pompón -------------------------------------------
const partyHat = (() => {
  const { w, h } = size('party_hat');
  const cone = poly(
    w,
    h,
    [
      [9.5, 3.5],
      [1.5, 19],
      [13.5, 19],
    ],
    'm',
  );
  // Rayas de oro que dan la vuelta al cono, y un ribete abajo.
  const striped = cone.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === '.') return ch;
        if (y >= 17) return 'y';
        return (x * 0.7 + y + Math.abs(x - 8) * 0.25) % 5 < 2 ? 'y' : ch;
      })
      .join(''),
  );
  const lit = turned(striped, { m: ['p', 'm', 'P', 'Z'], ...MATERIAL.gold });
  const trim = recolor(lit, { l: 'y', y: 'Y', Y: 'U' }, { x: 0, y: 18, w, h: 1 });
  const pompom = finishIcon(
    volume(
      ellipse(w, h, 9.8, 3.8, 2.7, 2.6, 'w'),
      { cx: 9.8, cy: 3.8, rx: 3, ry: 3 },
      { w: ['w', 'w', 'L', 'P'] },
    ),
  );
  return overlay(finishIcon(trim, NEON), pompom);
})();

/** Oro chiquito para prender en las cintas: una cabecita de gato (5×4). */
const catPin = art`
  l...Y
  lyyyY
  yAyAU
  .YYU.
`;

// ---- Nv. 15: fedora gris con cinta de terciopelo ----------------------------------------------
const FELT: Ramps = { s: ['q', 's', 'S', 'b'], ...MATERIAL.velvet };
const fedora = (() => {
  const { w, h } = size('fedora');
  let crown = poly(
    w,
    h,
    [
      [8, 1],
      [12, 1],
      [14, 2],
      [16, 1],
      [20, 1],
      [21.5, 9],
      [6.5, 9],
    ],
    's',
  );
  crown = recolor(crown, { s: 'r' }, { x: 0, y: 6, w, h: 3 });
  crown = turned(crown, FELT);
  // El pliegue de arriba.
  crown = overlay(crown, art`bSSb`, 12, 2);
  crown = overlay(crown, art`SS`, 13, 3);
  const brim = turned(
    ellipse(w, h, w / 2, 9.5, 13, 2.3, 's').map((row, y) =>
      y >= 10 ? row.replaceAll('s', 'z') : row,
    ),
    { ...FELT, z: ['s', 'S', 'b', 'B'] },
  );
  // Cada parte con su contorno: la línea de abajo de la copa la separa del ala.
  const hat = overlay(finishIcon(brim), finishIcon(crown, NEON));
  return overlay(hat, catPin, 16, 5);
})();

// ---- Nv. 20: sombrero de copa negro --------------------------------------------------------------
const SILK: Ramps = { b: ['n', 'b', 'b', 'B'], ...MATERIAL.velvet };
const topHat = (() => {
  const { w, h } = size('top_hat');
  let crown = poly(
    w,
    h,
    [
      [4, 1],
      [20, 1],
      [18.5, 17],
      [5.5, 17],
    ],
    'b',
  );
  crown = recolor(crown, { b: 'r' }, { x: 0, y: 12, w, h: 4 });
  crown = turned(crown, SILK);
  // La tapa, vista apenas desde arriba.
  crown = overlay(crown, art`nnnnnnnnnnbbbb`, 5, 1);
  const brim = turned(
    ellipse(w, h, w / 2, 17.6, 11, 2.3, 'b').map((row, y) =>
      y >= 18 ? row.replaceAll('b', 'z') : row,
    ),
    { ...SILK, z: ['b', 'b', 'B', '1'] },
  );
  const buckle = art`
    lyyyY
    lA.AY
    lA.AY
    yYYYU
  `;
  const hat = overlay(finishIcon(brim), finishIcon(crown, NEON));
  return overlay(hat, buckle, 10, 12);
})();

// ---- Nv. 25: tiara dorada con gemas --------------------------------------------------------------
const tiara = finishIcon(art`
  ....................
  .........ly.........
  ........lpmY........
  ...l....pwmP....Y...
  ..lNY...ymPY...yNU..
  ..yTY..lyYYYY..yTU..
  .llyAyylyyyyYyYAYYU.
  .yYYYYYYYYYYYYYUUUU.
  ....................
`);

// ---- Nv. 30: corona de oro ----------------------------------------------------------------------
const crown = (() => {
  const { w, h } = size('crown');
  // El forro de terciopelo asoma por detrás, entre las puntas.
  const lining = volume(
    ellipse(w, h, 13, 12, 9.6, 6.6, 'r'),
    { cx: 13, cy: 12, rx: 12, ry: 9 },
    MATERIAL.velvet,
  );
  const points = poly(
    w,
    h,
    [
      [2, 16],
      [2, 6],
      [5.5, 11],
      [7.5, 4.5],
      [10, 10],
      [13, 2.5],
      [16, 10],
      [18.5, 4.5],
      [20.5, 11],
      [24, 6],
      [24, 16],
    ],
    'y',
  );
  let gold = turned(points, MATERIAL.gold);
  // Banda: un filo de luz arriba, sombra abajo y gemas engarzadas.
  gold = recolor(gold, { y: 'l', Y: 'y', U: 'Y' }, { x: 0, y: 11, w, h: 1 });
  gold = recolor(gold, { l: 'Y', y: 'Y', Y: 'U' }, { x: 0, y: 15, w, h: 1 });
  gold = overlay(
    gold,
    art`
      ..AtA..AiA..AtA..AiA..
      ..trR..iNT..trR..iNT..
      ..ARA..ATA..ARA..ATA..
    `,
    2,
    12,
  );
  const ball = (cx: number, cy: number) =>
    volume(
      ellipse(w, h, cx, cy, 1.6, 1.6, 'y'),
      { cx, cy, rx: 2, ry: 2 },
      { y: ['w', 'l', 'y', 'Y'] },
    );
  const tips = [
    [2.5, 5.5],
    [7.5, 4],
    [13, 2.5],
    [18.5, 4],
    [23.5, 5.5],
  ] as const;
  const front = tips.reduce((acc, [x, y]) => overlay(acc, ball(x, y)), gold);
  return compose(w, h, [
    { rows: finishIcon(lining), x: 0, y: 0 },
    { rows: finishIcon(front, NEON), x: 0, y: 0 },
  ]);
})();

const ROWS: Record<MomAccessoryId, Rows> = {
  clover_pin: cloverPin,
  party_hat: partyHat,
  fedora,
  top_hat: topHat,
  tiara,
  crown,
};

export const MOM_ACCESSORY_SPRITES: readonly SpriteDef[] = (
  Object.keys(ROWS) as MomAccessoryId[]
).map((id) =>
  defineSprite({
    id: `mom_acc_${id}`,
    group: 'mamá',
    size: [size(id).w, size(id).h],
    legend: OBJ,
    animations: { default: { fps: 1, loop: false, frames: [ROWS[id]] } },
  }),
);
