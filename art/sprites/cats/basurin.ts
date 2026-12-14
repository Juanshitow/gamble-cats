/**
 * Basurín (Común): una bola de pelo enmarañado gris con mechones sueltos y vetas marrones, orejitas
 * que asoman, ojazos negros y su nube personal: olor verde y dos moscas que le dan vueltas.
 * "Vive en el basurero del casino. Ahí encontró tres boletos premiados." (Boceto del dueño.)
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
import { eyeClosed, eyeDark, iconEyeDark, mouth, nose } from './parts.ts';

const SIZE = 48;
const CX = 24;

interface Mop {
  cy: number;
  rx: number;
  ry: number;
}

const BODY: Mop = { cy: 31, rx: 15, ry: 12.5 };

/**
 * Mechones del borde: [ángulo en grados (0 = derecha, -90 = arriba), largo relativo al radio,
 * ancho en radianes]. Puestos a mano para que la silueta se lea "despeinada" pero limpia.
 */
const TUFTS: readonly [number, number, number][] = [
  [-112, 0.32, 0.16],
  [-92, 0.42, 0.14],
  [-72, 0.3, 0.15],
  [-148, 0.26, 0.2],
  [-172, 0.42, 0.18],
  [160, 0.36, 0.17],
  [136, 0.24, 0.17],
  [-32, 0.26, 0.2],
  [-6, 0.44, 0.18],
  [18, 0.34, 0.17],
  [44, 0.22, 0.17],
  [72, 0.12, 0.2],
  [106, 0.12, 0.2],
];

/** Los mechones se curvan: el ángulo gira con la distancia al centro (y un poco con `sway`). */
const SWIRL = 0.55;

function angleDiff(a: number, b: number): number {
  const d = (a - b) % (Math.PI * 2);
  return Math.abs(d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d);
}

function tuftAt(theta: number): number {
  let t = 0;
  for (const [deg, len, w] of TUFTS) {
    const k = 1 - angleDiff(theta, (deg * Math.PI) / 180) / w;
    if (k > 0) t = Math.max(t, len * k);
  }
  return t;
}

/** La bola despeinada (`S`), con los mechones del borde. */
function mopShape(m: Mop, size: number, sway: number): Rows {
  return Array.from({ length: size }, (_, y) => {
    let row = '';
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - size / 2) / m.rx;
      const ny = (y + 0.5 - m.cy) / m.ry;
      const d = Math.hypot(nx, ny);
      const theta = Math.atan2(ny, nx) - Math.max(0, d - 1) * (SWIRL + sway);
      row += d <= 1 + tuftAt(theta) ? 'S' : '.';
    }
    return row;
  });
}

/** Vetas: un trazo por mechón, desde adentro hasta la punta, siguiendo la misma curva. */
function tuftStreaks(m: Mop, size: number, sway: number): Rows[] {
  const out: Rows[] = [];
  TUFTS.forEach(([deg, len], i) => {
    if (len < 0.2) return;
    const pts: [number, number][] = [];
    for (let k = 0; k <= 6; k++) {
      const d = 0.62 + ((1 + len * 0.7 - 0.62) * k) / 6;
      const theta = (deg * Math.PI) / 180 + Math.max(0, d - 1) * (SWIRL + sway);
      const x = size / 2 + Math.cos(theta) * d * m.rx - 0.5;
      const y = m.cy + Math.sin(theta) * d * m.ry - 0.5;
      if (inFace(x, y, m.cy)) continue;
      pts.push([x, y]);
    }
    if (pts.length >= 2) out.push(stroke(size, size, pts, 0.5, i % 3 === 1 ? 'b' : 'U'));
  });
  return out;
}

/** Zona de la cara (sin vetas): elipse alrededor de ojos, nariz y boca. */
function inFace(x: number, y: number, cy: number): boolean {
  const nx = (x - CX) / 12.5;
  const ny = (y - (cy - 1)) / 7.5;
  return nx * nx + ny * ny <= 1;
}

/** Pelo apelmazado del pecho y los costados: arcos cortos que siguen la curva del cuerpo. */
const MATS: readonly [number, number, number, string][] = [
  // [ángulo inicial, ángulo final (grados), radio relativo, color]
  [100, 150, 0.78, 'U'],
  [60, 95, 0.84, 'U'],
  [30, 60, 0.7, 'b'],
  [-160, -130, 0.8, 'U'],
  [-50, -20, 0.8, 'U'],
  [-125, -100, 0.75, 's'],
  [70, 85, 0.6, 'b'],
];

function mats(m: Mop, size: number): Rows[] {
  return MATS.map(([a0, a1, r, ch]) => {
    const pts: [number, number][] = [];
    for (let k = 0; k <= 5; k++) {
      const a = ((a0 + ((a1 - a0) * k) / 5) * Math.PI) / 180;
      pts.push([size / 2 + Math.cos(a) * m.rx * r - 0.5, m.cy + Math.sin(a) * m.ry * r - 0.5]);
    }
    return stroke(size, size, pts, 0.5, ch);
  });
}

