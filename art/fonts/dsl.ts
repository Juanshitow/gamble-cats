/**
 * DSL de fuentes bitmap. Cada letra es un dibujito de `#` (tinta) y `.` (vacío) con su propio ancho.
 * El generador las empaqueta en un PNG blanco + un XML en formato BMFont, que Phaser carga con
 * `this.load.bitmapFont`. En el juego el texto se tiñe con un color de la paleta (`setTint`).
 */
import { TRANSPARENT, overlay, type Rows } from '../sprites/dsl.ts';

export const INK = '#';

export interface FontDef {
  id: string;
  /** Alto de cada celda (todas las letras miden lo mismo de alto; el ancho varía). */
  cellHeight: number;
  /** Fila (desde arriba) donde se apoyan las letras: la base de la línea. */
  baseline: number;
  /** Distancia entre líneas. */
  lineHeight: number;
  /** Píxeles vacíos entre letra y letra. */
  letterSpacing: number;
  /** Avance del espacio en blanco. */
  spaceWidth: number;
  /** Letra → filas de la celda completa (cellHeight filas). */
  glyphs: Readonly<Record<string, Rows>>;
}

/**
 * Crea una celda de `cellHeight` filas con el dibujo empezando en la fila `y`.
 * `text` usa `/` como separador de filas:  glyph(12, 3, '.##./#..#/####/#..#/#..#')
 */
export function glyph(cellHeight: number, y: number, text: string): Rows {
  const rows = text.split('/');
  const w = rows[0]?.length ?? 0;
  const out: string[] = [];
  for (let i = 0; i < cellHeight; i++) out.push(rows[i - y] ?? TRANSPARENT.repeat(w));
  return out;
}

/** Pone una marca (tilde, diéresis, virgulilla) centrada sobre una letra base. */
export function withMark(base: Rows, mark: Rows): Rows {
  const bw = base[0]?.length ?? 0;
  const mw = mark[0]?.length ?? 0;
  const x = Math.ceil((bw - mw) / 2);
  return overlay(base, mark, x, 0);
}

export function defineFont(def: FontDef): FontDef {
  return def;
}

export function validateFont(def: FontDef): string[] {
  const errors: string[] = [];
  for (const [ch, rows] of Object.entries(def.glyphs)) {
    const at = `${def.id} › "${ch}"`;
    if ([...ch].length !== 1) errors.push(`${at}: la clave debe ser un solo carácter`);
    if (rows.length !== def.cellHeight) {
      errors.push(`${at}: tiene ${rows.length} filas, se esperaban ${def.cellHeight}`);
    }
    const w = rows[0]?.length ?? 0;
    if (w === 0) errors.push(`${at}: ancho 0`);
    rows.forEach((row, y) => {
      if (row.length !== w) errors.push(`${at} › fila ${y}: mide ${row.length}, se esperaban ${w}`);
      if (!/^[#.]*$/.test(row)) errors.push(`${at} › fila ${y}: solo se permiten "#" y "."`);
    });
  }
  if (' ' in def.glyphs)
    errors.push(`${def.id}: el espacio se define con spaceWidth, no como letra`);
  return errors;
}

/**
 * Cuántas líneas ocupa un texto cortado en palabras a `maxWidth` px, midiendo como Phaser: cada
 * letra y cada espacio avanzan su ancho más el espaciado (un poco más que measureText). Para tests.
 */
export function wrappedLines(def: FontDef, text: string, maxWidth: number): number {
  const advance = (ch: string): number =>
    (def.glyphs[ch]?.[0]?.length ?? def.spaceWidth) + def.letterSpacing;
  const width = (s: string): number => [...s].reduce((w, ch) => w + advance(ch), 0);
  let lines = 1;
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && width(next) > maxWidth) {
      lines++;
      line = word;
    } else line = next;
  }
  return lines;
}

/** Ancho en píxeles de un texto de una línea (útil para centrar y para tests). */
export function measureText(def: FontDef, text: string): number {
  let w = 0;
  for (const ch of text) {
    const rows = def.glyphs[ch];
    w += rows ? (rows[0]?.length ?? 0) + def.letterSpacing : def.spaceWidth;
  }
  return Math.max(0, w - def.letterSpacing);
}
