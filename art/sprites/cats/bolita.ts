/**
 * Bolita (Común): una esfera de pelo blanco con ojitos, orejitas que asoman y mechones.
 * "Rueda más de lo que camina."
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  mirror,
  outline,
  overlay,
  shade,
  type Rows,
} from '../dsl.ts';
import { blush, eyeClosed, eyeDark, iconEyeDark, mouth, nose } from './parts.ts';

const CX = 24;

/** La esfera: el borde ondula en 14 mechones. */
function fluff(size: number, cy: number, rx: number, ry: number): Rows {
  return Array.from({ length: size }, (_, y) => {
    let row = '';
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - size / 2) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const tuft = 0.1 * Math.max(0, Math.cos(Math.atan2(dy, dx) * 14)) ** 2;
      row += dx * dx + dy * dy <= (1 + tuft) ** 2 ? 'w' : '.';
    }
    return row;
  });
}

/** Mechones dentro del pelo (una "v" de sombra), lejos de la cara. */
const TUFTS: readonly [number, number][] = [
  [11, 15],
  [34, 14],
  [23, 11],
  [7, 30],
  [38, 31],
  [14, 40],
  [31, 41],
  [22, 43],
];
const tuft = art`
  q.q
  .q.
`;

const ear = art`
  ...w....
  ..ww....
  ..wpw...
  .wppww..
  .wppqww.
  wwwqqwww
  wwwwwwww
`;

function body(eyes: Rows, squash: boolean): Rows {
  const dy = squash ? 1 : 0;
  let b = fluff(48, 28 + dy, squash ? 21 : 20, squash ? 18 : 19);
  for (const [x, y] of TUFTS) b = overlay(b, tuft, x, y + dy);
  b = shade(b, { side: 'right', depth: 3, from: 'w', to: 'q' });
  b = shade(b, { side: 'right', depth: 1, from: 'q', to: 's' });
  b = shade(b, { side: 'bottom', depth: 2, from: 'w', to: 'q' });
  // Cara (simétrica respecto del centro, entre las columnas 23 y 24).
  b = overlay(b, eyes, 13, 23 + dy);
  b = overlay(b, eyes, 29, 23 + dy);
  b = overlay(b, nose, 22, 30 + dy);
  b = overlay(b, mouth, 21, 32 + dy);
  b = overlay(b, blush, 9, 31 + dy);
  b = overlay(b, blush, 36, 31 + dy);
  return b;
}

function frame(eyes: Rows, squash = false): Rows {
  const dy = squash ? 2 : 0;
  return outline(
    compose(48, 48, [
      { rows: ear, x: CX - 15, y: 3 + dy },
      { rows: mirror(ear), x: CX + 7, y: 3 + dy },
      { rows: body(eyes, squash), x: 0, y: 0 },
    ]),
  );
}

export const bolita = defineSprite({
  id: 'cat_bolita',
  group: 'gatos',
  size: [48, 48],
  animations: {
    // Respira aplastándose un poco (como una pelota) y parpadea.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyeDark), 800),
        hold(frame(eyeDark, true), 500),
        hold(frame(eyeDark), 900),
        hold(frame(eyeClosed('w')), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): la bolita entera ------------------------------------------------
const iconRows = (() => {
  let b = fluff(24, 14, 10, 9.5);
  b = overlay(b, art`q.q`, 5, 7);
  b = overlay(b, art`q.q`, 16, 18);
  b = shade(b, { side: 'right', depth: 2, from: 'w', to: 'q' });
  b = overlay(b, iconEyeDark, 7, 12);
  b = overlay(b, iconEyeDark, 15, 12);
  b = overlay(b, art`pp`, 11, 16);
  const iconEar = art`
    .w..
    .pw.
    wppw
  `;
  return outline(
    compose(24, 24, [
      { rows: iconEar, x: 4, y: 2 },
      { rows: mirror(iconEar), x: 16, y: 2 },
      { rows: b, x: 0, y: 0 },
    ]),
  );
})();

export const bolitaIcon = defineSprite({
  id: 'cat_bolita_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
