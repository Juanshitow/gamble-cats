/**
 * La partitura de la música del casino, en do menor. El salón es una canción de 32 compases con la forma AABA del jazz (una
 * idea, la misma con otro final, un respiro distinto y la idea otra vez). El Frenesí es una persecución hecha con pedazos de
 * esa misma idea, al doble de velocidad. Son solo notas: qué instrumento las toca lo decide `band.ts`.
 */
import type { Note, Random } from './synth.ts';

/** El reloj de una parte: convierte compases y corcheas en segundos. */
export interface Clock {
  beat: number;
  bar: number;
  at(bar: number, eighth: number): number;
}

/**
 * `swing` es qué tan tarde llega la segunda mitad de cada pulso. Con 0,5 sería una marcha; con 0,62 camina como un gato. En lo
 * rápido va más parejo, que es como lo tocan los músicos.
 */
export function clock(bpm: number, swing: number): Clock {
  const beat = 60 / bpm;
  return {
    beat,
    bar: beat * 4,
    at(bar, eighth) {
      const whole = Math.floor(eighth / 2);
      const inside = eighth - whole * 2;
      const part = inside < 1 ? inside * swing : swing + (inside - 1) * (1 - swing);
      return (bar * 4 + whole + part) * beat;
    },
  };
}

/** Los acordes, ya acomodados para que cada dedo se mueva lo menos posible al cambiar. La raíz la toca el bajo. */
const CHORDS = {
  Cm6: [57, 62, 63, 67],
  Fm7: [56, 60, 63, 67],
  Bb13: [56, 60, 62, 67],
  Ebmaj7: [55, 58, 62, 65],
  Abmaj7: [55, 58, 60, 63],
  Dm7b5: [53, 56, 60, 62],
  G7b9: [53, 56, 59, 63],
  Am7b5: [55, 57, 60, 63],
  D7b9: [54, 57, 60, 63],
  Gm7: [53, 55, 58, 62],
  Cm7: [58, 60, 63, 67],
  C7b9: [55, 58, 61, 64],
  CmMaj7: [59, 62, 63, 67],
  Gbdim: [57, 60, 63, 66],
} as const;
type Chord = keyof typeof CHORDS;

/** Una nota de la melodía: corchea en la que empieza, altura y cuántas corcheas dura. */
type Step = readonly [eighth: number, pitch: number, length: number];

export interface Bar {
  /** Un acorde, o dos si cambia a la mitad. */
  chords: readonly [Chord, Chord?];
  /** Una nota de bajo por pulso: así se arma un bajo que "camina". Con 0, la anterior sigue sonando. */
  bass: readonly [number, number, number, number];
  tune: readonly Step[];
  /** Semitonos que sube todo el compás. */
  shift?: number;
}

