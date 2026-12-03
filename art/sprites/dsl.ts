/**
 * DSL de sprites de Gamble Cats (ver docs/ARTE_Y_SONIDO.md §4).
 *
 * Un sprite se escribe como TEXTO: cada carácter es un píxel y la leyenda dice a qué color de la
 * paleta corresponde. `.` siempre es transparente. Las funciones de este archivo son puras (no tocan
 * disco ni Phaser): las usan los archivos de `art/sprites/`, `tools/build-sprites.ts` y los tests.
 *
 * Importante: este archivo lo ejecuta Node directo (type stripping), por eso los imports llevan `.ts`
 * y los tipos se importan con `import type`.
 */
import { PALETTE, type PaletteName } from '../palette.ts';

/** Filas de un frame: un string por fila, un carácter por píxel. */
export type Rows = readonly string[];

/** Leyenda: carácter → color de la paleta (o `null` = transparente). */
export type Legend = Readonly<Record<string, PaletteName | null>>;

/** Frame con duración propia en milisegundos (si no, dura 1/fps). Útil para parpadeos rápidos. */
export interface TimedFrame {
  rows: Rows;
  ms: number;
}

export type FrameDef = Rows | TimedFrame;

export interface AnimDef {
  fps: number;
  loop: boolean;
  frames: readonly FrameDef[];
}

export interface SpriteInput {
  /** Identificador único, en minúsculas y con guiones bajos: `cat_michi_pan`. */
  id: string;
  /** Sección de la galería: "mamá", "huevos", "gatos"... */
  group: string;
  size: readonly [width: number, height: number];
  /** Se combina sobre STD_LEGEND: solo hace falta declarar lo que cambia. */
  legend?: Legend;
  animations: Readonly<Record<string, AnimDef>>;
  /** Genera también la silueta `<id>/silhouette` (blanca, se tiñe en el juego) para el Catdex. */
  silhouette?: boolean;
  /** No avisar de píxeles sueltos (para destellos y estrellitas que van sueltos a propósito). */
  allowOrphans?: boolean;
}

export interface SpriteDef extends SpriteInput {
  legend: Legend;
}

export const TRANSPARENT = '.';
/** En un parche de `overlay`, `_` borra el píxel de abajo (lo vuelve transparente). */
export const ERASE = '_';

/**
 * Leyenda estándar, compartida por todos los sprites. Convención: minúscula = tono base,
 * MAYÚSCULA = sombra, y una letra vecina para la luz.
 */
export const STD_LEGEND: Legend = {
  '.': null,
  k: 'ink',
  '1': 'night_1',
  '2': 'night_2',
  '3': 'night_3',
  G: 'felt_1',
  g: 'felt_2',
  h: 'felt_3',
  R: 'velvet_1',
  r: 'velvet_2',
  t: 'velvet_3',
  U: 'gold_1',
  Y: 'gold_2',
  y: 'gold_3',
  l: 'gold_4',
  C: 'cream',
  w: 'white',
  S: 'grey_1',
  s: 'grey_2',
  O: 'fur_orange_1',
  o: 'fur_orange_2',
  c: 'fur_cream',
  b: 'fur_black',
  p: 'pink',
  q: 'rare_common',
  x: 'neon_orange',
};

export function defineSprite(input: SpriteInput): SpriteDef {
  return { ...input, legend: { ...STD_LEGEND, ...input.legend } };
}

// ---------------------------------------------------------------------------------------------
// Escribir arte
// ---------------------------------------------------------------------------------------------

/**
 * Convierte un bloque de texto en filas: quita la sangría y las líneas vacías.
 * Se usa como plantilla etiquetada:  art`
 *   ..kk..
 *   .kcck.
 * `
 */
