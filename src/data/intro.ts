/**
 * Las páginas de la intro (docs/GDD.md §12b), en orden. El texto de cada una son dos renglones, `intro.<id>.1` y
 * `intro.<id>.2` en i18n; su dibujo y lo que se mueve, en scenes/intro/<id>.ts.
 */
export const INTRO_LINES = [1, 2] as const;
export const INTRO_PAGES = ['street'] as const;
export type IntroPageId = (typeof INTRO_PAGES)[number];
