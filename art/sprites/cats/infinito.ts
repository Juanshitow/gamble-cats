/**
 * El Gato Infinito (Cósmico): su silueta es una ventana a una galaxia: nebulosas moradas, rosas y
 * cian que se arremolinan adentro, estrellas que titilan, ojos de estrella y la cola en forma de ∞.
 * "Contiene todos los gatos. Incluso a ti."
 */
import { art, compose, defineSprite, hold, mirror, outline, overlay, type Rows } from '../dsl.ts';
import { catBody, catHead, catPaw, EYES, iconHead } from './parts.ts';

const LEGEND = { E: 'rare_epic', M: 'rare_mythic', N: 'rare_special' } as const;
const SHAPE = { base: '#', shade: '#', deep: '#' };
const HEAD = { x: 6, y: 4 } as const;

// ---- Silueta: el cuerpo, las patas y la cabeza, todo de un solo "color" -----------------------
/** Puntos de la lemniscata (∞) centrada en (cx, cy), de semiancho `a`. */
function infinityPoints(cx: number, cy: number, a: number, n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const s = (i / n) * Math.PI * 2;
    const d = 1 + Math.sin(s) ** 2;
    return [cx + (a * Math.cos(s)) / d, cy + (a * Math.sin(s) * Math.cos(s)) / d] as [
      number,
      number,
    ];
  });
}
const INFINITY = infinityPoints(39, 37, 8.5, 96);

const silhouette = (() => {
  const s = compose(48, 48, [
    { rows: catBody(SHAPE), x: 11, y: 30 },
    { rows: catPaw('#', '#'), x: 16, y: 41 },
    { rows: mirror(catPaw('#', '#')), x: 27, y: 41 },
    { rows: outline(catHead(SHAPE)), x: HEAD.x, y: HEAD.y },
  ]);
  // Todo lo que no es transparente es silueta (incluidos los contornos de las piezas).
  return s.map((row) => row.replace(/[^.]/g, '#'));
})();

// ---- La galaxia de adentro: nebulosas que giran despacio y estrellas -------------------------
function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function galaxyAt(x: number, y: number, phase: number): string {
  const v =
    Math.sin(x * 0.28 + y * 0.18 + phase) +
    Math.sin(x * 0.12 - y * 0.33 + 1.3 - phase) +
    0.6 * Math.sin((x + y) * 0.45 + phase * 2);
  if (v > 1.5) return 'M';
  if (v > 0.8) return 'E';
  if (v > 0.1) return '3';
  if (v > -0.8) return '2';
  return '1';
}

/** Rellena la silueta: borde brillante, nebulosa y estrellas (algunas titilan con `t`). */
function galaxy(t: number): Rows {
  const phase = (t / 8) * Math.PI * 2;
  const isIn = (x: number, y: number) => silhouette[y]?.[x] === '#';
  const rows = silhouette.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch !== '#') return '.';
        const edge = !isIn(x - 1, y) || !isIn(x + 1, y) || !isIn(x, y - 1) || !isIn(x, y + 1);
        if (edge) return 'E';
        const h = hash(x, y);
        if (h % 29 === 0) return (h >>> 8) % 2 === t % 2 ? 'w' : 'l';
        if (h % 41 === 0) return 'N';
        return galaxyAt(x, y, phase);
      })
      .join(''),
  );
  return outline(rows);
}

// ---- La cara: ojos de estrella, naricita y orejas rosas ----------------------------------------
const starEye = art`
  ...w...
  ...l...
  ..lll..
  wlllllw
  ..lll..
  ...l...
  ...w...
`;
const starEyeSmall = art`
  .......
  .......
  ...l...
  ..lwl..
  ...l...
  .......
  .......
`;
const innerEar = art`
  MM..
  MMMM
  .MM.
`;

function face(rows: Rows, big: boolean): Rows {
  const eye = big ? starEye : starEyeSmall;
  let f = rows;
  f = overlay(f, innerEar, HEAD.x + 4, HEAD.y + 3);
  f = overlay(f, mirror(innerEar), HEAD.x + 28, HEAD.y + 3);
  // Fondo oscuro detrás de los ojos para que la estrella se lea sobre la nebulosa.
  for (const ex of [EYES.left.x, EYES.right.x]) {
    f = overlay(
      f,
      ['.1111.', '111111', '111111', '111111', '111111', '111111', '.1111.'],
      HEAD.x + ex,
      HEAD.y + EYES.left.y,
    );
    f = overlay(f, eye, HEAD.x + ex - 1, HEAD.y + EYES.left.y);
  }
  f = overlay(f, ['pppp', '.pp.'], HEAD.x + 16, HEAD.y + 18);
  f = overlay(f, ['l.ll.l', '.l..l.'], HEAD.x + 15, HEAD.y + 20);
  return f;
}

/** La cola: un ∞ de luz cian, por delante del cuerpo. */
const tail = (() => {
  let c = compose(48, 48, []);
  for (const [x, y] of INFINITY) c = overlay(c, ['N'], Math.round(x), Math.round(y));
  return outline(c);
})();

/** Destello que recorre el ∞. */
const sparkle = art`
  .w.
  wlw
  .w.
`;

function frame(t: number): Rows {
  let f = overlay(face(galaxy(t), t % 4 !== 3), tail);
  const [sx, sy] = INFINITY[(t * 12) % INFINITY.length] ?? [39, 37];
  f = overlay(f, sparkle, Math.round(sx) - 1, Math.round(sy) - 1);
  return f;
}

export const infinito = defineSprite({
  id: 'cat_infinito',
  group: 'gatos',
  size: [48, 48],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // La nebulosa gira adentro, las estrellas titilan y un destello recorre la cola.
    idle: {
      fps: 6,
      loop: true,
      frames: Array.from({ length: 8 }, (_, t) => hold(frame(t), 160)),
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza-galaxia con ojos de estrella ----------------------------
const iconRows = (() => {
  const shape = iconHead(SHAPE, ['##', '##', '##']).map((r) => r.replace(/[^.]/g, '#'));
  const isIn = (x: number, y: number) => shape[y]?.[x] === '#';
  let h: Rows = shape.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch !== '#') return '.';
        const edge = !isIn(x - 1, y) || !isIn(x + 1, y) || !isIn(x, y - 1) || !isIn(x, y + 1);
        if (edge) return 'E';
        if (hash(x + 3, y) % 19 === 0) return 'w';
        return galaxyAt(x * 1.6, y * 1.6, 0);
      })
      .join(''),
  );
  const iconStar = art`
    .l.
    lwl
    .l.
  `;
  h = overlay(h, iconStar, 5, 11);
  h = overlay(h, iconStar, 15, 11);
  h = overlay(h, ['pp'], 11, 16);
  return compose(24, 24, [{ rows: outline(h), x: 0, y: 2 }]);
})();

export const infinitoIcon = defineSprite({
  id: 'cat_infinito_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