export function art(text: TemplateStringsArray | string): Rows {
  const raw = typeof text === 'string' ? text : text.join('');
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function frameRows(frame: FrameDef): Rows {
  return isTimed(frame) ? frame.rows : frame;
}

export function frameMs(frame: FrameDef): number | undefined {
  return isTimed(frame) ? frame.ms : undefined;
}

function isTimed(frame: FrameDef): frame is TimedFrame {
  return !Array.isArray(frame);
}

/** Frame con duración propia. */
export function hold(rows: Rows, ms: number): TimedFrame {
  return { rows, ms };
}

export function width(rows: Rows): number {
  return rows[0]?.length ?? 0;
}

export function height(rows: Rows): number {
  return rows.length;
}

/** Lienzo transparente de w×h. */
export function blank(w: number, h: number): Rows {
  return Array.from({ length: h }, () => TRANSPARENT.repeat(w));
}

// ---------------------------------------------------------------------------------------------
// Transformaciones (todas devuelven filas nuevas; nunca modifican las de entrada)
// ---------------------------------------------------------------------------------------------

/** Espejo horizontal. */
export function mirror(rows: Rows): Rows {
  return rows.map((row) => [...row].reverse().join(''));
}

/** Espejo vertical. */
export function flipV(rows: Rows): Rows {
  return [...rows].reverse();
}

/**
 * Construye un dibujo simétrico a partir de su mitad izquierda.
 * `center: true` = la última columna de la mitad es el eje (ancho final impar).
 */
export function symmetric(leftHalf: Rows, center = false): Rows {
  return leftHalf.map((row) => {
    const right = [...(center ? row.slice(0, -1) : row)].reverse().join('');
    return row + right;
  });
}

/** Desplaza el contenido dx,dy píxeles (lo que sale del borde se pierde; lo que entra es transparente). */
export function shift(rows: Rows, dx: number, dy: number): Rows {
  const w = width(rows);
  const h = height(rows);
  return Array.from({ length: h }, (_, y) => {
    const src = rows[y - dy];
    if (src === undefined) return TRANSPARENT.repeat(w);
    let out = '';
    for (let x = 0; x < w; x++) out += src[x - dx] ?? TRANSPARENT;
    return out;
  });
}

export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Cambia caracteres según el mapa (p. ej. variante dorada). Opcionalmente solo dentro de una región. */
export function recolor(rows: Rows, map: Readonly<Record<string, string>>, region?: Region): Rows {
  return rows.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (region && !inRegion(x, y, region)) return ch;
        return map[ch] ?? ch;
      })
      .join(''),
  );
}

/**
 * Recolorea solo donde la máscara tiene `#` (con su esquina en x, y). Sirve para manchas de
 * pelaje con forma orgánica: como solo cambia los caracteres del mapa, nunca pinta fuera del dibujo.
 */
export function recolorMask(
  rows: Rows,
  mask: Rows,
  x: number,
  y: number,
  map: Readonly<Record<string, string>>,
): Rows {
  return rows.map((row, ry) =>
    [...row].map((ch, rx) => (mask[ry - y]?.[rx - x] === '#' ? (map[ch] ?? ch) : ch)).join(''),
  );
}

function inRegion(x: number, y: number, r: Region): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

/**
 * Pega `patch` encima de `base` con su esquina en (x, y). En el parche, `.` deja ver lo de abajo
 * y `_` borra. Lo que se sale del borde se recorta.
 */
export function overlay(base: Rows, patch: Rows, x = 0, y = 0): Rows {
  const out = base.map((row) => [...row]);
  patch.forEach((prow, py) => {
    const target = out[y + py];
    if (!target) return;
    [...prow].forEach((ch, px) => {
      const tx = x + px;
      if (tx < 0 || tx >= target.length || ch === TRANSPARENT) return;
      target[tx] = ch === ERASE ? TRANSPARENT : ch;
    });
  });
  return out.map((row) => row.join(''));
}

/** Pone un dibujo dentro de un lienzo transparente de w×h, con su esquina en (x, y). */
export function place(rows: Rows, w: number, h: number, x: number, y: number): Rows {
  return overlay(blank(w, h), rows, x, y);
}

export interface Layer {
  rows: Rows;
  x: number;
  y: number;
}

/** Apila capas (la primera queda al fondo) en un lienzo de w×h. */
export function compose(w: number, h: number, layers: readonly Layer[]): Rows {
  return layers.reduce((acc, layer) => overlay(acc, layer.rows, layer.x, layer.y), blank(w, h));
}

/** Recorta un rectángulo. */
export function crop(rows: Rows, r: Region): Rows {
  return rows
    .slice(r.y, r.y + r.h)
    .map((row) => row.slice(r.x, r.x + r.w).padEnd(r.w, TRANSPARENT));
}

/**
 * Contorno automático de 1 px: todo píxel transparente que toca (arriba/abajo/izq/der) un píxel
 * opaco se pinta con `ch`. Con vecinos en cruz el contorno sale continuo y sin "dobles".
 * Así se dibuja solo el relleno y el contorno siempre queda limpio.
 */
export function outline(rows: Rows, ch = 'k'): Rows {
  const opaque = (x: number, y: number): boolean => {
    const c = rows[y]?.[x];
    return c !== undefined && c !== TRANSPARENT && c !== ch;
  };
  return rows.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c !== TRANSPARENT) return c;
        const touches =
          opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1);
        return touches ? ch : c;
      })
      .join(''),
  );
}

