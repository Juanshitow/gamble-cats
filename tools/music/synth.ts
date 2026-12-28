/**
 * Los instrumentos de la música, hechos con cuentas: cada uno escribe sus notas en una pista estéreo. No usa grabaciones de
 * nadie, así que la música es del juego y no depende de ninguna licencia.
 */
export const RATE = 48000;

export interface Track {
  left: Float32Array;
  right: Float32Array;
}

export interface Note {
  /** Segundos desde el comienzo de la canción. */
  at: number;
  /** Cuánto dura, en segundos. */
  hold: number;
  /** Nota MIDI: 60 es el do central y cada semitono suma uno. */
  pitch: number;
  /** Con qué fuerza se toca (0 a 1). */
  force: number;
}

export type Random = () => number;

const TAU = Math.PI * 2;

export function track(seconds: number): Track {
  const n = Math.ceil(seconds * RATE);
  return { left: new Float32Array(n), right: new Float32Array(n) };
}

export const hertz = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

/** Filtro de dos polos (las fórmulas de siempre de R. Bristow-Johnson). */
export class Filter {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;

  private readonly kind: 'low' | 'high' | 'band';
  private readonly q: number;

  constructor(kind: 'low' | 'high' | 'band', freq: number, q = 0.707) {
    this.kind = kind;
    this.q = q;
    this.tune(freq);
  }

