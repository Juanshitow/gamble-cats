/**
 * El tutorial del Crupier (docs/GDD.md §12b): qué lecciones hay, en qué orden y qué pasos tiene cada
 * una. Cuándo le toca a cada una se decide en core/tutorial.ts; cómo se ve, en scenes/GuideScene.ts.
 *
 * Añadir una lección = añadir un objeto aquí + sus textos `guide.<id>.<n>` en i18n (uno por paso,
 * desde 1) + su condición en core/tutorial.ts.
 */

export type NoteLessonId = 'note1' | 'note2' | 'note3' | 'note4' | 'note5';
export type LessonId =
  | 'mom'
  | 'egg'
  | 'upgrade'
  | 'debt'
  | NoteLessonId
  | 'free'
  | 'abilities'
  | 'rebirth'
  | 'tree'
  | 'lounge';

/** Dónde se da la lección: en el escenario o dentro del Árbol Cósmico. */
export type LessonPlace = 'stage' | 'tree';

/** Lo que queda iluminado mientras habla. Cada escena dice dónde está lo suyo (scenes/guideLink.ts). */
export type GuideTarget =
  'mom' | 'egg' | 'money' | 'shop' | 'firstUpgrade' | 'exit' | 'rebirth' | 'tree' | 'loungeDoor';

/** Cuándo termina un paso: con un click en el diálogo o cuando el jugador hace la acción de verdad. */
export type StepEnd = 'click' | 'eggDropped' | 'eggOpened' | 'shopOpen' | 'upgradeBought';

/** `point` señala lo iluminado: el juego elige hacia dónde estira la pata. */
export type GuidePose = 'talk' | 'point' | 'worry' | 'cheer' | 'tip';

/** Cómo se muestra el Barón: tranquilo, riéndose, furioso o nervioso. */
export type BaronPose = 'calm' | 'laugh' | 'angry' | 'nervous';

interface StepBase {
  /** Sin foco, el fondo se oscurece entero. */
  focus?: GuideTarget;
  until: StepEnd;
  /** El cuadro de diálogo va arriba, para no tapar el piso donde caen los huevos. */
  boxOnTop?: true;
}

/** Casi siempre habla el Crupier; con `who: 'baron'`, el Barón Zarpas. */
export type LessonStep =
  | (StepBase & { who?: undefined; pose: GuidePose })
  | (StepBase & { who: 'baron'; pose: BaronPose });

export interface Lesson {
  id: LessonId;
  place: LessonPlace;
  steps: readonly LessonStep[];
  /** Puede empezar con el cajón de la Tienda abierto (las demás esperan a que lo cierres). */
  overShop?: true;
}

/** La mejora con la que se aprende a comprar. */
export const FIRST_UPGRADE = 'strong_paws';
/** El Crupier cuenta lo de la deuda recién con estos huevos abiertos: que primero juegues un rato. */
export const DEBT_LESSON_EGGS = 10;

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
    id: 'debt',
    place: 'stage',
    steps: [
      { pose: 'worry', focus: 'exit', until: 'click' },
      { who: 'baron', pose: 'calm', focus: 'exit', until: 'click' },
      { pose: 'tip', focus: 'exit', until: 'click' },
    ],
  },
  // Cada pagaré que terminas rompe un candado, y el Barón viene a verlo. La luz en la salida hace que espere: hasta
  // que el candado no cae, no hay qué iluminar.
  {
    id: 'note1',
    place: 'stage',
    steps: [
      { who: 'baron', pose: 'calm', focus: 'exit', until: 'click' },
      { pose: 'cheer', until: 'click' },
    ],
  },
  {
    id: 'note2',
    place: 'stage',
    steps: [
      { who: 'baron', pose: 'laugh', focus: 'exit', until: 'click' },
      { pose: 'talk', until: 'click' },
    ],
  },
  {
    id: 'note3',
    place: 'stage',
    steps: [
      { who: 'baron', pose: 'angry', focus: 'exit', until: 'click' },
      { pose: 'worry', until: 'click' },
    ],
  },
  {
    id: 'note4',
    place: 'stage',
    steps: [
      { who: 'baron', pose: 'nervous', focus: 'exit', until: 'click' },
      { pose: 'tip', until: 'click' },
    ],
  },
  {
    id: 'note5',
    place: 'stage',
    steps: [
      { who: 'baron', pose: 'nervous', focus: 'exit', until: 'click' },
      { who: 'baron', pose: 'laugh', focus: 'exit', until: 'click' },
      { pose: 'tip', focus: 'exit', until: 'click' },
    ],
  },
  {
    // Después del final: la puerta quedó abierta y el que debe ahora es el Barón.
    id: 'free',
    place: 'stage',
    steps: [
      { pose: 'cheer', focus: 'exit', until: 'click' },
      { who: 'baron', pose: 'nervous', until: 'click' },
      { pose: 'tip', until: 'click' },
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

/** La escena de cada pagaré, en orden: `NOTE_LESSONS[0]` es la del primero. */
export const NOTE_LESSONS: readonly NoteLessonId[] = ['note1', 'note2', 'note3', 'note4', 'note5'];

export const LESSON_IDS: readonly LessonId[] = LESSONS.map((l) => l.id);

export function getLesson(id: LessonId): Lesson {
  const lesson = LESSONS.find((l) => l.id === id);
  if (!lesson) throw new Error(`No existe la lección ${id}`);
  return lesson;
}

export function isLessonId(id: unknown): id is LessonId {
  return LESSON_IDS.some((known) => known === id);
}
