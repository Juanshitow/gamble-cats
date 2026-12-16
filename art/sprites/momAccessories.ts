/**
 * Accesorios de Mamá (docs/GDD.md §2.5): uno nuevo cada 5 niveles, y cada uno reemplaza al anterior.
 * Son sprites aparte que el juego pone encima de Mamá (así un sombrero de copa puede asomar por
 * arriba de su cuadro de 96×96). Dónde va cada uno y su tamaño están en
 * `MOM_ACCESSORY_LAYOUT` (art/backgrounds/casinoLayout.ts), que comparte con el juego.
 */
import { MOM_ACCESSORY_LAYOUT, type MomAccessoryId } from '../backgrounds/casinoLayout.ts';
import {
  art,
  blank,
  compose,
  defineSprite,
  ellipse,
  outline,
  overlay,
  place,
  polygon,
  recolor,
  shade,
  type Rows,
  type SpriteDef,
} from './dsl.ts';

const size = (id: MomAccessoryId) => MOM_ACCESSORY_LAYOUT[id];

// ---- Nv. 5: trebolito de la suerte, prendido junto a la oreja derecha ---------------------------
const cloverPin = (() => {
  const { w, h } = size('clover_pin');
  const leaf = (cx: number, cy: number) => {
    let l = ellipse(w, h, cx, cy, 2.5, 2.5, 'h');
    l = shade(l, { side: 'right', depth: 1, from: 'h', to: 'g' });
    l = shade(l, { side: 'bottom', depth: 1, from: 'h', to: 'g' });
    l = shade(l, { side: 'top', depth: 1, from: 'h', to: 'n' });
    return outline(l);
  };
  return compose(w, h, [
    { rows: leaf(4.4, 8.6), x: 0, y: 0 },
    { rows: leaf(8.6, 8.6), x: 0, y: 0 },
    { rows: leaf(4.4, 4.4), x: 0, y: 0 },
    { rows: leaf(8.6, 4.4), x: 0, y: 0 },
    { rows: art`y`, x: 6, y: 6 },
  ]);
})();

// ---- Nv. 10: gorrito de fiesta, ladeado, con pompón -------------------------------------------
const partyHat = (() => {
  const { w, h } = size('party_hat');
  let c = polygon(
    w,
    h,
    [
      [9.5, 3.5],
      [1.5, 19],
      [13.5, 19],
    ],
    'm',
  );
  // Rayas diagonales doradas.
  c = c.map((row, y) =>
    [...row].map((ch, x) => (ch === 'm' && (x + y) % 5 < 2 ? 'y' : ch)).join(''),
  );
  c = shade(c, { side: 'left', depth: 1, from: 'm', to: 'p' });
  c = shade(c, { side: 'right', depth: 2, from: 'm', to: 't' });
  c = shade(c, { side: 'right', depth: 2, from: 'y', to: 'Y' });
  // Borde dorado abajo.
  c = recolor(c, { m: 'l', p: 'l', t: 'y', y: 'l', Y: 'y' }, { x: 0, y: 17, w, h: 1 });
  c = recolor(c, { m: 'Y', p: 'Y', t: 'U', y: 'Y', Y: 'U' }, { x: 0, y: 18, w, h: 1 });
  let pompom = ellipse(w, h, 9.8, 3.8, 2.6, 2.4, 'w');
  pompom = shade(pompom, { side: 'right', depth: 1, from: 'w', to: 'q' });
  pompom = shade(pompom, { side: 'bottom', depth: 1, from: 'w', to: 'q' });
  return compose(w, h, [
    { rows: outline(c), x: 0, y: 0 },
    { rows: outline(pompom), x: 0, y: 0 },
  ]);
})();