// prettier-ignore
const HEAD: readonly Bar[] = [
  { chords: ['Cm6'], bass: [36, 39, 43, 45], tune: [[0, 67, 1], [1, 72, 1.5], [3, 75, 1], [4, 74, 3]] },
  { chords: ['Cm6'], bass: [48, 43, 39, 40], tune: [[1, 72, 1], [2, 69, 1], [4, 67, 3]] },
  { chords: ['Fm7'], bass: [41, 44, 48, 47], tune: [[0, 68, 1], [1, 72, 1.5], [3, 75, 1], [4, 79, 3]] },
  { chords: ['Bb13'], bass: [46, 44, 41, 38], tune: [[1, 77, 1], [2, 74, 1], [3, 70, 1.5], [5, 72, 2.5]] },
];
// prettier-ignore
const ASK: readonly Bar[] = [
  { chords: ['Ebmaj7'], bass: [39, 43, 46, 45], tune: [[0, 74, 2.5], [3, 70, 1], [4, 67, 3]] },
  { chords: ['Abmaj7'], bass: [44, 48, 43, 39], tune: [[1, 67, 1], [2, 72, 1], [3, 75, 1.5], [5, 74, 2]] },
  { chords: ['Dm7b5'], bass: [38, 48, 44, 42], tune: [[0, 72, 1], [1, 74, 1], [2, 77, 1.5], [4, 80, 1.5], [6, 77, 1.5]] },
  { chords: ['G7b9'], bass: [43, 41, 38, 35], tune: [[0, 75, 1], [1, 74, 1.5], [3, 71, 1], [4, 67, 2.5]] },
];
// prettier-ignore
const ANSWER: readonly Bar[] = [
  { chords: ['Ebmaj7'], bass: [39, 36, 34, 33], tune: [[0, 74, 1], [1, 75, 1], [2, 77, 1.5], [4, 79, 3]] },
  { chords: ['Abmaj7'], bass: [32, 36, 39, 37], tune: [[1, 75, 1.5], [3, 72, 1], [4, 67, 3]] },
  { chords: ['Dm7b5', 'G7b9'], bass: [38, 32, 31, 35], tune: [[0, 65, 1], [1, 68, 1], [2, 72, 1], [3, 74, 1.5], [5, 71, 2]] },
  { chords: ['Cm6'], bass: [36, 43, 39, 40], tune: [[0, 72, 2.5], [5, 75, 0.5], [6, 72, 0.6]] },
];
// prettier-ignore
const BRIDGE: readonly Bar[] = [
  { chords: ['Fm7'], bass: [41, 43, 44, 45], tune: [[0, 72, 5.5], [6, 74, 2]] },
  { chords: ['Bb13'], bass: [46, 41, 38, 40], tune: [[0, 74, 3], [3, 77, 1], [4, 79, 4]] },
  { chords: ['Ebmaj7'], bass: [39, 43, 46, 47], tune: [[0, 79, 3], [3, 77, 1], [4, 74, 2.5], [7, 70, 1]] },
  { chords: ['Ebmaj7'], bass: [48, 46, 43, 44], tune: [[0, 72, 2], [2, 70, 4.5]] },
  { chords: ['Am7b5'], bass: [45, 43, 39, 37], tune: [[0, 69, 1], [1, 72, 1], [2, 75, 1], [3, 79, 4.5]] },
  { chords: ['D7b9'], bass: [38, 42, 45, 42], tune: [[0, 78, 3], [3, 75, 1], [4, 74, 2], [6, 72, 2]] },
  { chords: ['Gm7'], bass: [43, 41, 38, 32], tune: [[0, 70, 3], [3, 74, 1], [4, 77, 4]] },
  { chords: ['G7b9'], bass: [31, 35, 38, 37], tune: [[0, 77, 1], [1, 75, 1], [2, 74, 1], [3, 71, 1], [4, 68, 1], [5, 67, 2]] },
];
/** El último compás deja la puerta abierta para volver a empezar. */
const BACK: Bar = {
  chords: ['Cm6', 'G7b9'],
  bass: [36, 32, 31, 35],
  tune: [
    [0, 72, 2.5],
    [5, 75, 0.5],
    [6, 72, 0.6],
  ],
};

export const SONG: readonly Bar[] = [
  ...HEAD,
  ...ASK,
  ...HEAD,
  ...ANSWER,
  ...BRIDGE,
  ...HEAD,
  ...ANSWER.slice(0, 3),
  BACK,
];

// ---- El Frenesí --------------------------------------------------------------------------------------------

