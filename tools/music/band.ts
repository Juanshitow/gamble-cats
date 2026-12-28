/** Quién toca qué en cada parte de la música. Cada instrumento va en su pista, para poder mezclarlos después. */
import {
  bassOf,
  CHASE,
  chordAt,
  clock,
  compOf,
  harmony,
  RUNS,
  RUNS_UP,
  DAWN_SONG,
  SONG,
  VILLAIN_SONG,
  tuneOf,
  type Clock,
} from './score.ts';
import { MUSIC } from '../../src/data/music.ts';
import * as play from './synth.ts';
import { track, type Random, type Track } from './synth.ts';

/** Una pista, qué tan fuerte se tiene que oír (en LUFS) y cuánto eco lleva. */
export interface Stem {
  track: Track;
  level: number;
  room: number;
}
export interface Part {
  stems: Record<string, Stem>;
  seconds: number;
}

const CALM = clock(MUSIC.lounge.bpm, 0.62);
const FAST = clock(MUSIC.chase.bpm, 0.56);
const LEAD_IN = MUSIC.chase.leadIn;
/** Lo que queda sonando después del último golpe. */
const TAIL = 3.2;

const tracks = <K extends string>(seconds: number, ...names: K[]): Record<K, Track> =>
  Object.fromEntries(names.map((n) => [n, track(seconds)])) as Record<K, Track>;

/** Nadie toca clavado al reloj: unos milésimos antes o después. */
const loose = (random: Random, ms: number): number => ((random() - 0.5) * ms) / 500;

// ---- El salón --------------------------------------------------------------------------------------------

export function lounge(random: Random): Part {
  const bars = SONG;
  const time = CALM;
  const seconds = bars.length * time.bar + TAIL;
  const t = tracks(seconds, 'bass', 'piano', 'vibes', 'flute', 'drums');
  const section = (seconds: number): number => Math.floor(seconds / time.bar / 8);

  for (const n of bassOf(time, bars, random))
    play.doubleBass(t.bass, { ...n, at: Math.max(0, n.at + loose(random, 7)) }, random);
  for (const n of compOf(time, bars))
    play.electricPiano(
      t.piano,
      { ...n, at: n.at + 0.004 + loose(random, 5) / 4 },
      -0.34 + n.voice * 0.1,
    );
  // La melodía: el vibráfono, y en el puente la flauta. En la última vuelta van juntos.
  for (const n of tuneOf(time, bars)) {
    const note = { ...n, at: n.at + 0.008 + loose(random, 6) / 3 };
    const part = section(n.at);
    if (part === 2) play.flute(t.flute, note, 0.16, random);
    else play.vibraphone(t.vibes, note, 0.2);
    if (part === 3) play.flute(t.flute, { ...note, force: note.force * 0.5 }, -0.1, random);
  }
  bars.forEach((bar, b) => {
    const part = Math.floor(b / 8);
    const soft = (v: number): number => v * (0.88 + random() * 0.24);
    const hit = (e: number): number => Math.max(0, time.at(b, e) + loose(random, 5));
    // En el puente el vibráfono contesta con el acorde desgranado, cuando la flauta sostiene una nota.
    if (part === 2 && b % 2 === 1)
      chordAt(bar, 4).forEach((pitch, k) =>
        play.vibraphone(
          t.vibes,
          { at: time.at(b, 4 + k), hold: 0.5, pitch: pitch + 12, force: 0.34 },
          0.28,
        ),
      );
    play.kick(t.drums, hit(0), soft(0.42));
    play.kick(t.drums, hit(4), soft(0.32));
    for (const e of [2, 6]) {
      play.brush(t.drums, hit(e), soft(0.75), random);
      play.hat(t.drums, hit(e), soft(0.32), random);
    }
    // El plato entra en la segunda vuelta: al principio alcanza con la escobilla.
    if (part > 0)
      for (const e of [0, 2, 3, 4, 6, 7])
        play.ride(t.drums, hit(e), soft(e % 2 ? 0.2 : e % 4 ? 0.42 : 0.32), random);
    else
      for (const e of [0, 3, 4, 7])
        play.brush(t.drums, hit(e), soft(e % 2 ? 0.2 : 0.28), random, 0.06);
    // Cada ocho compases, un repique que anuncia lo que viene.
    if (b % 8 === 7)
      [5, 6.66, 7].forEach((e, k) => play.snare(t.drums, hit(e), 0.24 + k * 0.06, random));
  });
  const stems = {
    bass: { track: t.bass, level: -20, room: 0.05 },
    piano: { track: t.piano, level: -25, room: 0.22 },
    vibes: { track: t.vibes, level: -19, room: 0.34 },
    flute: { track: t.flute, level: -20, room: 0.4 },
    drums: { track: t.drums, level: -24.5, room: 0.14 },
  };
  return { stems, seconds };
}

