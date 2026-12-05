/**
 * Generador de números pseudoaleatorios con semilla (sfc32). TODA la aleatoriedad del juego pasa
 * por aquí (regla de arquitectura #6): con la misma semilla, la misma secuencia. Eso permite tests
 * repetibles ("con la semilla 42, el huevo 3 sale Épico") y simulaciones de balance exactas.
 */

export interface Rng {
  /** Número en [0, 1). */
  next(): number;
  /** Entero en [min, max] (ambos incluidos). */
  int(min: number, max: number): number;
  /** Un elemento al azar de una lista no vacía. */
  pick<T>(items: readonly T[]): T;
  /** Índice elegido según pesos (no negativos, al menos uno > 0). */
  weighted(weights: readonly number[]): number;
}

/** Expande una semilla de 32 bits a varios números bien mezclados (splitmix32). */
function splitmix32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    return (z ^ (z >>> 16)) >>> 0;
  };
}

export function createRng(seed: number): Rng {
  const mix = splitmix32(seed);
  let a = mix();
  let b = mix();
  let c = mix();
  let d = mix();

  // sfc32: rápido, con buen reparto y período enorme. Devuelve un entero de 32 bits sin signo.
  const nextU32 = (): number => {
    const t = (((a + b) >>> 0) + d) >>> 0;
    d = (d + 1) >>> 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) >>> 0;
    c = ((c << 21) | (c >>> 11)) >>> 0;
    c = (c + t) >>> 0;
    return t;
  };
  // Descartar los primeros valores termina de mezclar el estado inicial.
  for (let i = 0; i < 12; i++) nextU32();

  const next = (): number => nextU32() / 4294967296;

  return {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(items) {
      if (items.length === 0) throw new Error('rng.pick: lista vacía');
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    weighted(weights) {
      let total = 0;
      for (const w of weights) {
        if (!(w >= 0)) throw new Error(`rng.weighted: peso inválido ${w}`);
        total += w;
      }
      if (total <= 0) throw new Error('rng.weighted: todos los pesos son 0');
      let r = next() * total;
      for (let i = 0; i < weights.length; i++) {
        const w = weights[i] as number;
        if (r < w) return i;
        r -= w;
      }
      // Por redondeo de coma flotante: el último con peso > 0.
      for (let i = weights.length - 1; i >= 0; i--) if ((weights[i] as number) > 0) return i;
      return 0;
    },
  };
}

/** Semilla nueva para una partida real (los tests siempre pasan una fija). */
export function randomSeed(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] as number;
}
