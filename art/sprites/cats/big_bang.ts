/**
 * Big Miau (Cósmico): una explosión estelar con forma de cabeza de gato: el núcleo al rojo blanco
 * tiene orejas y carita feliz, los rayos de colores laten y giran, y salen chispas hacia afuera.
 * "Así empezó todo. Con un miau."
 */
import { art, compose, defineSprite, hold, outline, overlay, type Rows } from '../dsl.ts';
import { iconHead } from './parts.ts';

const LEGEND = { E: 'rare_epic', M: 'rare_mythic', N: 'rare_special' } as const;
const SHAPE = { base: '#', shade: '#', deep: '#' };
const CENTER = { x: 23.5, y: 24 } as const;

// ---- Rayos: 16 cuñas alternando largas y cortas, que laten y giran despacio -------------------
const RAYS = 16;
/** Color de la punta de cada rayo, en orden (el centro siempre es dorado claro). */
const RAY_TIPS = ['x', 'M', 'N', 'E'] as const;

function rays(t: number): Rows {
  const spacing = (Math.PI * 2) / RAYS;
  const rot = (t * spacing) / 4;
  const pulse = [0, 1, 2, 3, 2, 1, 0, -1][t % 8] ?? 0;
  const rows: string[] = [];
  for (let y = 0; y < 48; y++) {
    let row = '';
    for (let x = 0; x < 48; x++) {
      const dx = x - CENTER.x;
      const dy = y - CENTER.y;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx) - rot;
      const i = Math.round(a / spacing);
      const off = Math.abs(a - i * spacing);
      const idx = ((i % RAYS) + RAYS) % RAYS;
      const len = (idx % 2 ? 15 : 21) + pulse * (idx % 2 ? 1 : -1) + 2;
      const width = 0.2 * (1 - r / len);
      if (r < len && off < width) {
        const tip = RAY_TIPS[(idx >> 1) % RAY_TIPS.length] ?? 'x';
        row += r < len * 0.55 ? 'l' : r < len * 0.78 ? 'y' : tip;
      } else {
        row += '.';
      }
    }
    rows.push(row);
  }
  return outline(rows);
}

// ---- Núcleo con forma de cabeza de gato, del blanco al naranja ---------------------------------
const CORE = { x: 12, y: 13 } as const;

const coreShape = outline(iconHead(SHAPE, ['##', '##', '##']).map((r) => r.replace(/[^.]/g, '#')));

function core(hot: number): Rows {
  const cx = 12;
  const cy = 13;
  const rows = coreShape.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch !== '#') return ch;
        const d = Math.hypot(x - cx, (y - cy) * 1.1);
        if (d < 5 + hot) return 'w';
        if (d < 8 + hot) return 'l';
        if (d < 10.5) return 'y';
        return 'x';
      })
      .join(''),
  );
  // Carita feliz: ojos cerrados "^ ^" y boquita.
  let f = overlay(rows, art`.k.`, 5, 12);
  f = overlay(f, art`k.k`, 5, 13);
  f = overlay(f, art`.k.`, 16, 12);
  f = overlay(f, art`k.k`, 16, 13);
  f = overlay(f, art`pp`, 11, 15);
  f = overlay(
    f,
    art`
      k..k
      .kk.
    `,
    10,
    16,
  );
  f = overlay(f, art`pp`, 3, 15);
  return overlay(f, art`pp`, 19, 15);
}

// ---- Chispas que salen volando -----------------------------------------------------------------
const SPARKS: readonly [number, number, string][] = [
  [0.3, 0, 'w'],
  [1.1, 5, 'N'],
  [1.9, 2, 'M'],
  [2.6, 7, 'l'],
  [3.4, 1, 'E'],
  [4.1, 6, 'w'],
  [4.9, 3, 'N'],
  [5.7, 4, 'M'],
];

function frame(t: number): Rows {
  let f = compose(48, 48, [
    { rows: rays(t), x: 0, y: 0 },
    { rows: core(t % 4 === 1 ? 1 : 0), x: CORE.x, y: CORE.y },
  ]);
  for (const [angle, phase, ch] of SPARKS) {
    const r = 16 + ((t + phase) % 8) * 1.2;
    const x = Math.round(CENTER.x + Math.cos(angle) * r);
    const y = Math.round(CENTER.y + Math.sin(angle) * r);
    f = overlay(f, [ch], x, y);
  }
  return f;
}

export const bigBang = defineSprite({
  id: 'cat_big_bang',
  group: 'gatos',
  size: [48, 48],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // Los rayos laten y giran, el núcleo brilla y las chispas salen hacia afuera.
    idle: {
      fps: 8,
      loop: true,
      frames: Array.from({ length: 8 }, (_, t) => hold(frame(t), 110)),
    },
  },
});

// ---- Ícono del Catdex (24×24): el núcleo con rayitos -------------------------------------------
const iconRows = (() => {
  const burst = outline(art`
    ............................
    .............l..............
    .....l.......l.......l......
    ......l......l......l.......
    .......l.....l.....l........
    ............................
  `);
  return compose(24, 24, [
    { rows: burst, x: -2, y: -1 },
    { rows: core(0), x: 0, y: 2 },
  ]);
})();

export const bigBangIcon = defineSprite({
  id: 'cat_big_bang_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
