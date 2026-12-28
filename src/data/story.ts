/**
 * Las dos partes contadas de la historia (docs/GDD.md §12b), página por página: la intro y el final. Cada página avanza
 * por pasos: se mueve algo, se escribe su texto y espera un click. Un paso dice qué renglones muestra: `intro.<id>.<renglón>`
 * o `ending.<id>.<renglón>` en i18n. Los dibujos salen de `npm run intro`, y lo que se mueve en cada paso está en
 * scenes/intro/<id>.ts y scenes/ending/<id>.ts.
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

/** Llega al pagar el último pagaré, cuando el jugador quiere. */
export const ENDING_PAGES = [
  { id: 'last_hand', steps: [[1], [2], [3]] },
  { id: 'trick', steps: [[1], [2], [3]] },
  { id: 'silence', steps: [[1], [2], [3]] },
  { id: 'door', steps: [[1], [2], [3]] },
  { id: 'dawn', steps: [[1], [2]] },
  { id: 'together', steps: [[1], [2, 3], [4]] },
] as const;

type Page = (typeof INTRO_PAGES)[number] | (typeof ENDING_PAGES)[number];
export type IntroPageId = (typeof INTRO_PAGES)[number]['id'];
export type EndingPageId = (typeof ENDING_PAGES)[number]['id'];
export type StoryPageId = Page['id'];

type Numbers<Steps extends readonly unknown[]> = { readonly [K in keyof Steps]: number };
/** Un número por cada paso de esa página: si se le suma un paso y falta el suyo, no compila. */
export type PerStep<Id extends StoryPageId> = Numbers<Extract<Page, { id: Id }>['steps']>;
