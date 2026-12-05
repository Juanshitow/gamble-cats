/**
 * Piezas puras de `npm run sfx`: mezclar capas, recortar, normalizar y escribir un `.wav`.
 * (El sintetizador en sí es jsfxr; esto solo arma el resultado.)
 */

export interface RenderedLayer {
  /** Muestras en coma flotante (aprox. -1..1). */
  samples: ArrayLike<number>;
  /** Desde qué muestra empieza dentro del sonido final. */
  offset: number;
  gain: number;
}

/** Suma las capas, cada una desde su posición. */
export function mixLayers(layers: readonly RenderedLayer[]): Float64Array {
  const length = layers.reduce((n, l) => Math.max(n, l.offset + l.samples.length), 0);
  const out = new Float64Array(length);
  for (const l of layers) {
    for (let i = 0; i < l.samples.length; i++) out[l.offset + i]! += (l.samples[i] ?? 0) * l.gain;
  }
  return out;
}

/** Por debajo de esto se considera silencio (para recortar el final). */
const SILENCE = 1e-4;

/**
 * Deja el sonido listo: recorta el silencio del final, lo lleva a `peak` de volumen máximo y le
 * pone una caída de `fadeSamples` al final (sin ella, cortar de golpe hace un "clic").
 */
export function finish(samples: Float64Array, peak: number, fadeSamples: number): Float64Array {
  let end = samples.length;
  while (end > 0 && Math.abs(samples[end - 1] ?? 0) < SILENCE) end--;
  const out = samples.slice(0, end);
  let max = 0;
  for (const s of out) max = Math.max(max, Math.abs(s));
  const k = max > 0 ? peak / max : 0;
  const fade = Math.min(fadeSamples, out.length);
  for (let i = 0; i < out.length; i++) {
    const fromEnd = out.length - 1 - i;
    const env = fromEnd < fade ? fromEnd / fade : 1;
    out[i] = out[i]! * k * env;
  }
  return out;
}

/** WAV PCM de 16 bits, mono. */
export function encodeWav(samples: ArrayLike<number>, sampleRate: number): Uint8Array {
  const dataBytes = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);
  const text = (at: number, s: string): void => {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true); // tamaño del bloque fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // bytes por segundo
  view.setUint16(32, 2, true); // bytes por muestra
  view.setUint16(34, 16, true); // bits por muestra
  text(36, 'data');
  view.setUint32(40, dataBytes, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, Math.round(s * 32767), true);
  }
  return new Uint8Array(buf);
}

/** Semilla estable a partir de un texto (FNV-1a), para que el ruido salga igual cada vez. */
export function seedFromText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