/** Los vientos gritan una frase corta, siempre a contratiempo. */
// prettier-ignore
const RIFF: readonly Bar[] = [
  { chords: ['Cm6'], bass: [36, 43, 39, 43], tune: [[1, 67, 0.6], [2, 72, 0.6], [3, 75, 1.6], [6, 74, 0.6], [7, 72, 0.6]] },
  { chords: ['Cm6'], bass: [36, 43, 45, 43], tune: [[1, 67, 0.6], [2, 72, 0.6], [3, 75, 1.2], [5, 77, 0.6], [6, 78, 0.6], [7, 79, 1.6]] },
];
// prettier-ignore
const RIFF_DOWN: readonly Bar[] = [
  { chords: ['Cm6'], bass: [48, 46, 45, 44], tune: [[2, 79, 1.4], [5, 78, 0.6], [6, 77, 0.6], [7, 75, 0.6]] },
  { chords: ['G7b9'], bass: [43, 41, 38, 35], tune: [[0, 74, 0.7], [3, 71, 0.7], [6, 67, 1.4]] },
];
/** La misma frase, cuatro notas más arriba: como en un blues. */
// prettier-ignore
const RIFF_UP: readonly Bar[] = [
  { chords: ['Fm7'], bass: [41, 48, 44, 48], tune: [[1, 72, 0.6], [2, 77, 0.6], [3, 80, 1.6], [6, 79, 0.6], [7, 77, 0.6]] },
  { chords: ['Fm7'], bass: [41, 44, 45, 46], tune: [[1, 72, 0.6], [2, 77, 0.6], [3, 80, 1.2], [5, 79, 0.6], [6, 77, 0.6], [7, 75, 0.8]] },
];
/** La escalera: cada golpe más alto que el anterior, hasta que algo tiene que pasar. */
// prettier-ignore
const CLIMB: readonly Bar[] = [
  { chords: ['Abmaj7'], bass: [44, 44, 43, 44], tune: [[0, 72, 0.7], [3, 72, 0.7], [6, 75, 1.2]] },
  { chords: ['Bb13'], bass: [46, 46, 45, 46], tune: [[0, 74, 0.7], [3, 74, 0.7], [6, 77, 1.2]] },
  { chords: ['Am7b5', 'D7b9'], bass: [45, 45, 38, 42], tune: [[0, 75, 0.7], [2, 76, 0.7], [4, 77, 0.7], [6, 78, 0.9]] },
  { chords: ['G7b9'], bass: [43, 43, 43, 43], tune: [[0, 79, 6.5]] },
];
const CHASE_ROUND: readonly Bar[] = [...RIFF, ...RIFF_DOWN, ...HEAD, ...RIFF, ...RIFF_UP, ...CLIMB];
/**
 * Dos vueltas, la segunda un tono más arriba. El último compás de cada una ya está en el tono de la que sigue: es el que tira
 * hacia ella, y así la canción también puede volver a empezar.
 */
export const CHASE: readonly Bar[] = [0, 2].flatMap((shift) =>
  CHASE_ROUND.map((bar, b) => ({ ...bar, shift: b === 15 ? 2 - shift : shift })),
);

/** Corcheas sin parar, para el xilófono: una corrida por cada compás de la frase. */
// prettier-ignore
export const RUNS: readonly (readonly number[])[] = [
  [84, 83, 84, 87, 86, 84, 83, 84], [79, 80, 79, 75, 74, 75, 79, 84],
  [87, 86, 84, 83, 84, 79, 75, 72], [74, 77, 80, 83, 86, 83, 80, 77],
];
/** Lo mismo, cuando la frase está arriba. */
// prettier-ignore
export const RUNS_UP: readonly (readonly number[])[] = [
  [84, 83, 84, 87, 86, 84, 83, 84], [79, 80, 79, 75, 74, 75, 79, 84],
  [84, 80, 77, 80, 84, 87, 84, 80], [89, 87, 84, 80, 77, 80, 84, 87],
];

// ---- La historia -------------------------------------------------------------------------------------------

