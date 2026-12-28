/** La mezcla: el eco de la sala, medir qué tan fuerte se oye cada pista y juntarlas sin que sature. */
import { RATE, track, type Track } from './synth.ts';

/** Reverberación de Schroeder: ocho ecos cortos que se repiten y cuatro que los desparraman. */
export function reverb(from: Track, size: number, damp: number): Track {
  const n = from.left.length;
  const out = track(n / RATE);
  const run = (input: Float32Array, wet: Float32Array, spread: number): void => {
    const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => ({
      line: new Float32Array(Math.round(((d + spread) * RATE) / 44100)),
      at: 0,
      low: 0,
    }));
    const passes = [556, 441, 341, 225].map((d) => ({
      line: new Float32Array(Math.round(((d + spread) * RATE) / 44100)),
      at: 0,
    }));
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (const c of combs) {
        const v = c.line[c.at] ?? 0;
        c.low = v * (1 - damp) + c.low * damp;
        c.line[c.at] = (input[i] ?? 0) * 0.05 + c.low * size;
        c.at = (c.at + 1) % c.line.length;
        sum += v;
      }
      for (const p of passes) {
        const v = p.line[p.at] ?? 0;
        p.line[p.at] = sum + v * 0.5;
        p.at = (p.at + 1) % p.line.length;
        sum = v - sum;
      }
      wet[i] = sum;
    }
  };
  run(from.left, out.left, 0);
  run(from.right, out.right, 23);
  return out;
}

export function add(onto: Track, from: Track, gain: number): void {
  for (let i = 0; i < onto.left.length; i++) {
    onto.left[i] = (onto.left[i] ?? 0) + (from.left[i] ?? 0) * gain;
    onto.right[i] = (onto.right[i] ?? 0) + (from.right[i] ?? 0) * gain;
  }
}

/** Fuerza con la que se oye algo, en LUFS (norma BS.1770: pesa cada frecuencia como el oído y saltea los silencios). */
export function loudness(t: Track): number {
  const weigh = (x: Float32Array): Float32Array => {
    const stages = [
      [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
      [1, -2, 1, -1.99004745483398, 0.99007225036621],
    ] as const;
    let from = x;
    for (const [b0, b1, b2, a1, a2] of stages) {
      const to = new Float32Array(from.length);
      let [x1, x2, y1, y2] = [0, 0, 0, 0];
      for (let i = 0; i < from.length; i++) {
        const v = from[i] ?? 0;
        const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        [x2, x1, y2, y1] = [x1, v, y1, y];
        to[i] = y;
      }
      from = to;
    }
    return from;
  };
  const [l, r] = [weigh(t.left), weigh(t.right)];
  const [size, hop] = [Math.round(RATE * 0.4), Math.round(RATE * 0.1)];
  const blocks: number[] = [];
  for (let i = 0; i + size <= l.length; i += hop) {
    let sum = 0;
    for (let k = i; k < i + size; k++) sum += (l[k] ?? 0) ** 2 + (r[k] ?? 0) ** 2;
    blocks.push(sum / size);
  }
  const lufs = (list: number[]): number =>
    -0.691 + 10 * Math.log10(list.reduce((a, b) => a + b, 0) / Math.max(1, list.length) || 1e-12);
  const heard = blocks.filter((b) => lufs([b]) > -70);
  const gate = lufs(heard) - 10;
  return lufs(heard.filter((b) => lufs([b]) > gate));
}

/** Lleva la canción a su volumen final. Los picos se redondean en vez de cortarse. */
export function master(t: Track, target: number): Track {
  const gain = 10 ** ((target - loudness(t)) / 20);
  const soft = (x: number): number => {
    const v = Math.abs(x);
    return v < 0.7 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh((v - 0.7) / 0.25));
  };
  return {
    left: t.left.map((v) => soft(v * gain)),
    right: t.right.map((v) => soft(v * gain)),
  };
}

export function toWav({ left, right }: Track): Buffer {
  const out = Buffer.alloc(44 + left.length * 4);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + left.length * 4, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(2, 22);
  out.writeUInt32LE(RATE, 24);
  out.writeUInt32LE(RATE * 4, 28);
  out.writeUInt16LE(4, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(left.length * 4, 40);
  const sample = (v: number): number => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
  for (let i = 0; i < left.length; i++) {
    out.writeInt16LE(sample(left[i] ?? 0), 44 + i * 4);
    out.writeInt16LE(sample(right[i] ?? 0), 46 + i * 4);
  }
  return out;
}