// ---------------------------------------------------------------------------------------------
// Formas (para dibujos grandes: se rellena con formas y luego se detalla a mano)
// ---------------------------------------------------------------------------------------------

/** Elipse rellena en un lienzo w×h (centro y radios en píxeles; se prueba el centro de cada píxel). */
export function ellipse(
  w: number,
  h: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ch: string,
): Rows {
  return Array.from({ length: h }, (_, y) => {
    let row = '';
    for (let x = 0; x < w; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      row += nx * nx + ny * ny <= 1 ? ch : TRANSPARENT;
    }
    return row;
  });
}

/** Polígono relleno (regla par-impar, centro de cada píxel). Útil para orejas, coronas, picos. */
export function polygon(
  w: number,
  h: number,
  points: readonly [number, number][],
  ch: string,
): Rows {
  const inside = (px: number, py: number): boolean => {
    let hit = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i] ?? [0, 0];
      const [xj, yj] = points[j] ?? [0, 0];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  return Array.from({ length: h }, (_, y) => {
    let row = '';
    for (let x = 0; x < w; x++) row += inside(x + 0.5, y + 0.5) ? ch : TRANSPARENT;
    return row;
  });
}

/** Trazo grueso que pasa por varios puntos (discos a lo largo de la línea). Para colas, cetros... */
export function stroke(
  w: number,
  h: number,
  points: readonly [number, number][],
  radius: number,
  ch: string,
): Rows {
  const r2 = radius * radius;
  const near = (px: number, py: number): boolean => {
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i] ?? [0, 0];
      const [bx, by] = points[i + 1] ?? [0, 0];
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
      const ex = ax + t * dx - px;
      const ey = ay + t * dy - py;
      if (ex * ex + ey * ey <= r2) return true;
    }
    return false;
  };
  return Array.from({ length: h }, (_, y) => {
    let row = '';
    for (let x = 0; x < w; x++) row += near(x + 0.5, y + 0.5) ? ch : TRANSPARENT;
    return row;
  });
}

/**
 * Bordes de una silueta tipo "mochi" (superelipse) para usar con `halfShape`: arriba y abajo
 * pueden ser más redondos o más planos (`nTop`, `nBottom`: 2 = elipse, más alto = más cuadrado).
 * Devuelve `rows` valores: `null` fuera de [top, bottom].
 */
export function blobStarts(
  halfWidth: number,
  rows: number,
  top: number,
  bottom: number,
  nTop: number,
  nBottom: number,
): (number | null)[] {
  const cy = (top + bottom + 1) / 2;
  const b = (bottom - top + 1) / 2;
  const a = halfWidth - 1;
  return Array.from({ length: rows }, (_, y) => {
    if (y < top || y > bottom) return null;
    const v = Math.abs((y + 0.5 - cy) / b);
    const n = y + 0.5 < cy ? nTop : nBottom;
    const hw = a * Math.pow(Math.max(0, 1 - Math.pow(v, n)), 1 / n);
    return Math.min(halfWidth - 1, Math.max(1, halfWidth - Math.round(hw)));
  });
}

/**
 * Media silueta a partir de dónde empieza el relleno en cada fila (`null` = fila vacía).
 * Combinada con `symmetric` arma formas grandes (cabezas, cuerpos) sin contar puntos a mano.
 */
export function halfShape(halfWidth: number, starts: readonly (number | null)[], ch: string): Rows {
  return starts.map((start) =>
    start === null
      ? TRANSPARENT.repeat(halfWidth)
      : TRANSPARENT.repeat(start) + ch.repeat(halfWidth - start),
  );
}

export interface ShadeOptions {
  /** Lado de la silueta que se sombrea (la luz viene de arriba a la izquierda). */
  side: 'right' | 'left' | 'top' | 'bottom';
  /** Cuántos píxeles hacia adentro desde el borde. */
  depth: number;
  /** Solo cambian los píxeles de este carácter... */
  from: string;
  /** ...que pasan a este. */
  to: string;
  region?: Region;
}

