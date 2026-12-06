/**
 * El Magnate (Épico): gato persa gris de cara chata y mirada de superioridad, con sombrero de copa,
 * monóculo, esmoquin con moñito rojo y un saco de dinero. Saluda levantando el sombrero.
 * "Compró el casino. Dos veces."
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
  recolorMask,
  shade,
  type Rows,
} from '../dsl.ts';
import { catBody, catHead, catPaw, catTail, eyeClosed, iconHead, withFace } from './parts.ts';

const FUR = { base: 's', shade: 'S', deep: 'S', light: 'q' };
const TUX = { base: 'b', shade: '1', deep: '1' };

/** Ojos de persa: párpado a media asta (mirada de "esto lo compro"), iris dorado. */
const eyeSmug = art`
  ssssss
  ssssss
  kkkkkk
  kwyyyk
  kykkYk
  kYYYYk
  .kkkk.
`;

/** Hocico claro (el persa tiene la cara redonda y chata). */
const muzzle = art`
  ....########....
  ..############..
  .##############.
  ..############..
  ....########....
`;
/** Monóculo sobre el ojo derecho (anillo dorado de 8×9). */
const monocle = art`
  .yyyyyy.
  y......Y
  y......Y
  y......Y
  y......Y
  y......Y
  y......Y
  y......Y
  .YYYYYY.
`;
const monocleGlint = art`
  .w.
  wlw
  .w.
`;

function head(eyes: Rows, glint: boolean): Rows {
  let h = catHead(FUR);
  h = recolorMask(h, muzzle, 10, 17, { s: 'q', S: 'q' });
  h = withFace(h, { eyes, blush: false });
  h = overlay(h, monocle, 22, 11);
  if (glint) h = overlay(h, monocleGlint, 27, 10);
  return h;
}

// ---- Sombrero de copa (se inclina al saludar) --------------------------------------------------
const HAT = { w: 26, crown: 12, crownH: 9, brim: 18 } as const;

function hat(tilt: number): Rows {
  const pad = (HAT.w - HAT.brim) / 2;
  const crownX = (HAT.w - HAT.crown) / 2;
  let h = blank(HAT.w, HAT.crownH + 4);
  for (let y = 0; y < HAT.crownH; y++) {
    // Las filas de arriba se corren con la inclinación.
    const dx = Math.round(((HAT.crownH - y) * tilt) / HAT.crownH);
    const band = y >= 6 && y <= 7;
    const row = band
      ? 't' + 'r'.repeat(HAT.crown - 2) + 'R'
      : 'S' + 'b'.repeat(HAT.crown - 2) + '1';
    h = overlay(h, [row], crownX + dx, y + 1);
  }
  h = overlay(h, ['S' + 'b'.repeat(HAT.brim - 2) + '1'], pad, HAT.crownH + 1);
  h = overlay(h, ['.' + '1'.repeat(HAT.brim - 2) + '.'], pad, HAT.crownH + 2);
  return outline(h);
}

// ---- Esmoquin: pechera blanca en V, botones y moñito -------------------------------------------
const shirt = art`
  ##########
  .########.
  .########.
  ..######..
  ..######..
  ...####...
  ...####...
  ....##....
`;
const bowTie = art`
  tr..rt
  trRRrt
  tr..rt
`;

function body(): Rows {
  let b = catBody(TUX);
  b = recolorMask(b, shirt, 8, 4, { b: 'w', 1: 'q' });
  b = overlay(b, art`S`, 12, 8);
  b = overlay(b, art`S`, 12, 10);
  return overlay(b, bowTie, 10, 4);
}

// ---- Saco de dinero con el signo $ -------------------------------------------------------------
const dollar = art`
  .hh
  h..
  .h.
  ..h
  hh.
`;

function moneyBag(shine: boolean): Rows {
  let bag = ellipse(15, 15, 7, 9, 5.5, 4.6, 'o');
  bag = overlay(
    bag,
    art`
      .o...o.
      ..ooo..
      ...U...
      ..oUo..
    `,
    4,
    1,
  );
  bag = shade(bag, { side: 'right', depth: 2, from: 'o', to: 'O' });
  bag = shade(bag, { side: 'bottom', depth: 1, from: 'o', to: 'O' });
  bag = overlay(bag, dollar, 6, 7);
  if (shine) bag = overlay(bag, art`w`, 4, 7);
  return outline(bag);
}

function frame(eyes: Rows, headDy = 0, hatLift = 0, tilt = 0, glint = false, tailDx = 0): Rows {
  const paw = catPaw('s', 'S');
  return compose(48, 48, [
    { rows: catTail(FUR, 'q'), x: 33 + tailDx, y: 31 },
    { rows: body(), x: 11, y: 30 },
    { rows: moneyBag(glint), x: 2, y: 33 },
    { rows: paw, x: 9, y: 38 },
    { rows: mirror(paw), x: 27, y: 41 },
    { rows: head(eyes, glint), x: 6, y: 8 + headDy },
    { rows: hat(tilt), x: 11, y: 2 + headDy - hatLift },
  ]);
}

export const magnate = defineSprite({
  id: 'cat_magnate',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    // Respira, levanta el sombrero para saludar y le brilla el monóculo.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyeSmug), 900),
        hold(frame(eyeSmug, 1), 500),
        hold(frame(eyeSmug, 0, 1, 1), 150),
        hold(frame(eyeSmug, 0, 2, 3), 450),
        hold(frame(eyeSmug, 0, 1, 1), 150),
        hold(frame(eyeSmug, 0, 0, 0, true, 1), 400),
        hold(frame(eyeClosed('s')), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): cabeza persa con sombrero de copa -------------------------------
const iconRows = (() => {
  const smug = art`
    ss
    wk
    kk
  `;
  let h = iconHead(FUR, smug);
  h = overlay(
    h,
    art`
      .yy.
      y..Y
      y..Y
      y..Y
      .YY.
    `,
    15,
    11,
  );
  const topHat = outline(art`
    ............
    ...Sbbbbb1..
    ...Sbbbbb1..
    ...Sbbbbb1..
    ...trrrrrR..
    .Sbbbbbbbbb1
    ............
  `);
  return compose(24, 24, [
    { rows: outline(h), x: 0, y: 2 },
    { rows: topHat, x: 6, y: 0 },
  ]);
})();

export const magnateIcon = defineSprite({
  id: 'cat_magnate_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