/** El Barón: el bajo en puntas de pie, y una frase que siempre cae en la nota que no queda bien. */
// prettier-ignore
const VILLAIN: readonly Bar[] = [
  { chords: ['CmMaj7'], bass: [36, 36, 39, 42], tune: [[0, 60, 2.6], [3, 63, 0.8], [4, 66, 3.4]] },
  { chords: ['Gbdim'], bass: [41, 40, 39, 38], tune: [[1, 65, 0.8], [2, 64, 0.8], [3, 63, 0.8], [4, 62, 3]] },
  { chords: ['CmMaj7'], bass: [36, 36, 39, 42], tune: [[0, 60, 2.6], [3, 63, 0.8], [4, 68, 3.4]] },
  { chords: ['G7b9'], bass: [44, 43, 42, 43], tune: [[1, 67, 0.8], [2, 66, 0.8], [3, 65, 0.8], [4, 67, 3]] },
];
// prettier-ignore
const VILLAIN_LOW: readonly Bar[] = [
  { chords: ['Abmaj7'], bass: [32, 32, 36, 38], tune: [[0, 72, 3], [4, 70, 0.9], [5, 68, 0.9], [6, 67, 1.6]] },
  { chords: ['G7b9'], bass: [31, 31, 35, 38], tune: [[0, 65, 3], [4, 68, 0.9], [5, 67, 0.9], [6, 65, 1.5]] },
  { chords: ['Cm6'], bass: [36, 35, 34, 33], tune: [[0, 63, 3], [4, 62, 1.5], [6, 60, 1.5]] },
  { chords: ['G7b9'], bass: [32, 32, 31, 31], tune: [[0, 59, 6]] },
];
export const VILLAIN_SONG: readonly Bar[] = [
  ...VILLAIN,
  ...VILLAIN_LOW,
  ...VILLAIN,
  ...VILLAIN_LOW,
];

/** La mañana: el tema del salón en mi bemol mayor. Son las mismas notas de lugar, pero ya no hay nada que esconder. */
// prettier-ignore
export const DAWN_SONG: readonly Bar[] = [
  { chords: ['Ebmaj7'], bass: [39, 0, 46, 0], tune: [[0, 70, 1], [1, 75, 1.5], [3, 79, 1], [4, 77, 3.5]] },
  { chords: ['Cm7'], bass: [36, 0, 43, 0], tune: [[1, 75, 1], [2, 72, 1], [4, 70, 3.5]] },
  { chords: ['Fm7'], bass: [41, 0, 36, 0], tune: [[0, 72, 1], [1, 75, 1.5], [3, 80, 1], [4, 79, 3.5]] },
  { chords: ['Bb13'], bass: [34, 0, 41, 38], tune: [[1, 77, 1], [2, 74, 1], [3, 72, 1], [4, 74, 3.5]] },
  { chords: ['Ebmaj7'], bass: [39, 0, 46, 0], tune: [[0, 75, 2.5], [3, 79, 1], [4, 82, 3.5]] },
  { chords: ['Abmaj7'], bass: [44, 0, 39, 0], tune: [[1, 80, 1], [2, 79, 1], [3, 75, 1], [4, 72, 3.5]] },
  { chords: ['Fm7', 'Bb13'], bass: [41, 0, 34, 0], tune: [[0, 72, 1], [1, 74, 1], [2, 75, 1.5], [4, 77, 1], [5, 74, 2.5]] },
  { chords: ['Ebmaj7'], bass: [39, 0, 46, 43], tune: [[0, 75, 6]] },
  { chords: ['Abmaj7'], bass: [44, 0, 39, 0], tune: [[0, 84, 3], [3, 82, 1], [4, 79, 3.5]] },
  { chords: ['Gm7'], bass: [43, 0, 38, 0], tune: [[0, 82, 3], [3, 79, 1], [4, 77, 3.5]] },
  { chords: ['Fm7'], bass: [41, 0, 36, 0], tune: [[0, 80, 3], [3, 79, 1], [4, 75, 2], [6, 72, 1.5]] },
  { chords: ['Ebmaj7'], bass: [39, 0, 46, 0], tune: [[0, 74, 2.5], [3, 70, 1], [4, 70, 3.5]] },
  { chords: ['Abmaj7'], bass: [44, 0, 39, 0], tune: [[1, 72, 1], [2, 75, 1], [3, 79, 1.5], [5, 80, 2.5]] },
  { chords: ['Am7b5'], bass: [45, 0, 39, 0], tune: [[0, 79, 1], [1, 75, 1], [2, 72, 1.5], [4, 75, 3.5]] },
  { chords: ['Gm7', 'C7b9'], bass: [43, 0, 36, 0], tune: [[0, 74, 2.5], [3, 77, 1], [4, 76, 1.5], [6, 79, 1.5]] },
  { chords: ['Fm7', 'Bb13'], bass: [41, 0, 34, 38], tune: [[0, 80, 2], [2, 77, 1], [3, 75, 1], [4, 74, 3]] },
];

