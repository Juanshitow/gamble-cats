/**
 * Michi Lunar (Mítico): un gato hecho de luz de luna, con cráteres en el pelaje, que duerme acurrucado en
 * su propia luna creciente. La luna lo hamaca, la colita cuelga y se mece, y pasa una estrella fugaz.
 * "Solo sale en noches de jackpot."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  overlay,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume, type Ramps } from '../volume.ts';
import {
  DECO,
  GLINT,
  cheek,
  eyeSleepy,
  finish,
  iconEyeShut,
  iconFace,
  litHead,
  litIcon,
  muzzle,
  pair,
  pawFront,
  tube,
} from './deco.ts';

/** Luz de luna: del blanco al amarillo pálido, con la sombra dorada. */
const GLOW: Ramps = { l: ['w', 'l', 'y', 'Y'] };
const crater = art`
  .yy.
  yYYl
  .ll.
`;

// ---- Cabeza dormida (34×23) --------------------------------------------------------------------------------------
const head = (() => {
  let h = litHead({
    ch: 'l',
    ramps: GLOW,
    half: 17,
    h: 24,
    inset: 1,
    top: 5,
    bottom: 22,
    nTop: 2.1,
    nBottom: 2.4,
    ear: [
      [3.4, 0.5],
      [2.4, 11],
      [12.5, 6.6],
    ],
    inner: [
      [4.6, 3.6],
      [4.6, 9.4],
      [9.4, 7.4],
    ],
    cuts: { light: 0.92, base: -0.02, shade: -0.3 },
  });
  h = overlay(overlay(h, crater, 19, 6), ['yy', 'Yl'], 27, 11);
  h = overlay(h, ['.y', 'yY'], 13, 8);
  h = pair(h, eyeSleepy, 5, 9);
  h = overlay(h, muzzle, 13, 16);
  h = pair(h, cheek, 4, 16);
  return finish(h, { right: 'L', y0: 8, y1: 21 });
})();

// ---- La luna: un círculo menos otro corrido hacia la abertura (`tilt` en radianes) ----------------------------------
const MOON = { cx: 23, cy: 25.5, r: 20.8, hole: 17.2, shift: 9.6 } as const;
const OPENING = -0.95;
const CRATERS: readonly (readonly [angle: number, dist: number, r: number])[] = [
  [2.9, 16.5, 2.2],
  [2.25, 13.5, 1.5],
  [1.95, 18, 2.6],
  [1.35, 16, 1.6],
  [0.95, 18.4, 1.7],
];
function moon(tilt: number): Rows {
  const a = OPENING + tilt;
  const hx = MOON.cx + Math.cos(a) * MOON.shift;
  const hy = MOON.cy + Math.sin(a) * MOON.shift;
  const spots = CRATERS.map(
    ([c, d, r]) => [MOON.cx + Math.cos(c + tilt) * d, MOON.cy + Math.sin(c + tilt) * d, r] as const,
  );
  let m: Rows = Array.from({ length: 48 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 48; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const inside =
        Math.hypot(px - MOON.cx, py - MOON.cy) <= MOON.r &&
        Math.hypot(px - hx, py - hy) > MOON.hole;
      row += inside ? 'y' : '.';
    }
    return row;
  });
  m = volume(m, { cx: 21, cy: 22, rx: 24, ry: 26 }, { y: ['l', 'y', 'Y', 'U'] }, () => 0, {
    light: 0.62,
    base: 0,
    shade: -0.42,
  });
  // Cráteres: hoyo oscuro con el borde de abajo iluminado.
  const deeper: Readonly<Record<string, string>> = { l: 'Y', y: 'Y', Y: 'U', U: 'A' };
  const lighter: Readonly<Record<string, string>> = { l: 'w', y: 'l', Y: 'y', U: 'Y' };
  m = m.map((row, y) =>
    [...row]
      .map((c, x) => {
        for (const [cx, cy, r] of spots) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d <= r) return deeper[c] ?? c;
          if (d <= r + 1 && x + y + 1 > cx + cy + r * 0.8) return lighter[c] ?? c;
        }
        return c;
      })
      .join(''),
  );
  return finish(m, { left: 'i', right: null, y0: 12, y1: 36 });
}

