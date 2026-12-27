/**
 * El tutorial del Crupier (docs/GDD.md §12b): qué lecciones hay, en qué orden y qué pasos tiene cada
 * una. Cuándo le toca a cada una se decide en core/tutorial.ts; cómo se ve, en scenes/GuideScene.ts.
 *
 * Añadir una lección = añadir un objeto aquí + sus textos `guide.<id>.<n>` en i18n (uno por paso,
 * desde 1) + su condición en core/tutorial.ts.
 */

export type LessonId = 'mom' | 'egg' | 'upgrade' | 'abilities' | 'rebirth' | 'tree' | 'lounge';

/** Dónde se da la lección: en el escenario o dentro del Árbol Cósmico. */
export type LessonPlace = 'stage' | 'tree';

/** Lo que queda iluminado mientras habla. Cada escena dice dónde está lo suyo (scenes/guideLink.ts). */
export type GuideTarget =
  'mom' | 'egg' | 'money' | 'shop' | 'firstUpgrade' | 'rebirth' | 'tree' | 'loungeDoor';

/** Cuándo termina un paso: con un click en el diálogo o cuando el jugador hace la acción de verdad. */
export type StepEnd = 'click' | 'eggDropped' | 'eggOpened' | 'shopOpen' | 'upgradeBought';

/** `point` señala lo iluminado: el juego elige hacia dónde estira la pata. */
export type GuidePose = 'talk' | 'point' | 'worry' | 'cheer' | 'tip';

export interface LessonStep {
  pose: GuidePose;
  /** Sin foco, el fondo se oscurece entero. */
  focus?: GuideTarget;
  until: StepEnd;
  /** El cuadro de diálogo va arriba, para no tapar el piso donde caen los huevos. */
  boxOnTop?: true;
}

export interface Lesson {
  id: LessonId;
  place: LessonPlace;
  steps: readonly LessonStep[];
  /** Puede empezar con el cajón de la Tienda abierto (las demás esperan a que lo cierres). */
  overShop?: true;
}

/** La mejora con la que se aprende a comprar. */
export const FIRST_UPGRADE = 'strong_paws';

/** En el orden en que se dan. */
export const LESSONS: readonly Lesson[] = [
  {
    id: 'mom',
    place: 'stage',
    steps: [
      { pose: 'cheer', until: 'click' },
      { pose: 'point', focus: 'mom', until: 'eggDropped' },
    ],
  },
  {
    id: 'egg',
    place: 'stage',
    steps: [
      { pose: 'point', focus: 'egg', until: 'eggOpened', boxOnTop: true },
      { pose: 'cheer', focus: 'money', until: 'click' },
      { pose: 'tip', until: 'click' },
    ],
  },
  {
    id: 'upgrade',
    place: 'stage',
    overShop: true,
    steps: [
      { pose: 'point', focus: 'shop', until: 'shopOpen' },
      { pose: 'point', focus: 'firstUpgrade', until: 'upgradeBought' },
      { pose: 'cheer', until: 'click' },
    ],
  },
  {
    id: 'abilities',
    place: 'stage',
    overShop: true,
    steps: [
      { pose: 'point', focus: 'shop', until: 'click' },
      { pose: 'talk', until: 'click' },
    ],
  },
  {
    id: 'rebirth',
    place: 'stage',
    steps: [
      { pose: 'worry', focus: 'rebirth', until: 'click' },
      { pose: 'talk', focus: 'rebirth', until: 'click' },
    ],
  },
  {
    id: 'tree',
    place: 'tree',
    steps: [
      { pose: 'point', focus: 'tree', until: 'click' },
      { pose: 'talk', focus: 'tree', until: 'click' },
    ],
  },
  {
    id: 'lounge',
    place: 'stage',
    steps: [
      { pose: 'point', focus: 'loungeDoor', until: 'click' },
      { pose: 'tip', until: 'click' },
    ],
  },
];

export const LESSON_IDS: readonly LessonId[] = LESSONS.map((l) => l.id);

export function getLesson(id: LessonId): Lesson {
  const lesson = LESSONS.find((l) => l.id === id);
  if (!lesson) throw new Error(`No existe la lección ${id}`);
  return lesson;
}

export function isLessonId(id: unknown): id is LessonId {
  return LESSON_IDS.some((known) => known === id);
}
