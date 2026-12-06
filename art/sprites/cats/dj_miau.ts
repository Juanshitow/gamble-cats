/**
 * DJ Miau (Épico): gato morado con audífonos de luces de neón y gafas oscuras, mueve la cabeza al
 * ritmo mientras raya un disco en su tornamesa. Las luces cambian de cian a rosa y salen notas.
 * "Pone la música del casino a las 3 a.m."
 */
import {
  art,
  blank,
  compose,
  defineSprite,
  ellipse,
  hold,
  mirror,
  outline,
  overlay,
  recolor,
  shade,
  type Rows,
} from '../dsl.ts';
import { catBody, catHead, catPaw, catTail, iconHead, withFace } from './parts.ts';

/** Morado de la rareza Épica, cian de Especial y rosa de Mítico para el neón. */
const LEGEND = { E: 'rare_epic', N: 'rare_special', M: 'rare_mythic' } as const;
const FUR = { base: 'E', shade: '3', deep: '2' };

type Neon = 'N' | 'M';

/** Gafas oscuras (24×6): dos lentes negros con reflejo de neón y el puente. */
function shades(neon: Neon): Rows {
  let g = blank(24, 6);
  for (const x of [0, 15]) {
    g = overlay(
      g,
      recolor(
        art`
          kkkkkkkkk
          k1111111k
          k1#11111k
          k11#1111k
          .k11111k.
          ..kkkkk..
        `,
        { '#': neon },
      ),
      x,
      0,
    );
  }
  return overlay(g, ['kkkkkk'], 9, 0);
}

/** Vincha de los audífonos: medio aro que pasa por arriba de la cabeza. */
const band = (() => {
  const w = 40;
  const h = 18;
  const [cx, cy, rx, ry] = [19.5, 16, 17.5, 14];
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      const dIn = ((x - cx) / (rx - 2)) ** 2 + ((y - cy) / (ry - 2)) ** 2;
      row += d <= 1 && dIn > 1 ? (y < 4 ? 'S' : 'b') : '.';
    }
    rows.push(row);
  }
  return outline(rows);
})();

/** Auricular (9×12 con contorno) con el aro de neón. */
function cup(neon: Neon): Rows {
  let c = ellipse(9, 12, 4, 5.5, 3.4, 4.6, 'b');
  c = overlay(c, ellipse(9, 12, 4, 5.5, 2.4, 3.6, neon));
  c = overlay(c, ellipse(9, 12, 4, 5.5, 1.3, 2.4, '1'));
  c = overlay(c, art`S`, 2, 2);
  return outline(c);
}

function head(neon: Neon): Rows {
  let h = catHead(FUR);
  h = withFace(h, { eyes: blank(6, 7) });
  h = overlay(h, shades(neon), 6, 11);
  return overlay(h, art`kkkk`, 16, 21);
}

// ---- Tornamesa con el disco girando ------------------------------------------------------------
const DECK = { w: 36, h: 11 } as const;
/** Brillo del disco: va dando la vuelta (4 posiciones). */
const SPIN: readonly [number, number][] = [
  [7, 2],
  [12, 1],
  [17, 2],
  [12, 5],
];

function deck(spin: number, neon: Neon): Rows {
  let d = blank(DECK.w, DECK.h);
  for (let y = 1; y < DECK.h - 1; y++) d = overlay(d, ['s'.repeat(DECK.w - 2)], 1, y);
  d = shade(d, { side: 'bottom', depth: 4, from: 's', to: 'S' });
  // Franja de neón y perillas al frente.
  d = overlay(d, [neon.repeat(DECK.w - 6)], 3, 8);
  for (const x of [26, 29, 32]) d = overlay(d, art`y`, x, 2);
  d = overlay(d, ['1111'], 26, 4);
  d = overlay(d, art`w`, 27 + (spin % 2), 4);
  // El disco: negro, con surcos y la etiqueta al centro.
  d = overlay(d, ellipse(DECK.w, DECK.h, 12, 3.5, 9.5, 3, 'k'));
  d = overlay(d, ellipse(DECK.w, DECK.h, 12, 3.5, 6, 1.8, '2'));
  d = overlay(d, ellipse(DECK.w, DECK.h, 12, 3.5, 4, 1.1, 'k'));
  d = overlay(d, ['MM'], 11, 3);
  const [sx, sy] = SPIN[spin % SPIN.length] ?? [7, 2];
  d = overlay(d, art`3`, sx, sy);
  return outline(d);
}

const note = outline(art`
  ......
  ...##.
  ...#..
  ...#..
  .###..
  .##...
  ......
`);

function frame(t: number): Rows {
  const neon: Neon = t % 4 < 2 ? 'N' : 'M';
  const bob = t % 2;
  const scratch = t % 2 === 0 ? -1 : 1;
  const paw = catPaw('E', '3');
  let f = compose(48, 48, [
    { rows: catTail(FUR), x: 33, y: 28 - bob },
    { rows: catBody(FUR), x: 11, y: 29 },
    { rows: head(neon), x: 6, y: 6 + bob },
    { rows: band, x: 4, y: 3 + bob },
    { rows: cup(neon), x: 2, y: 15 + bob },
    { rows: mirror(cup(neon)), x: 37, y: 15 + bob },
    { rows: deck(t, neon), x: 6, y: 37 },
    { rows: paw, x: 12 + scratch, y: 35 },
    { rows: mirror(paw), x: 30, y: 36 - bob },
  ]);
  // Notas que suben (una de cada color, desfasadas).
  const rise = t % 4;
  f = overlay(f, recolor(note, { '#': 'N' }), 0, 10 - rise * 3);
  f = overlay(f, recolor(note, { '#': 'M' }), 42, 12 - ((rise + 2) % 4) * 3);
  return f;
}

export const djMiau = defineSprite({
  id: 'cat_dj_miau',
  group: 'gatos',
  size: [48, 48],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // Cabeceo al ritmo, rayado del disco, neón que cambia de color y notas que suben.
    idle: {
      fps: 8,
      loop: true,
      frames: Array.from({ length: 8 }, (_, t) => hold(frame(t), 125)),
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza con gafas y audífonos -----------------------------------
const iconRows = (() => {
  let h = iconHead(FUR, blank(2, 3));
  h = overlay(
    h,
    art`
      kkkkkkkkkkkkkk
      k1N11kkkk1N11k
      .k11k....k11k.
    `,
    5,
    11,
  );
  const iconCup = outline(art`
    .....
    .bb..
    bNNb.
    bN1b.
    bNNb.
    .bb..
    .....
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 2 },
    { rows: iconCup, x: 0, y: 10 },
    { rows: mirror(iconCup), x: 19, y: 10 },
  ]);
})();

export const djMiauIcon = defineSprite({
  id: 'cat_dj_miau_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
