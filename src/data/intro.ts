/**
 * Las páginas de la intro (docs/GDD.md §12b), en orden. Cada una avanza por pasos: se mueve algo, se escribe su texto y
 * espera un click. Un paso dice qué renglones muestra: `intro.<id>.<renglón>` en i18n. Los dibujos salen de
 * `npm run intro` y lo que se mueve en cada paso está en scenes/intro/<id>.ts.
 */
export const INTRO_PAGES = [
  { id: 'street', steps: [[1, 2]] },
  { id: 'blackjack', steps: [[1], [2], [3], [4]] },
] as const;
export type IntroPageId = (typeof INTRO_PAGES)[number]['id'];