function mop(eyes: Rows, squash: boolean, sway: number): Rows {
  const dy = squash ? 1 : 0;
  const m: Mop = {
    cy: BODY.cy + dy,
    rx: BODY.rx + (squash ? 0.5 : 0),
    ry: BODY.ry - (squash ? 0.5 : 0),
  };
  let b = mopShape(m, SIZE, sway);
  b = shade(b, { side: 'right', depth: 3, from: 'S', to: 'b' });
  b = shade(b, { side: 'bottom', depth: 2, from: 'S', to: 'b' });
  b = shade(b, { side: 'top', depth: 1, from: 'S', to: 's' });
  for (const line of [...tuftStreaks(m, SIZE, sway), ...mats(m, SIZE)]) b = onlyOver(b, line);
  // Cara (simétrica entre las columnas 23 y 24).
  b = overlay(b, eyes, 14, 25 + dy);
  b = overlay(b, eyes, 28, 25 + dy);
  b = overlay(b, nose, 22, 32 + dy);
  b = overlay(b, mouth, 21, 34 + dy);
  return b;
}

/** Pinta `patch` solo donde ya hay pelo (las vetas no se salen del borde). */
function onlyOver(base: Rows, patch: Rows): Rows {
  return base.map((row, y) =>
    [...row]
      .map((ch, x) => {
        const p = patch[y]?.[x] ?? '.';
        return ch !== '.' && p !== '.' ? p : ch;
      })
      .join(''),
  );
}

const ear = art`
  ..S.....
  ..SS....
  .SpSS...
  .SppSS..
  SSppSSS.
  SSSSSSSS
`;

const foot = outline(ellipse(8, 5, 4, 2, 3, 2, 'S'));

// ---- El olor y las moscas ----------------------------------------------------------------------
const swirl = art`
  .VVVV.
  V....V
  V.VV.h
  V.V..h
  h..hh.
  .h....
`;
const wavy = [
  art`
    .V
    V.
    V.
    .h
    .h
    h.
  `,
  art`
    V.
    .V
    .V
    h.
    h.
    .h
  `,
];
const drop = art`
  .VV
  VVV
  VV.
  V..
  .V.
`;
const fly = [
  art`
    s.s
    .k.
  `,
  art`
    .s.
    sks
  `,
];

/** Dónde zumban las moscas (izquierda arriba y derecha), un lugar por fotograma. */
const FLY_PATH: readonly [number, number][] = [
  [5, 13],
  [4, 11],
  [7, 10],
  [6, 12],
];
const FLY2_PATH: readonly [number, number][] = [
  [39, 9],
  [41, 7],
  [40, 10],
  [42, 8],
];

function stink(step: number): Rows {
  const rise = step % 2;
  let s = compose(SIZE, 14, [
    { rows: swirl, x: 9, y: 2 + rise },
    { rows: wavy[step % 2] ?? wavy[0] ?? [], x: 20, y: 1 + rise },
    { rows: wavy[(step + 1) % 2] ?? wavy[0] ?? [], x: 27, y: 2 - rise },
    { rows: drop, x: 35, y: 1 + rise },
  ]);
  s = overlay(s, art`V`, 21, 7 + rise);
  s = overlay(s, art`V`, 28, 0 + rise);
  return s;
}

function frame(eyes: Rows, step: number, squash = false): Rows {
  const dy = squash ? 1 : 0;
  const [fx, fy] = FLY_PATH[step] ?? [5, 13];
  const [gx, gy] = FLY2_PATH[step] ?? [39, 9];
  const cat = outline(
    compose(SIZE, SIZE, [
      { rows: ear, x: CX - 15, y: 13 + dy },
      { rows: mirror(ear), x: CX + 7, y: 13 + dy },
      { rows: foot, x: CX - 11, y: 42 },
      { rows: foot, x: CX + 3, y: 42 },
      { rows: mop(eyes, squash, (step % 2) * 0.12), x: 0, y: 0 },
    ]),
  );
  return compose(SIZE, SIZE, [
    { rows: stink(step), x: 0, y: 0 },
    { rows: cat, x: 0, y: 0 },
    { rows: fly[step % 2] ?? [], x: fx, y: fy },
    { rows: fly[(step + 1) % 2] ?? [], x: gx, y: gy },
  ]);
}

const LEGEND = { V: 'rare_uncommon' } as const;

export const basurin = defineSprite({
  id: 'cat_basurin',
  group: 'gatos',
  size: [SIZE, SIZE],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // Respira aplastándose, el olor sube ondulando, las moscas zumban y parpadea feliz.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyeDark, 0), 600),
        hold(frame(eyeDark, 1, true), 500),
        hold(frame(eyeDark, 2), 600),
        hold(frame(eyeClosed('S'), 3), 160),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): la bola con su olor ---------------------------------------------
const iconRows = (() => {
  const m: Mop = { cy: 15, rx: 8.5, ry: 7 };
  let b = mopShape(m, 24, 0);
  b = shade(b, { side: 'right', depth: 2, from: 'S', to: 'b' });
  b = shade(b, { side: 'bottom', depth: 1, from: 'S', to: 'b' });
  for (const line of mats(m, 24).slice(0, 2)) b = onlyOver(b, line);
  b = overlay(b, iconEyeDark, 7, 13);
  b = overlay(b, iconEyeDark, 15, 13);
  b = overlay(b, art`pp`, 11, 16);
  b = overlay(
    b,
    art`
      k..k
      .kk.
    `,
    10,
    17,
  );
  const iconEar = art`
    .S..
    .pS.
    SppS
  `;
  return compose(24, 24, [
    { rows: art`.h.\nh..\n.h.\n..h`, x: 2, y: 0 },
    { rows: art`.V\nV.\nV.`, x: 20, y: 1 },
    { rows: iconEar, x: 4, y: 5 },
    { rows: mirror(iconEar), x: 16, y: 5 },
    { rows: outline(b), x: 0, y: 0 },
  ]);
})();

export const basurinIcon = defineSprite({
  id: 'cat_basurin_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
