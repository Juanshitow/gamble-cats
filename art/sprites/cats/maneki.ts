/**
 * Maneki (Especial): gato de la fortuna blanco con manchas naranja y negra, ojitos felices cerrados,
 * collar rojo con cascabel dorado y una pata levantada que saluda tan rápido que hace viento.
 * "Saluda tan rápido que genera viento."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  outline,
  overlay,
  recolorMask,
  shade,
  stroke,
  type Rows,
} from '../dsl.ts';
import { catBody, catHead, catPaw, catTail, eyeClosed, iconHead, withFace } from './parts.ts';

const FUR = { base: 'w', shade: 'q', deep: 's' };

/** Mancha naranja sobre la oreja y el ojo izquierdos; mancha negra sobre la oreja derecha. */
const patchOrange = ellipse(36, 26, 6, 7, 9, 9.5, '#');
const patchBlack = ellipse(36, 26, 31, 3, 7, 6, '#');

function head(): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, patchOrange, 0, 0, { w: 'o', q: 'O' });
  h = recolorMask(h, patchBlack, 0, 0, { w: 'b', q: 'b', s: 'k' });
  // Ojitos felices (siempre cerrados, como el gato de la fortuna).
  return withFace(h, { eyes: eyeClosed('.') });
}

/** Collar rojo con el cascabel dorado al centro. */
const collar = outline(art`
  ......................
  .tttttttttttttttttttt.
  .rrrrrrrryyyyrrrrrrRR.
  .........yllY.........
  .........yYYY.........
  ..........UU..........
  ......................
`);

// ---- La pata que saluda: arriba, o doblada hacia adelante con líneas de viento ----------------
function arm(bent: boolean): Rows {
  const [px, py] = bent ? [42, 26] : [41, 22];
  let a = stroke(
    48,
    48,
    [
      [33, 34],
      [px - 0.5, py + 3],
    ],
    2.4,
    'w',
  );
  a = overlay(a, ellipse(48, 48, px, py, 3.4, 3.2, 'w'));
  a = shade(a, { side: 'right', depth: 1, from: 'w', to: 'q' });
  // Almohadillas rosas.
  a = overlay(a, art`p.p`, Math.round(px) - 2, Math.round(py) - 2);
  a = overlay(a, art`pp`, Math.round(px) - 1, Math.round(py));
  return outline(a);
}

const wind = art`
  ...s.
  ..s..
  .....
  .ss..
  s....
  .....
  ..s..
  ...s.
`;

function frame(bent: boolean, headDy = 0, windOn = false): Rows {
  let f = compose(48, 48, [
    { rows: catTail(FUR, 'o'), x: 30, y: 32 },
    { rows: catBody(FUR), x: 8, y: 30 },
    { rows: catPaw('w', 'q'), x: 13, y: 41 },
    { rows: head(), x: 3, y: 5 + headDy },
    { rows: collar, x: 10, y: 28 + headDy },
    { rows: arm(bent), x: 0, y: 0 },
  ]);
  if (windOn) f = overlay(f, wind, 43, 17);
  return f;
}

export const maneki = defineSprite({
  id: 'cat_maneki',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    // Saluda rapidísimo un rato, descansa y vuelve.
    idle: {
      fps: 8,
      loop: true,
      frames: [
        hold(frame(false), 100),
        hold(frame(true, 0, true), 100),
        hold(frame(false), 100),
        hold(frame(true, 0, true), 100),
        hold(frame(false), 100),
        hold(frame(true, 0, true), 100),
        hold(frame(false), 700),
        hold(frame(false, 1), 600),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza con manchas y la patita arriba ----------------------------
const iconRows = (() => {
  const happy = art`
    ..
    kk
    ..
  `;
  let h = iconHead(FUR, happy);
  h = recolorMask(
    h,
    art`
      ######
      #####.
      ####..
      ##....
    `,
    0,
    3,
    { w: 'o' },
  );
  h = recolorMask(
    h,
    art`
      ######
      .#####
      ..####
      ....##
    `,
    18,
    3,
    { w: 'b', q: 'b' },
  );
  const paw = outline(art`
    .......
    ..www..
    .wpwpw.
    .wwwwq.
    .wwppq.
    ..wwq..
    ..wwq..
    .......
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 2 },
    { rows: paw, x: 17, y: 12 },
  ]);
})();

export const manekiIcon = defineSprite({
  id: 'cat_maneki_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