  tune(freq: number): void {
    const w = (TAU * Math.min(freq, RATE * 0.45)) / RATE;
    const [cos, alpha] = [Math.cos(w), Math.sin(w) / (2 * this.q)];
    const a0 = 1 + alpha;
    const [b0, b1] =
      this.kind === 'low'
        ? [(1 - cos) / 2, 1 - cos]
        : this.kind === 'high'
          ? [(1 + cos) / 2, -(1 + cos)]
          : [alpha, 0];
    const b2 = this.kind === 'band' ? -alpha : b0;
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  run(x: number): number {
    const y =
      this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/**
 * Recorre las muestras de una nota: le da el tiempo desde que empieza y suma lo que devuelve. `pan` va de -1 (izquierda) a
 * 1 (derecha).
 */
function play(t: Track, at: number, seconds: number, pan: number, voice: (s: number) => number) {
  const start = Math.round(at * RATE);
  const n = Math.min(Math.round(seconds * RATE), t.left.length - start);
  const l = Math.cos(((pan + 1) * Math.PI) / 4);
  const r = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < n; i++) {
    const v = voice(i / RATE);
    t.left[start + i] = (t.left[start + i] ?? 0) + v * l;
    t.right[start + i] = (t.right[start + i] ?? 0) + v * r;
  }
}

/** Sube rápido al empezar y se apaga suave cuando se suelta, para que no haga "clic". */
const gate = (s: number, hold: number, attack: number, release: number): number =>
  Math.min(1, s / attack) * (s < hold ? 1 : Math.exp(-(s - hold) / release));

// ---- La banda del salón ----------------------------------------------------------------------------------

/** Contrabajo pellizcado: muchos armónicos que se apagan a distinto ritmo, y el dedo que roza la cuerda. */
export function doubleBass(t: Track, note: Note, random: Random): void {
  const f = hertz(note.pitch);
  const parts = [1, 0.72, 0.46, 0.26, 0.15, 0.1, 0.06, 0.04];
  const finger = new Filter('band', 700, 0.8);
  let turn = 0;
  play(t, note.at, note.hold + 0.25, 0, (s) => {
    // La cuerda arranca un pelo más aguda y baja: es lo que le da el "tuum".
    turn += (f * (1 + 0.018 * Math.exp(-s / 0.022))) / RATE;
    let v = 0;
    parts.forEach((amp, k) => {
      v += amp * Math.exp((-s * (0.9 + k * 0.85)) / 0.9) * Math.sin(TAU * turn * (k + 1));
    });
    const touch = finger.run(random() * 2 - 1) * Math.exp(-s / 0.012) * 1.3;
    return Math.tanh((v * 0.7 + touch) * 1.2) * gate(s, note.hold, 0.005, 0.045) * note.force;
  });
}

/** Piano eléctrico: una onda que hace vibrar a otra (síntesis FM), con su campanita al principio. */
export function electricPiano(t: Track, note: Note, pan: number): void {
  const f = hertz(note.pitch);
  const life = 1.5 * 2 ** ((60 - note.pitch) / 30);
  play(t, note.at, note.hold + 0.5, pan, (s) => {
    const body = Math.sin(
      TAU * f * s + (0.35 + 1.1 * note.force) * Math.exp(-s / 0.35) * Math.sin(TAU * f * s),
    );
    const bell = 0.16 * note.force * Math.exp(-s / 0.09) * Math.sin(TAU * f * 14 * s);
    const sway = 1 - 0.16 * (1 + Math.sin(TAU * 4.6 * (note.at + s))) * 0.5;
    return (
      (body + bell) * sway * Math.exp(-s / life) * gate(s, note.hold, 0.004, 0.09) * note.force
    );
  });
}

/** Vibráfono: barras de metal con su nota, dos octavas más arriba y el golpe de la baqueta. */
export function vibraphone(t: Track, note: Note, pan: number): void {
  const f = hertz(note.pitch);
  const life = 1.7 * 2 ** ((72 - note.pitch) / 24);
  play(t, note.at, note.hold + 0.9, pan, (s) => {
    const bar =
      Math.sin(TAU * f * s) * Math.exp(-s / life) +
      0.2 * note.force * Math.sin(TAU * f * 3.98 * s) * Math.exp(-s / 0.38) +
      0.1 * note.force * Math.sin(TAU * f * 9.9 * s) * Math.exp(-s / 0.045);
    // Las paletas que giran debajo de las barras le dan el temblor.
    const fan = 1 - 0.13 * (1 + Math.sin(TAU * 5.1 * (note.at + s)));
    return bar * fan * gate(s, note.hold, 0.002, 0.22) * note.force;
  });
}

/** Flauta suave: casi una onda pura, con aire y un vibrato que aparece recién cuando la nota se queda. */
export function flute(t: Track, note: Note, pan: number, random: Random): void {
  const f = hertz(note.pitch);
  const air = new Filter('band', f * 2, 1.5);
  let turn = 0;
  play(t, note.at, note.hold + 0.25, pan, (s) => {
    const late = Math.min(1, Math.max(0, (s - 0.18) / 0.35));
    turn += (f * (1 + 0.0065 * late * Math.sin(TAU * 5.3 * s))) / RATE;
    const tone =
      Math.sin(TAU * turn) + 0.24 * Math.sin(TAU * 2 * turn) + 0.09 * Math.sin(TAU * 3 * turn);
    const breath = air.run(random() * 2 - 1) * (0.05 + 0.35 * Math.exp(-s / 0.05));
    return (tone + breath) * gate(s, note.hold, 0.045, 0.07) * note.force;
  });
}

/** Vientos del Frenesí: tres trompetas desafinadas apenas, que abren y cierran con cada golpe. */
export function brass(t: Track, note: Note, pan: number, bright = 1): void {
  const f = hertz(note.pitch);
  const mute = new Filter('low', 800, 0.9);
  const turns = [0.1, 0.43, 0.77];
  let i = 0;
  play(t, note.at, note.hold + 0.2, pan, (s) => {
    let v = 0;
    [0.996, 1, 1.0045].forEach((off, k) => {
      const step = (f * off * (1 - 0.012 * Math.exp(-s / 0.03))) / RATE;
      const p = ((turns[k] ?? 0) + step) % 1;
      turns[k] = p;
      // Una sierra con el salto redondeado: si no, chilla.
      const edge = p < step ? p / step : p > 1 - step ? (p - 1) / step : 0;
      const round =
        p < step ? 2 * edge - edge * edge - 1 : p > 1 - step ? edge * edge + 2 * edge + 1 : 0;
      v += 2 * p - 1 - round;
    });
    if (i++ % 16 === 0)
      mute.tune(500 + 3200 * bright * note.force * Math.min(1, s / 0.02) * Math.exp(-s / 0.22));
    return Math.tanh(mute.run(v) * 0.45 * bright) * gate(s, note.hold, 0.01, 0.045) * note.force;
  });
}

// ---- Batería ---------------------------------------------------------------------------------------------

/** Un golpe se calcula una sola vez en varias tomas, y después se copian: es siempre el mismo platillo. */
const takes = new Map<string, Float32Array[]>();

function hit(
  t: Track,
  id: string,
  at: number,
  force: number,
  pan: number,
  random: Random,
  seconds: number,
  make: () => (s: number) => number,
): void {
  let list = takes.get(id);
  if (!list) {
    list = Array.from({ length: 5 }, () => {
      const voice = make();
      return Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => voice(i / RATE));
    });
    takes.set(id, list);
  }
  const take = list[Math.floor(random() * list.length)] ?? new Float32Array();
  let i = 0;
  play(t, at, seconds, pan, () => (take[i++] ?? 0) * force);
}

/** Un platillo es un montón de tonos que no hacen acorde, tantos que no se distingue ninguno. */
const METAL = Array.from({ length: 34 }, (_, k) => 2700 * 1.0437 ** (k + 0.45 * Math.sin(k * 7.3)));

export function ride(t: Track, at: number, force: number, random: Random): void {
  hit(t, 'ride', at, force, 0.35, random, 0.9, () => {
    const air = new Filter('high', 6500);
    const phases = METAL.map(() => random());
    return (s) => {
      let v = 0;
      METAL.forEach((f, k) => {
        v += Math.sin(TAU * (f * s + (phases[k] ?? 0))) * Math.exp(-s / (0.2 - k * 0.003));
      });
      const stick = air.run(random() * 2 - 1);
      return v * 0.045 + stick * (0.55 * Math.exp(-s / 0.012) + 0.14 * Math.exp(-s / 0.2));
    };
  });
}

export function hat(t: Track, at: number, force: number, random: Random): void {
  hit(t, 'hat', at, force, -0.3, random, 0.16, () => {
    const air = new Filter('high', 7200);
    return (s) => air.run(random() * 2 - 1) * Math.exp(-s / 0.026);
  });
}

/** La escobilla: roza el parche en vez de pegarle. */
export function brush(t: Track, at: number, force: number, random: Random, length = 0.13): void {
  hit(t, `brush${length}`, at, force, -0.12, random, length * 5, () => {
    const skin = new Filter('band', 3400, 0.55);
    return (s) => skin.run(random() * 2 - 1) * Math.min(1, s / 0.022) * Math.exp(-s / length);
  });
}

export function kick(t: Track, at: number, force: number): void {
  let turn = 0;
  play(t, at, 0.32, 0, (s) => {
    turn += (48 + 62 * Math.exp(-s / 0.028)) / RATE;
    return Math.sin(TAU * turn) * Math.min(1, s / 0.002) * Math.exp(-s / 0.1) * force;
  });
}

export function snare(t: Track, at: number, force: number, random: Random): void {
  const wires = new Filter('band', 4200, 0.5);
  play(t, at, 0.3, -0.1, (s) => {
    const skin = Math.sin(TAU * (185 * s + 1.1 * (1 - Math.exp(-s / 0.02)))) * Math.exp(-s / 0.05);
    return (skin * 0.5 + wires.run(random() * 2 - 1) * Math.exp(-s / 0.085)) * force;
  });
}

// ---- El Frenesí y la historia -----------------------------------------------------------------------

/** Xilófono: madera seca, casi sin cola. Aguanta corridas rapidísimas sin embarrarse. */
export function xylophone(t: Track, note: Note, pan: number): void {
  const f = hertz(note.pitch);
  play(t, note.at, 0.34, pan, (s) => {
    const wood =
      Math.sin(TAU * f * s) * Math.exp(-s / 0.085) +
      0.42 * Math.sin(TAU * f * 3 * s) * Math.exp(-s / 0.03) +
      0.16 * Math.sin(TAU * f * 6.1 * s) * Math.exp(-s / 0.01);
    return wood * Math.min(1, s / 0.001) * note.force;
  });
}

/** Tambor grave: la nota cae apenas se golpea. */
export function tom(t: Track, at: number, force: number, pitch: number, pan: number): void {
  let turn = 0;
  play(t, at, 0.4, pan, (s) => {
    turn += (pitch * (1 + 0.7 * Math.exp(-s / 0.03))) / RATE;
    return Math.sin(TAU * turn) * Math.min(1, s / 0.0015) * Math.exp(-s / 0.11) * force;
  });
}

export function crash(t: Track, at: number, force: number, random: Random): void {
  hit(t, 'crash', at, force, 0.1, random, 2.2, () => {
    const air = new Filter('high', 4200);
    const phases = METAL.map(() => random());
    return (s) => {
      let v = 0;
      METAL.forEach((f, k) => {
        v += Math.sin(TAU * (f * 0.83 * s + (phases[k] ?? 0))) * Math.exp(-s / (0.6 - k * 0.01));
      });
      return v * 0.04 + air.run(random() * 2 - 1) * 0.6 * Math.exp(-s / 0.42);
    };
  });
}

/** Un soplido de ruido que sube: avisa que algo está por explotar. */
export function rise(t: Track, at: number, seconds: number, force: number, random: Random): void {
  const wind = new Filter('band', 400, 1.6);
  let i = 0;
  play(t, at, seconds, 0, (s) => {
    const k = s / seconds;
    if (i++ % 32 === 0) wind.tune(400 * 2 ** (k * 4.2));
    return wind.run(random() * 2 - 1) * k * k * Math.min(1, (seconds - s) / 0.02) * force;
  });
}

/** Cuerdas de fondo: varias sierras desafinadas, muy tapadas, que entran y salen sin que se note. */
export function strings(t: Track, note: Note, pan: number): void {
  const f = hertz(note.pitch);
  const felt = new Filter('low', 1100, 0.6);
  const turns = [0.05, 0.31, 0.57, 0.83];
  play(t, note.at, note.hold + 0.9, pan, (s) => {
    let v = 0;
    [0.9955, 0.9985, 1.0015, 1.005].forEach((off, k) => {
      turns[k] = ((turns[k] ?? 0) + (f * off) / RATE) % 1;
      v += (turns[k] ?? 0) * 2 - 1;
    });
    return felt.run(v) * 0.3 * gate(s, note.hold, 0.28, 0.3) * note.force;
  });
}