/** Golpes del piano en cada compás: corchea y cuánto dura. Deja huecos, para que la melodía respire. */
const COMPS: readonly (readonly (readonly [number, number])[])[] = [
  [
    [0, 2.6],
    [3, 0.8],
  ],
  [
    [3, 0.8],
    [6, 1.4],
  ],
  [
    [0, 2.6],
    [5, 1.6],
  ],
  [
    [1, 0.7],
    [4, 2.8],
  ],
];

export function chordAt(bar: Bar, eighth: number): number[] {
  const chord = CHORDS[eighth >= 4 && bar.chords[1] ? bar.chords[1] : bar.chords[0]];
  return chord.map((pitch) => pitch + (bar.shift ?? 0));
}

/** Un golpe de vientos: la nota de arriba y, colgando de ella, tres del acorde. */
export function harmony(bar: Bar, eighth: number, top: number): number[] {
  const classes = chordAt(bar, eighth).map((p) => p % 12);
  const out = [top];
  for (let p = top - 3; out.length < 4 && p > top - 20; p--)
    if (classes.includes(p % 12) && (out.at(-1) ?? 0) - p > 1) out.push(p);
  return out;
}

export function tuneOf(time: Clock, bars: readonly Bar[]): Note[] {
  return bars.flatMap((bar, b) =>
    bar.tune.map(([e, pitch, length]) => ({
      at: time.at(b, e),
      hold: length * time.beat * 0.475,
      pitch: pitch + (bar.shift ?? 0),
      // Los pulsos fuertes y las notas largas mandan.
      force: 0.72 + (e % 4 === 0 ? 0.12 : 0) + (length > 2 ? 0.1 : 0),
    })),
  );
}

/** `skip`: cada cuánto repite la nota justo antes del pulso siguiente, como hacen los contrabajistas. */
export function bassOf(time: Clock, bars: readonly Bar[], random: Random, skip = 0.16): Note[] {
  return bars.flatMap((bar, b) =>
    bar.bass.flatMap((low, beat): Note[] => {
      if (low === 0) return [];
      const pitch = low + (bar.shift ?? 0);
      const rests = bar.bass[beat + 1] === 0 ? 1 : 0;
      const force = beat % 2 === 0 ? 0.9 : 0.82;
      const note = { at: time.at(b, beat * 2), hold: time.beat * (0.93 + rests), pitch, force };
      if (beat === 3 || rests || random() > skip) return [note];
      return [
        { ...note, hold: time.beat * 0.55 },
        { at: time.at(b, beat * 2 + 1), hold: time.beat * 0.3, pitch, force: 0.5 },
      ];
    }),
  );
}

/** El acompañamiento: los acordes, con cada nota apenas después de la otra. */
export function compOf(time: Clock, bars: readonly Bar[]): (Note & { voice: number })[] {
  return bars.flatMap((bar, b) =>
    (COMPS[(b * 3 + (b >> 2)) % COMPS.length] ?? []).flatMap(([e, length]) =>
      chordAt(bar, e).map((pitch, voice) => ({
        at: time.at(b, e) + voice * 0.006,
        hold: (length * time.beat) / 2,
        pitch,
        voice,
        force: (e === 0 ? 0.62 : 0.54) - voice * 0.03,
      })),
    ),
  );
}