// ---- El Frenesí ------------------------------------------------------------------------------------------

/** La entrada: redoble que crece, el xilófono que trepa y un soplido. En el primer golpe explota todo. */
function entrance(drums: Track, wood: Track, air: Track, random: Random): void {
  const step = CALM.beat / 6;
  for (let i = 0; i < 24; i++) play.snare(drums, i * step, 0.1 + 0.75 * (i / 24) ** 1.6, random);
  for (let i = 0; i < 25; i++)
    play.xylophone(
      wood,
      { at: LEAD_IN * (0.5 + i / 50), hold: 0, pitch: 60 + i, force: 0.25 + i / 40 },
      0.3,
    );
  play.rise(air, 0, LEAD_IN, 1, random);
}

/** Los vientos que gritan la frase, y el xilófono que no para de correr. */
function shout(
  time: Clock,
  t: Record<'brass' | 'trumpet' | 'wood', Track>,
  lead: (note: play.Note) => void,
): void {
  CHASE.forEach((bar, b) => {
    const [step, second] = [b % 16, b >= 16];
    const shift = bar.shift ?? 0;
    const start = LEAD_IN + time.at(b, 0);
    const theme = step >= 4 && step < 8;
    for (const n of tuneOf(time, [bar])) {
      const e = bar.tune.find(([x]) => Math.abs(time.at(0, x) - n.at) < 1e-6)?.[0] ?? 0;
      const note = { ...n, at: start + n.at };
      if (theme) {
        lead(note);
        play.xylophone(t.wood, { ...note, pitch: n.pitch + 12, force: 0.55 }, 0.35);
        continue;
      }
      harmony(bar, e, n.pitch).forEach((pitch, k) =>
        play.brass(t.brass, { ...note, pitch, force: k === 0 ? 0.95 : 0.7 }, -0.45 + k * 0.3, 1.5),
      );
    }
    // Mientras va el tema, los vientos pinchan en los huecos.
    if (theme)
      for (const e of [3, 7])
        chordAt(bar, e).forEach((pitch, k) =>
          play.brass(
            t.brass,
            {
              at: LEAD_IN + time.at(b, e),
              hold: 0.07,
              pitch: pitch + (k < 2 ? 12 : 0),
              force: 0.6,
            },
            -0.45 + k * 0.3,
            1.3,
          ),
        );
    // El xilófono contesta al final de la frase; en la segunda vuelta ya no se calla.
    const run =
      step < 4
        ? second || step >= 2
          ? RUNS[step]
          : null
        : step >= 8 && step < 12
          ? RUNS_UP[step - 8]
          : null;
    run?.forEach((pitch, e) =>
      play.xylophone(
        t.wood,
        { at: LEAD_IN + time.at(b, e), hold: 0, pitch: pitch + shift, force: e % 2 ? 0.45 : 0.65 },
        0.35,
      ),
    );
    if (step === 15)
      for (let i = 0; i < 16; i++)
        play.xylophone(
          t.wood,
          { at: LEAD_IN + time.at(b, i / 2), hold: 0, pitch: 72 + i + shift, force: 0.4 + i / 40 },
          0.35,
        );
  });
}

