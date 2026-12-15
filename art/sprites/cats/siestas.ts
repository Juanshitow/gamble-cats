/**
 * Siestas (Común): gato atigrado gris echado como un pan, con la cabeza sobre las patitas,
 * siempre dormido. Le salen "z" que suben. "Ha dormido 20 horas hoy. Récord personal."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  mirror,
  outline,
  overlay,
  shade,
  stroke,
  type Rows,
} from '../dsl.ts';
import { catHead, catPaw, eyeClosed, iconHead, withFace } from './parts.ts';

const FUR = { base: 's', shade: 'S', deep: 'S', light: 'q' };

// ---- Cuerpo echado (detrás de la cabeza) y cola enroscada adelante ----------------------------
function loaf(breath: boolean): Rows {
  const ry = breath ? 10 : 9;
  let b = ellipse(48, 48, 29, 38, 18.5, ry, 's');
  // Rayas del lomo.
  for (const x of [31, 36, 41]) {
    for (let d = 0; d < 4; d++) b = overlay(b, art`S`, x - (d >> 1), 38 - ry + 1 + d);
  }
  b = shade(b, { side: 'top', depth: 1, from: 's', to: 'q' });
  b = shade(b, { side: 'bottom', depth: 2, from: 's', to: 'S' });
  b = shade(b, { side: 'right', depth: 1, from: 's', to: 'S' });
  return outline(b);
}

const tail = (() => {
  let t = stroke(
    48,
    48,
    [
      [44.5, 39],
      [44, 44.5],
      [37, 45.5],
      [29, 45.5],
    ],
    1.6,
    's',
  );
  // Anillos de la cola.
  for (const x of [32, 37, 42]) t = overlay(t, art`S`, x, 44);
  t = overlay(t, art`S`, 43, 40);
  return outline(t);
})();

// ---- Cabeza: dormida, con rayas en la frente y en los cachetes ---------------------------------
function head(): Rows {
  let h = catHead(FUR);
  for (const [x, y] of [
    [12, 5],
    [12, 6],
    [17, 5],
    [17, 6],
    [17, 7],
    [18, 5],
    [18, 6],
    [18, 7],
    [23, 5],
    [23, 6],
    [2, 14],
    [3, 14],
    [2, 16],
    [3, 16],
  ] as const) {
    h = overlay(h, art`S`, x, y);
  }
  return withFace(h, { eyes: eyeClosed('s') });
}

// ---- Las "z" que suben (crema con contorno) -----------------------------------------------------
/** Una "z" de n×n, con margen de 1 para su contorno. */
function zLetter(n: number): Rows {
  const rows = Array.from({ length: n }, (_, y) => {
    if (y === 0 || y === n - 1) return 'C'.repeat(n);
    const x = n - 1 - y;
    return '.'.repeat(x) + 'C' + '.'.repeat(n - 1 - x);
  });
  const pad = '.'.repeat(n + 2);
  return outline([pad, ...rows.map((r) => `.${r}.`), pad]);
}

const ZS = {
  small: [zLetter(4), 36, 15],
  mid: [zLetter(5), 38, 7],
  big: [zLetter(6), 40, 0],
} as const;
type ZName = keyof typeof ZS;

function frame(zs: readonly ZName[], breath = false): Rows {
  const paw = catPaw('q', 's');
  return compose(48, 48, [
    { rows: loaf(breath), x: 0, y: 0 },
    { rows: tail, x: 0, y: 0 },
    { rows: head(), x: 1, y: breath ? 12 : 13 },
    // Las patitas asoman bajo el mentón (la cabeza descansa encima).
    { rows: paw, x: 9, y: 37 },
    { rows: mirror(paw), x: 22, y: 37 },
    ...zs.map((z) => {
      const [rows, x, y] = ZS[z];
      return { rows, x, y };
    }),
  ]);
}

export const siestas = defineSprite({
  id: 'cat_siestas',
  group: 'gatos',
  size: [48, 48],
  animations: {
    // Respira hondo (el lomo sube) mientras las "z" van saliendo de a una.
    idle: {
      fps: 2,
      loop: true,
      frames: [
        hold(frame(['small']), 600),
        hold(frame(['small', 'mid'], true), 600),
        hold(frame(['small', 'mid', 'big'], true), 600),
        hold(frame(['mid', 'big']), 600),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza dormida con una "z" --------------------------------------
const iconRows = (() => {
  const closed = art`
    ..
    kk
    ..
  `;
  let h = iconHead(FUR, closed);
  h = overlay(h, art`S.S.S`, 9, 7);
  h = overlay(h, art`S.S.S`, 9, 8);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 2 },
    { rows: zLetter(4), x: 17, y: 0 },
  ]);
})();

export const siestasIcon = defineSprite({
  id: 'cat_siestas_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
