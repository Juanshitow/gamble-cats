/**
 * Big Miau (Cósmico): una explosión estelar con forma de cabeza de gato, con rayos déco de colores. Junta
 * toda la luz adentro, se encoge, tiembla… y estalla en un miau. "Así empezó todo. Con un miau."
 */
import { compose, defineSprite, hold, overlay, type Rows } from '../dsl.ts';
import {
  DECO,
  cheek,
  eyeHappy,
  finish,
  iconMuzzle,
  litHead,
  muzzle,
  pair,
  type Pt,
} from './deco.ts';

const CENTER = { x: 24, y: 24 } as const;
const PLAIN = { left: null, right: null } as const;

// ---- Núcleo: cabeza de gato que alumbra desde adentro ---------------------------------------------------------------------
/** `half` = mitad del ancho; todo lo demás sale de ahí. `heat` corre el blanco hacia afuera. */
function core(half: number, heat = 0): Rows {
  const k = half / 14;
  const at = (x: number, y: number): Pt => [x * k, y * k];
  const h = Math.ceil(25 * k);
  const shape = litHead({
    ch: '#',
    ramps: { '#': ['#', '#', '#', '#'] },
    half,
    h: h + 2,
    inset: 1,
    top: 5.5 * k,
    bottom: 23.5 * k,
    nTop: 2.2,
    nBottom: 2.3,
    ear: [at(2.4, 0.6), at(1.8, 11), at(11.5, 7)],
    tufts: [[at(3, 13), at(0.6, 16.5), at(5, 19)]],
  });
  return shape.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c !== '#') return '.';
        const d = Math.hypot((x + 0.5 - half) / (13 * k), (y + 0.5 - 14.5 * k) / (10.5 * k)) - heat;
        return d < 0.42 ? 'w' : d < 0.78 ? 'l' : d < 1 ? 'y' : d < 1.18 ? 'x' : 't';
      })
      .join(''),
  );
}
type Mood = 'happy' | 'squeeze' | 'meow';
const squeezeL = ['k....', 'kkk..', '..kkk', 'kkk..', 'k....'];
const squeezeR = ['....k', '..kkk', 'kkk..', '..kkk', '....k'];
const wide = ['.kkkk.', 'kwwkkk', 'kwwkkk', 'kkkkkk', 'kkkkwk', '.kkkk.'];
function head(half: number, mood: Mood, heat = 0): Rows {
  let h = core(half, heat);
  if (mood === 'happy') {
    h = pair(h, eyeHappy, half - 11, 9);
    h = overlay(h, muzzle, half - 4, 16);
    h = pair(h, cheek, half - 12, 17);
  } else if (mood === 'squeeze') {
    h = pair(h, squeezeL, Math.max(1, half - 7), Math.round(half * 0.75), squeezeR);
    h = overlay(h, ['PP', 'KK'], half - 1, Math.round(half * 1.2));
  } else {
    h = pair(h, wide, half - 10, 10);
    h = overlay(
      h,
      ['..PP..', '.kkkk.', 'krrrrk', 'krrrrk', 'krpprk', 'krpprk', '.kkkk.'],
      half - 3,
      16,
    );
    h = pair(h, cheek, half - 12, 18);
  }
  return finish(h, {
    left: null,
    right: 'm',
    y0: Math.round(half * 0.7),
    y1: Math.round(half * 1.6),
  });
}
/** Centra una cabeza en el sprite. */
const centered = (rows: Rows, half: number, dx = 0) => ({
  rows,
  x: CENTER.x - half + dx,
  y: Math.round(CENTER.y - (half / 14) * 14),
});

// ---- Rayos: dieciséis cuñas, largas de oro y cortas de colores ---------------------------------------------------------------
const RAYS = 16;
const TIPS = ['m', 'N', 'E', 'H'] as const;
/** `long`/`short`: hasta dónde llegan; `from`: desde dónde salen; `rot` en rayos; `fat`: ancho. */
interface Burst {
  long: number;
  short: number;
  from?: number;
  rot?: number;
  fat?: number;
}
function rays({ long, short, from = 0, rot = 0, fat = 1 }: Burst): Rows {
  const gap = (Math.PI * 2) / RAYS;
  const rows = Array.from({ length: 48 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 48; x++) {
      const dx = x + 0.5 - CENTER.x;
      const dy = y + 0.5 - CENTER.y;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx) / gap - rot;
      const i = ((Math.round(a) % RAYS) + RAYS) % RAYS;
      const len = i % 2 ? short : long;
      const off = Math.abs(a - Math.round(a)) * gap * r;
      const half = (i % 2 ? 2 : 2.5) * fat * (1 - r / len) + 0.35;
      if (r > len || r < from || off > half) row += '.';
      else if (i % 2) row += r < len * 0.68 ? 'x' : (TIPS[(i >> 1) % TIPS.length] ?? 'm');
      else row += r < len * 0.72 ? 'l' : r < len * 0.88 ? 'y' : 'x';
    }
    return row;
  });
  return finish(rows, PLAIN);
}

