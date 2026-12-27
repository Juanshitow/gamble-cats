/**
 * Las páginas de la intro (docs/GDD.md §12b), en orden. El texto de cada una son dos renglones, `intro.<id>.1` y
 * `intro.<id>.2` en i18n; sus dibujos salen de `npm run intro` y lo que se mueve está en scenes/intro/<id>.ts.
 */
export const INTRO_LINES = [1, 2] as const;
export const INTRO_PAGES = ['street', 'blackjack'] as const;
export type IntroPageId = (typeof INTRO_PAGES)[number];
