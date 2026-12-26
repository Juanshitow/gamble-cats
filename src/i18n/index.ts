/**
 * Textos del juego en español e inglés (regla de arquitectura #5: todo texto visible pasa por `t()`).
 *
 *   t('hud.momLevel', { level: 3 })  →  "Mamá Nv. 3"
 *
 * Las claves salen de es.json, así que TypeScript avisa si escribes una que no existe. Para claves
 * que vienen de los datos (p. ej. `cats.michi_pan.name`) se usa `tKey`.
 */
import type { Lang } from '../core/state';
import en from './en.json';
import es from './es.json';

type Dict = typeof es;

/** Todas las rutas "a.b.c" de un objeto anidado cuyas hojas son textos. */
type Leaves<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type I18nKey = Leaves<Dict>;
export type Vars = Readonly<Record<string, string | number>>;

/** `en` tiene que tener la misma forma que `es` (TypeScript lo comprueba aquí). */
const DICTS: Record<Lang, Dict> = { es, en };

function flatten(obj: object, prefix = '', out = new Map<string, string>()): Map<string, string> {
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') out.set(prefix + key, value);
    else flatten(value as object, `${prefix}${key}.`, out);
  }
  return out;
}

const FLAT: Record<Lang, Map<string, string>> = { es: flatten(DICTS.es), en: flatten(DICTS.en) };

let current: Lang = 'es';
const listeners = new Set<(lang: Lang) => void>();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  refreshTexts();
}

/** Vuelve a escribir todos los textos de la pantalla (cambió el idioma o cómo se ven los números). */
export function refreshTexts(): void {
  for (const fn of [...listeners]) fn(current);
}

/** Avisa cuando hay que volver a escribir los textos. Devuelve una función para dejar de escuchar. */
export function onTextsChange(fn: (lang: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function interpolate(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

/** Texto de una clave dinámica. Si falta, devuelve la clave (se ve el error sin romper el juego). */
export function tKey(key: string, vars?: Vars, lang: Lang = current): string {
  const text = FLAT[lang].get(key) ?? FLAT.es.get(key);
  return text === undefined ? key : interpolate(text, vars);
}

export function t(key: I18nKey, vars?: Vars, lang: Lang = current): string {
  return tKey(key, vars, lang);
}

/** Todas las claves de un idioma (para los tests). */
export function allKeys(lang: Lang): string[] {
  return [...FLAT[lang].keys()];
}

export function allTexts(lang: Lang): string[] {
  return [...FLAT[lang].values()];
}