/** Persecución: una banda de swing tocando lo más rápido que puede, con el tema de siempre metido en el medio. */
export function chase(random: Random): Part {
  const time = FAST;
  const seconds = LEAD_IN + CHASE.length * time.bar + TAIL;
  const t = tracks(seconds, 'bass', 'piano', 'brass', 'trumpet', 'wood', 'drums', 'air');
  entrance(t.drums, t.wood, t.air, random);
  shout(time, t, (note) => play.brass(t.trumpet, { ...note, force: 0.95 }, 0, 1.8));
  for (const n of bassOf(time, CHASE, random, 0.3))
    play.doubleBass(t.bass, { ...n, at: n.at + LEAD_IN, force: 1 }, random);

  CHASE.forEach((bar, b) => {
    const [step, second] = [b % 16, b >= 16];
    const hit = (e: number): number => LEAD_IN + time.at(b, e) + loose(random, 3);
    for (const e of second ? [2, 3, 6, 7] : [2, 6])
      chordAt(bar, e).forEach((pitch, k) =>
        play.electricPiano(
          t.piano,
          { at: hit(e), hold: 0.07, pitch: pitch + 12, force: 0.7 },
          -0.4 + k * 0.1,
        ),
      );
    if (step % 8 === 0) play.crash(t.drums, hit(0), 0.8, random);
    for (const e of [0, 2, 4, 6]) play.kick(t.drums, hit(e), 0.75);
    if (step === 15) {
      for (let i = 0; i < 16; i++) play.snare(t.drums, hit(i / 2), 0.25 + 0.6 * (i / 16), random);
      return;
    }
    for (const e of [2, 6]) play.snare(t.drums, hit(e), 0.85, random);
    for (const e of [1, 3, 5, 7]) if (random() < 0.4) play.snare(t.drums, hit(e), 0.2, random);
    for (const e of [0, 2, 3, 4, 6, 7]) play.ride(t.drums, hit(e), e % 2 ? 0.35 : 0.6, random);
    // Los tambores empujan la frase y la escalera.
    if (step < 4 || step >= 8)
      for (const [e, pitch] of [
        [0, 92],
        [1, 92],
        [3, 124],
        [4, 92],
        [6, 124],
        [7, 104],
      ] as const)
        play.tom(t.drums, hit(e), e % 3 ? 0.4 : 0.62, pitch, pitch > 100 ? 0.4 : -0.35);
  });
  const stems = {
    bass: { track: t.bass, level: -19.5, room: 0.03 },
    piano: { track: t.piano, level: -25, room: 0.12 },
    brass: { track: t.brass, level: -18, room: 0.16 },
    trumpet: { track: t.trumpet, level: -17, room: 0.2 },
    wood: { track: t.wood, level: -21.5, room: 0.14 },
    drums: { track: t.drums, level: -18.5, room: 0.08 },
    air: { track: t.air, level: -24, room: 0.2 },
  };
  return { stems, seconds };
}

// ---- La historia -----------------------------------------------------------------------------------------