/** Sombrea (o ilumina) el borde exterior de una silueta. Se aplica antes de `outline`. */
export function shade(rows: Rows, opts: ShadeOptions): Rows {
  const out = rows.map((row) => [...row]);
  const h = out.length;
  const w = width(rows);
  const ok = (x: number, y: number) => !opts.region || inRegion(x, y, opts.region);
  const paint = (x: number, y: number) => {
    const row = out[y];
    if (row && row[x] === opts.from && ok(x, y)) row[x] = opts.to;
  };
  const horizontal = opts.side === 'left' || opts.side === 'right';
  const lines = horizontal ? h : w;
  for (let i = 0; i < lines; i++) {
    const at = (j: number): string | undefined => (horizontal ? out[i]?.[j] : out[j]?.[i]);
    const len = horizontal ? w : h;
    const fromEnd = opts.side === 'right' || opts.side === 'bottom';
    let edge = -1;
    for (let k = 0; k < len; k++) {
      const j = fromEnd ? len - 1 - k : k;
      if (at(j) !== TRANSPARENT) {
        edge = j;
        break;
      }
    }
    if (edge < 0) continue;
    for (let d = 0; d < opts.depth; d++) {
      const j = fromEnd ? edge - d : edge + d;
      if (horizontal) paint(j, i);
      else paint(i, j);
    }
  }
  return out.map((row) => row.join(''));
}

// ---------------------------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------------------------

const ID_PATTERN = /^[a-z0-9_]+$/;

/** Devuelve la lista de errores (vacía si el sprite está bien). Mensajes pensados para humanos. */
export function validateSprite(def: SpriteDef): string[] {
  const errors: string[] = [];
  const where = def.id || '(sin id)';
  if (!ID_PATTERN.test(def.id))
    errors.push(`${where}: el id debe ser minúsculas/números/guion bajo`);

  const [w, h] = def.size;
  if (!isPositiveInt(w) || !isPositiveInt(h)) {
    errors.push(`${where}: size inválido [${w}, ${h}]`);
    return errors;
  }

  for (const [ch, color] of Object.entries(def.legend)) {
    if ([...ch].length !== 1)
      errors.push(`${where}: la clave de leyenda "${ch}" debe ser 1 carácter`);
    if (color !== null && !(color in PALETTE)) {
      errors.push(`${where}: "${ch}" usa "${String(color)}", que no está en la paleta`);
    }
  }
  if (def.legend[TRANSPARENT] !== null) errors.push(`${where}: "." debe ser transparente (null)`);
  if (ERASE in def.legend) errors.push(`${where}: "_" está reservado para borrar en overlay`);

  const anims = Object.entries(def.animations);
  if (anims.length === 0) errors.push(`${where}: no tiene animaciones`);

  for (const [name, anim] of anims) {
    const at = `${where} › ${name}`;
    if (!(anim.fps > 0)) errors.push(`${at}: fps debe ser > 0`);
    if (anim.frames.length === 0) errors.push(`${at}: no tiene frames`);
    anim.frames.forEach((frame, i) => {
      const fat = `${at} › frame ${i}`;
      const ms = frameMs(frame);
      if (ms !== undefined && !isPositiveInt(ms)) errors.push(`${fat}: ms debe ser entero > 0`);
      errors.push(...validateRows(frameRows(frame), w, h, def.legend, fat));
    });
  }
  return errors;
}

/** Valida tamaño y caracteres de un frame. */
export function validateRows(
  rows: Rows,
  w: number,
  h: number,
  legend: Legend,
  at: string,
): string[] {
  const errors: string[] = [];
  if (rows.length !== h) errors.push(`${at}: tiene ${rows.length} filas, se esperaban ${h}`);
  rows.forEach((row, y) => {
    const len = [...row].length;
    if (len !== w) errors.push(`${at} › fila ${y}: mide ${len} px, se esperaban ${w}`);
    [...row].forEach((ch, x) => {
      if (!(ch in legend))
        errors.push(`${at} › fila ${y}, col ${x}: "${ch}" no está en la leyenda`);
    });
  });
  return errors;
}

/** Píxeles opacos sin ningún vecino opaco (ni en diagonal): casi siempre son un error de dibujo. */
export function findOrphans(rows: Rows, legend: Legend): { x: number; y: number }[] {
  const opaque = (x: number, y: number): boolean => {
    const ch = rows[y]?.[x];
    return ch !== undefined && legend[ch] !== null && legend[ch] !== undefined;
  };
  const orphans: { x: number; y: number }[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!opaque(x, y)) continue;
      let lonely = true;
      for (let dy = -1; dy <= 1 && lonely; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx !== 0 || dy !== 0) && opaque(x + dx, y + dy)) {
            lonely = false;
            break;
          }
        }
      }
      if (lonely) orphans.push({ x, y });
    }
  });
  return orphans;
}

function isPositiveInt(n: number): boolean {
  return Number.isInteger(n) && n > 0;
}