// ---- Nv. 15: fedora gris con cinta de terciopelo ----------------------------------------------
const fedora = (() => {
  const { w, h } = size('fedora');
  let crown = polygon(
    w,
    h,
    [
      [7.5, 2],
      [20.5, 2],
      [21.5, 9],
      [6.5, 9],
    ],
    'S',
  );
  crown = recolor(crown, { S: 'r' }, { x: 0, y: 6, w, h: 2 });
  crown = recolor(crown, { S: 'R' }, { x: 0, y: 8, w, h: 1 });
  crown = shade(crown, { side: 'left', depth: 2, from: 'S', to: 's' });
  crown = shade(crown, { side: 'right', depth: 2, from: 'S', to: '2' });
  crown = shade(crown, { side: 'right', depth: 2, from: 'r', to: 'R' });
  crown = shade(crown, { side: 'left', depth: 1, from: 'r', to: 't' });
  // Pliegue de arriba.
  crown = overlay(crown, art`2222222`, 11, 2);
  let brim = ellipse(w, h, w / 2, 9.5, 13, 2.2, 'S');
  brim = shade(brim, { side: 'bottom', depth: 1, from: 'S', to: '2' });
  brim = shade(brim, { side: 'top', depth: 1, from: 'S', to: 's' });
  return outline(overlay(brim, crown));
})();

// ---- Nv. 20: sombrero de copa negro --------------------------------------------------------------
const topHat = (() => {
  const { w, h } = size('top_hat');
  let crown = polygon(
    w,
    h,
    [
      [4.5, 1],
      [19.5, 1],
      [18.5, 17],
      [5.5, 17],
    ],
    'b',
  );
  crown = recolor(crown, { b: 'r' }, { x: 0, y: 12, w, h: 3 });
  crown = shade(crown, { side: 'left', depth: 2, from: 'b', to: '3' });
  crown = shade(crown, { side: 'right', depth: 2, from: 'b', to: '1' });
  crown = shade(crown, { side: 'left', depth: 1, from: 'r', to: 't' });
  crown = shade(crown, { side: 'right', depth: 2, from: 'r', to: 'R' });
  crown = shade(crown, { side: 'top', depth: 1, from: 'b', to: '3' });
  let brim = ellipse(w, h, w / 2, 17.5, 11, 2.2, 'b');
  brim = shade(brim, { side: 'bottom', depth: 1, from: 'b', to: '1' });
  brim = shade(brim, { side: 'top', depth: 1, from: 'b', to: '3' });
  return outline(overlay(brim, crown));
})();

// ---- Nv. 25: tiara dorada con gemas --------------------------------------------------------------
const tiara = outline(art`
  ....................
  .........ll.........
  ........lmmY........
  ...l....lmwY....l...
  ..lnY...ymmY...lnY..
  ..ynY..yymmYY..ynY..
  .lyyyyyyyyyyyyyyyyY.
  .YYYYYYYYYYYYYYYYYU.
  ....................
`);

// ---- Nv. 30: corona de oro ----------------------------------------------------------------------
const crown = (() => {
  const { w: outerW, h: outerH } = size('crown');
  // Se dibuja en un lienzo 2 px más angosto y 1 más bajo, y se centra: deja lugar al contorno.
  const w = outerW - 2;
  const h = outerH - 1;
  let c = polygon(
    w,
    h,
    [
      [1, 15],
      [1, 5],
      [4.5, 10],
      [6.5, 3.5],
      [9, 9],
      [12, 1.5],
      [15, 9],
      [17.5, 3.5],
      [19.5, 10],
      [23, 5],
      [23, 15],
    ],
    'y',
  );
  c = shade(c, { side: 'right', depth: 2, from: 'y', to: 'Y' });
  c = shade(c, { side: 'left', depth: 1, from: 'y', to: 'l' });
  // Banda con gemas.
  c = recolor(c, { y: 'l', Y: 'y', l: 'l' }, { x: 0, y: 11, w, h: 1 });
  c = recolor(c, { y: 'Y', l: 'Y' }, { x: 0, y: 14, w, h: 1 });
  c = overlay(
    c,
    art`
      ...r.....n....r....n...
      ..rtR...nwn..rtR..nwn..
      ...R.....n....R....n...
    `,
    0,
    11,
  );
  // Bolitas en las puntas.
  const tips = [
    [1, 4],
    [6.5, 2.5],
    [12, 0.5],
    [17.5, 2.5],
    [23, 4],
  ];
  let balls = blank(w, h);
  for (const [x, y] of tips)
    balls = overlay(balls, ellipse(w, h, x ?? 0, (y ?? 0) + 1.6, 1.4, 1.4, 'l'));
  return outline(place(overlay(c, balls), outerW, outerH, 1, 1));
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
    legend: { m: 'rare_mythic', n: id === 'clover_pin' ? 'pastel_mint' : 'rare_special' },
    animations: { default: { fps: 1, loop: false, frames: [ROWS[id]] } },
  }),
);