// ---- Cuerpo acurrucado, patitas y cola que cuelga --------------------------------------------------------------------
const body = finish(
  volume(ellipse(36, 22, 18, 11, 16.5, 9.6, 'l'), { cx: 17, cy: 6, rx: 18, ry: 14 }, GLOW),
  { left: null, right: 'L', y0: 3, y1: 17 },
);
const paw = pawFront('l', 'y');
function tail(sway: number): Rows {
  return finish(
    volume(
      tube(
        48,
        48,
        [
          [40, 26, 2.6],
          [43.4, 30, 2.7],
          [43 + sway * 0.4, 36, 2.6],
          [41.6 + sway, 41, 2.5],
          [43.6 + sway * 1.6, 44, 1.9],
        ],
        'l',
      ),
      { cx: 40, cy: 34, rx: 8, ry: 13 },
      GLOW,
    ),
    { left: null, right: 'L' },
  );
}

// ---- Cielo ------------------------------------------------------------------------------------------------------------
const STARS: readonly (readonly [x: number, y: number, phase: number])[] = [
  [0, 1, 0],
  [41, 2, 4],
  [8, 2, 8],
];
/** Estrella fugaz: cruza de arriba a la derecha hacia abajo a la izquierda, por detrás de todo. */
function shooting(step: number): Layer {
  return {
    rows: art`
      ..............
      .ww......iL.L.
      wwwllwwiii.L..
      wwwwlllii.....
      .ww...........
    `,
    x: 40 - step * 11,
    y: -1 + Math.floor(step / 2),
  };
}

const FRAMES = 12;
function frame(t: number): Rows {
  const swing = Math.sin((t / FRAMES) * Math.PI * 2);
  const dx = Math.round(swing * 1.4);
  const dy = Math.round(Math.abs(swing) * -1);
  const breath = t % 6 > 2 ? 1 : 0;
  const layers: Layer[] = STARS.flatMap(([x, y, phase]) => {
    const k = (t + phase) % 12;
    return k < 2 ? [{ rows: GLINT.big, x, y }] : k < 7 ? [{ rows: GLINT.small, x, y }] : [];
  });
  if (t >= 4 && t < 9) layers.push(shooting(t - 4));
  layers.push(
    { rows: body, x: 11 + dx, y: 16 + dy },
    { rows: moon(swing * 0.07), x: 0, y: 0 },
    { rows: tail(-swing * 2), x: dx, y: dy },
    { rows: head, x: 11 + dx, y: 6 + dy + breath },
    { rows: paw, x: 13 + dx, y: 28 + dy },
    { rows: paw, x: 23 + dx, y: 29 + dy },
  );
  return compose(48, 48, layers);
}

export const luna = defineSprite({
  id: 'cat_luna',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // La luna lo hamaca, respira dormido y le pasa por detrás una estrella fugaz.
    idle: {
      fps: 6,
      loop: true,
      frames: Array.from({ length: FRAMES }, (_, t) => hold(frame(t), 170)),
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'l',
    ramps: GLOW,
    inset: 3,
    top: 5,
    bottom: 18,
    ear: [
      [4, 0.8],
      [3.4, 9],
      [10, 6],
    ],
    inner: [
      [4.8, 3.6],
      [4.8, 8],
      [7.8, 6.6],
    ],
    cuts: { light: 0.92, base: 0, shade: -0.3 },
  });
  h = overlay(h, ['yy', 'Yl'], 13, 7);
  h = finish(iconFace(h, iconEyeShut, iconEyeShut, -3), { right: 'L', y0: 6, y1: 16 });
  let m: Rows = Array.from({ length: 24 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 24; x++) {
      const d = Math.hypot(x + 0.5 - 12, y + 0.5 - 12);
      row += d <= 10.8 && Math.hypot(x + 0.5 - 13.4, y + 0.5 - 6.6) > 11 ? 'y' : '.';
    }
    return row;
  });
  m = volume(m, { cx: 10, cy: 10, rx: 13, ry: 14 }, { y: ['l', 'y', 'Y', 'U'] }, () => 0, {
    light: 0.7,
    base: 0,
    shade: -0.5,
  });
  m = finish(overlay(m, ['YY', 'UY'], 8, 19), { right: null });
  return compose(24, 24, [
    { rows: h, x: 0, y: 0 },
    { rows: m, x: 0, y: 0 },
  ]);
})();

export const lunaIcon = defineSprite({
  id: 'cat_luna_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
