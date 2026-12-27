/**
 * Las páginas de la intro (docs/GDD.md §12b), en orden. Cada una avanza por pasos: se mueve algo, se escribe su texto y
 * espera un click. Un paso dice qué renglones muestra: `intro.<id>.<renglón>` en i18n. Los dibujos salen de
 * `npm run intro` y lo que se mueve en cada paso está en scenes/intro/<id>.ts.
 */
export const INTRO_PAGES = [
  { id: 'street', steps: [[1, 2]] },
  { id: 'hall', steps: [[1], [2]] },
  { id: 'lever', steps: [[1], [2], [3], [4]] },
  { id: 'chips', steps: [[1, 2], [3], [4]] },
  { id: 'shadow', steps: [[1], [2], [3]] },
  { id: 'blackjack', steps: [[1], [2], [3], [4]] },
  { id: 'contract', steps: [[1], [2]] },
  { id: 'locked', steps: [[1], [2], [3]] },
] as const;
export type IntroPageId = (typeof INTRO_PAGES)[number]['id'];
type Numbers<Steps extends readonly unknown[]> = { readonly [K in keyof Steps]: number };
/** Un número por cada paso de esa página: si se le suma un paso y falta el suyo, no compila. */
export type PerStep<Id extends IntroPageId> = Numbers<
  Extract<(typeof INTRO_PAGES)[number], { id: Id }>['steps']
>;