/** Onda expansiva: anillo fino de dos colores. */
function shock(r: number): Rows {
  return Array.from({ length: 48 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 48; x++) {
      const d = Math.hypot(x + 0.5 - CENTER.x, y + 0.5 - CENTER.y);
      row += d > r - 1.2 && d <= r ? 'N' : d > r - 2.4 && d <= r - 1.2 ? 'E' : '.';
    }
    return row;
  });
}
/** Chispas de colores a distancia `r` del centro. */
const SPARKS = [0.3, 1.1, 1.9, 2.7, 3.4, 4.2, 4.9, 5.7] as const;
const SPARK_COLORS = ['w', 'N', 'm', 'l', 'H'] as const;
function sparks(rows: Rows, r: number, big = false): Rows {
  return SPARKS.reduce<Rows>((f, a, i) => {
    const reach = r + (i % 3) * 1.6;
    const c = SPARK_COLORS[i % SPARK_COLORS.length] ?? 'w';
    const x = Math.floor(CENTER.x + Math.cos(a) * reach);
    const y = Math.floor(CENTER.y + Math.sin(a) * reach);
    return overlay(f, big && i % 2 ? [`.${c}.`, `${c}w${c}`, `.${c}.`] : [c], x, y);
  }, rows);
}

// ---- Fotogramas -----------------------------------------------------------------------------------------------------------------
const calm = (rot: number, pulse: number, heat = 0): Rows =>
  sparks(
    compose(48, 48, [
      { rows: rays({ long: 22.6 - pulse, short: 18.6 + pulse, rot }), x: 0, y: 0 },
      centered(head(13, 'happy', heat), 13),
    ]),
    19 + pulse,
  );
const tight = (half: number, reach: number, r: number, dx = 0): Rows =>
  sparks(
    compose(48, 48, [
      { rows: rays({ long: reach, short: reach - 2, rot: 0.5, fat: 0.8 }), x: 0, y: 0 },
      centered(head(half, 'squeeze', half < 9 ? 0.25 : 0), half, dx),
    ]),
    r,
    true,
  );
const boom = (half: number, long: number, short: number, ring: number, r: number): Rows =>
  sparks(
    compose(48, 48, [
      { rows: rays({ long, short, fat: 1.7 }), x: 0, y: 0 },
      { rows: shock(ring), x: 0, y: 0 },
      centered(head(half, 'meow', 0.12), half),
    ]),
    r,
    true,
  );

export const bigBang = defineSprite({
  id: 'cat_big_bang',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Brilla tranquilo, junta la luz, se encoge, tiembla y estalla en un ¡MIAU! de rayos.
    idle: {
      fps: 7,
      loop: true,
      frames: [
        hold(calm(0, 0), 260),
        hold(calm(0.25, 1), 220),
        hold(calm(0.5, 2, 0.06), 220),
        hold(calm(0.75, 1), 220),
        hold(tight(11, 17, 20), 110),
        hold(tight(9, 13, 16), 110),
        hold(tight(8, 11, 13, 1), 90),
        hold(tight(8, 11, 12, -1), 90),
        hold(boom(13, 20, 16, 17, 15), 70),
        hold(boom(15, 23.4, 21, 20, 18), 120),
        hold(boom(14, 23.4, 20, 23.4, 21), 260),
        hold(calm(0, -1, 0.1), 200),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = core(9, 0.08);
  h = pair(h, ['.kk.', 'k..k'], 3, 8);
  h = overlay(h, iconMuzzle, 7, 11);
  const burst = rays({ long: 11.9, short: 11, fat: 0.85 })
    .slice(12, 36)
    .map((r) => r.slice(12, 36));
  return compose(24, 24, [
    { rows: burst, x: 0, y: 0 },
    { rows: finish(h, { left: null, right: 'm', y0: 7, y1: 14 }), x: 3, y: 3 },
  ]);
})();

export const bigBangIcon = defineSprite({
  id: 'cat_big_bang_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