/** El Barón Zarpas: el bajo en puntas de pie, un trombón tapado y un latido. */
export function baron(random: Random): Part {
  const time = clock(MUSIC.baron.bpm, 0.6);
  const seconds = VILLAIN_SONG.length * time.bar + TAIL;
  const t = tracks(seconds, 'bass', 'horn', 'vibes', 'piano', 'drums');
  for (const n of bassOf(time, VILLAIN_SONG, random, 0))
    play.doubleBass(t.bass, { ...n, hold: n.hold * 0.7 }, random);
  for (const n of tuneOf(time, VILLAIN_SONG)) {
    // La segunda vuelta la repite el vibráfono, más arriba, como un eco que se burla.
    if (n.at < 8 * time.bar) play.brass(t.horn, { ...n, pitch: n.pitch - 12 }, -0.1, 0.4);
    else {
      play.vibraphone(t.vibes, { ...n, pitch: n.pitch + 12, force: 0.75 }, 0.25);
      play.brass(t.horn, { ...n, pitch: n.pitch - 12, force: 0.5 }, -0.3, 0.3);
    }
  }
  VILLAIN_SONG.forEach((bar, b) => {
    chordAt(bar, 0).forEach((pitch, k) => {
      const note = { at: time.at(b, 1) + k * 0.05, hold: time.bar * 0.6, pitch, force: 0.42 };
      play.electricPiano(t.piano, note, -0.4 + k * 0.25);
    });
    for (const [e, force] of [
      [0, 0.8],
      [0.6, 0.45],
    ] as const)
      play.kick(t.drums, time.at(b, e), force);
    for (const e of [2, 6]) play.brush(t.drums, time.at(b, e), 0.5, random, 0.2);
    if (b % 4 === 3) for (const e of [5, 6, 7]) play.hat(t.drums, time.at(b, e), 0.3, random);
  });
  const stems = {
    bass: { track: t.bass, level: -18.5, room: 0.1 },
    horn: { track: t.horn, level: -20.5, room: 0.35 },
    vibes: { track: t.vibes, level: -22, room: 0.5 },
    piano: { track: t.piano, level: -25.5, room: 0.4 },
    drums: { track: t.drums, level: -26, room: 0.25 },
  };
  return { stems, seconds };
}

/** La mañana: la flauta y el vibráfono juntos, con cuerdas por detrás. */
export function dawn(random: Random): Part {
  const time = clock(MUSIC.dawn.bpm, 0.6);
  const seconds = DAWN_SONG.length * time.bar + TAIL;
  const t = tracks(seconds, 'bass', 'piano', 'strings', 'vibes', 'flute', 'drums');
  for (const n of bassOf(time, DAWN_SONG, random, 0)) play.doubleBass(t.bass, n, random);
  for (const n of tuneOf(time, DAWN_SONG)) {
    const high = n.at >= 8 * time.bar;
    play.vibraphone(t.vibes, { ...n, force: high ? 0.55 : 0.8 }, 0.22);
    if (high) play.flute(t.flute, n, -0.12, random);
    else play.flute(t.flute, { ...n, pitch: n.pitch - 12, force: 0.4 }, -0.2, random);
  }
  DAWN_SONG.forEach((bar, b) => {
    // El piano desgrana el acorde de abajo hacia arriba y vuelve, como quien se despereza.
    [0, 1, 2, 3, 3, 2, 1, 2].forEach((k, e) => {
      const pitch = chordAt(bar, e)[k] ?? 60;
      const force = e % 4 === 0 ? 0.55 : 0.4;
      play.electricPiano(
        t.piano,
        { at: time.at(b, e), hold: time.beat * 0.9, pitch, force },
        -0.35 + k * 0.12,
      );
    });
    const halves = bar.chords[1] ? [0, 4] : [0];
    for (const e of halves)
      chordAt(bar, e).forEach((pitch, k) => {
        const hold = time.bar / halves.length - 0.15;
        play.strings(
          t.strings,
          { at: time.at(b, e), hold, pitch: pitch + (k === 0 ? 12 : 0), force: 0.6 },
          -0.6 + k * 0.4,
        );
      });
    for (const e of [2, 6]) play.brush(t.drums, time.at(b, e), 0.55, random);
    for (const e of b >= 8 ? [0, 2, 3, 4, 6, 7] : [0, 4])
      play.ride(t.drums, time.at(b, e), e % 2 ? 0.14 : 0.26, random);
    play.kick(t.drums, time.at(b, 0), 0.35);
  });
  const stems = {
    bass: { track: t.bass, level: -21, room: 0.06 },
    piano: { track: t.piano, level: -24, room: 0.3 },
    strings: { track: t.strings, level: -25, room: 0.4 },
    vibes: { track: t.vibes, level: -20, room: 0.36 },
    flute: { track: t.flute, level: -20.5, room: 0.42 },
    drums: { track: t.drums, level: -28, room: 0.16 },
  };
  return { stems, seconds };
}
