/**
 * Recetas de los efectos de sonido. `npm run sfx` (tools/build-sfx.ts) las convierte en `.wav`.
 *
 * Cada sonido es una o varias **capas** de jsfxr (un sintetizador de 8 bits, como los de las consolas
 * viejas) que empiezan en un momento dado: así se arman acordes y arpegios de varias notas.
 * Los parámetros de sfxr van de 0 a 1; los helpers `hz()` y `ms()` traducen notas y duraciones.
 * Para probar cambios: `npm run sfx` y escucharlos en la galería (sección "Sonidos").
 */
import type { SfxrParams } from 'jsfxr';
import type { SfxId } from '../art/assetKeys.ts';

export const WAVE = { square: 0, saw: 1, sine: 2, noise: 3 } as const;

/** Frecuencia de muestreo de los `.wav` (y la interna de sfxr). */
export const SAMPLE_RATE = 44100;

/** Valores por defecto de sfxr (los mismos de su `Params`). */
export const BASE_PARAMS: SfxrParams = {
  wave_type: WAVE.square,
  p_env_attack: 0,
  p_env_sustain: 0.3,
  p_env_punch: 0,
  p_env_decay: 0.4,
  p_base_freq: 0.3,
  p_freq_limit: 0,
  p_freq_ramp: 0,
  p_freq_dramp: 0,
  p_vib_strength: 0,
  p_vib_speed: 0,
  p_arp_mod: 0,
  p_arp_speed: 0,
  p_duty: 0,
  p_duty_ramp: 0,
  p_repeat_speed: 0,
  p_pha_offset: 0,
  p_pha_ramp: 0,
  p_lpf_freq: 1,
  p_lpf_ramp: 0,
  p_lpf_resonance: 0,
  p_hpf_freq: 0,
  p_hpf_ramp: 0,
  sound_vol: 0.5,
  sample_rate: SAMPLE_RATE,
  sample_size: 16,
};

/** Parámetro de frecuencia de sfxr para sonar a `freq` Hz (sfxr: Hz = 3528 × (p² + 0.001)). */
export function hz(freq: number): number {
  return Math.sqrt(Math.max(0, freq / 3528 - 0.001));
}

/** Parámetro de duración de sfxr (ataque, sostén, caída) para durar `t` milisegundos. */
export function ms(t: number): number {
  return Math.sqrt((t * SAMPLE_RATE) / 1000 / 100_000);
}

/** Notas (Hz) que usan los sonidos musicales. */
const N = {
  A5: 880,
  B5: 987.77,
  C5: 523.25,
  E5: 659.26,
  G5: 783.99,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  G6: 1567.98,
  C7: 2093,
} as const;

export interface SfxLayer {
  /** Cuándo empieza la capa, en ms desde el inicio del sonido. */
  at: number;
  params: Partial<SfxrParams>;
  /** Volumen relativo de la capa (1 = normal). */
  gain?: number;
}

export interface SfxPreset {
  /** Qué es y cuándo suena (se muestra en la galería). */
  description: string;
  layers: readonly SfxLayer[];
  /** Pico de volumen al que se normaliza el sonido (0–1). Los que suenan muy seguido, más bajos. */
  peak: number;
}

/** Una nota "chiptune" (onda cuadrada con filtro para que no chille). */
function note(at: number, freq: number, hold: number, decay: number, extra = {}): SfxLayer {
  return {
    at,
    params: {
      wave_type: WAVE.square,
      p_base_freq: hz(freq),
      p_env_sustain: ms(hold),
      p_env_decay: ms(decay),
      p_env_punch: 0.3,
      p_lpf_freq: 0.6,
      ...extra,
    },
  };
}

/** Una moneda: nota que salta una cuarta hacia arriba a los 60 ms (el "cling" clásico). */
function coinLayer(at: number, freq: number, gain = 1): SfxLayer {
  return {
    at,
    gain,
    params: {
      wave_type: WAVE.square,
      p_base_freq: hz(freq),
      p_arp_mod: 0.528,
      p_arp_speed: 0.638,
      p_env_sustain: ms(40),
      p_env_punch: 0.45,
      p_env_decay: ms(220),
      p_lpf_freq: 0.8,
    },
  };
}

export const SFX_PRESETS: Readonly<Record<SfxId, SfxPreset>> = {
  click_pop: {
    description: 'Click a Mamá: "pop" de burbuja (el juego le cambia el tono en cada click).',
    peak: 0.6,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(620),
          p_freq_ramp: 0.25,
          p_env_sustain: ms(20),
          p_env_punch: 0.5,
          p_env_decay: ms(70),
        },
      },
      {
        at: 0,
        gain: 0.25,
        params: {
          wave_type: WAVE.square,
          p_duty: 0.6,
          p_base_freq: hz(620),
          p_freq_ramp: 0.25,
          p_env_sustain: ms(10),
          p_env_decay: ms(40),
          p_lpf_freq: 0.5,
        },
      },
    ],
  },

  bar_full: {
    description: 'La barra se llena y cae un huevo: arpegio hacia arriba.',
    peak: 0.7,
    layers: [
      note(0, N.C6, 40, 150),
      note(50, N.E6, 40, 150),
      note(100, N.G6, 40, 150),
      note(150, N.C7, 60, 220),
      {
        at: 150,
        gain: 0.5,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(N.C6),
          p_env_sustain: ms(60),
          p_env_decay: ms(260),
        },
      },
    ],
  },

  egg_drop: {
    description: 'Un huevo cae desde arriba: silbido que baja (suave, pasa seguido).',
    peak: 0.3,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(1400),
          p_freq_ramp: -0.22,
          p_env_attack: ms(20),
          p_env_sustain: ms(160),
          p_env_decay: ms(80),
        },
      },
    ],
  },

  egg_bounce: {
    description: 'El huevo toca el fieltro: "toc" grave con un clic de madera.',
    peak: 0.7,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(220),
          p_freq_ramp: -0.25,
          p_env_sustain: ms(15),
          p_env_punch: 0.6,
          p_env_decay: ms(90),
        },
      },
      {
        at: 0,
        gain: 0.4,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.6,
          p_hpf_freq: 0.2,
          p_env_sustain: ms(5),
          p_env_decay: ms(30),
        },
      },
    ],
  },

  egg_crack_1: {
    description: 'Primer toque a un huevo de varios toques: grieta corta.',
    peak: 0.6,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.7,
          p_hpf_freq: 0.15,
          p_env_sustain: ms(10),
          p_env_punch: 0.5,
          p_env_decay: ms(60),
        },
      },
      note(0, 1800, 5, 25, { p_lpf_freq: 1 }),
    ],
  },

  egg_crack_2: {
    description: 'Segundo toque (Mítico y Cósmico): grieta más aguda y larga.',
    peak: 0.65,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.8,
          p_hpf_freq: 0.2,
          p_env_sustain: ms(15),
          p_env_punch: 0.5,
          p_env_decay: ms(80),
        },
      },
      note(0, 2300, 5, 30, { p_lpf_freq: 1 }),
      { ...note(35, 2600, 5, 30, { p_lpf_freq: 1 }), gain: 0.6 },
    ],
  },

  egg_crack_3: {
    description: 'El último toque: el huevo se abre con un "pop" y un destello.',
    peak: 0.8,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.6,
          p_hpf_freq: 0.1,
          p_env_sustain: ms(30),
          p_env_punch: 0.6,
          p_env_decay: ms(180),
        },
      },
      {
        at: 0,
        gain: 0.9,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(500),
          p_freq_ramp: 0.3,
          p_env_sustain: ms(20),
          p_env_punch: 0.4,
          p_env_decay: ms(120),
        },
      },
      { ...note(60, N.C7, 20, 150, { p_lpf_freq: 0.8 }), gain: 0.35 },
    ],
  },

  reveal_common: {
    description: 'Aparece la tarjeta del gato: "ta-dá" de dos notas.',
    peak: 0.6,
    layers: [note(0, N.G5, 60, 200), note(90, N.C6, 80, 260)],
  },

  reveal_new: {
    description: 'El gato es ¡NUEVO! en el Catdex: arpegio brillante con vibrato al final.',
    peak: 0.8,
    layers: [
      note(0, N.C6, 40, 120, { p_duty: 0.4 }),
      note(70, N.E6, 40, 120, { p_duty: 0.4 }),
      note(140, N.G6, 40, 120, { p_duty: 0.4 }),
      note(210, N.C7, 150, 350, { p_duty: 0.4, p_vib_strength: 0.15, p_vib_speed: 0.5 }),
      {
        at: 210,
        gain: 0.5,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(N.C6),
          p_env_sustain: ms(150),
          p_env_decay: ms(350),
        },
      },
    ],
  },

  coin: {
    description: 'Una moneda llega al contador (suena muchas veces: el juego varía el tono).',
    peak: 0.45,
    layers: [coinLayer(0, N.B5)],
  },

  coins_many: {
    description: 'Lluvia de monedas al cobrar mucho dinero de golpe.',
    peak: 0.65,
    layers: [
      coinLayer(0, N.B5),
      coinLayer(40, N.D6, 0.8),
      coinLayer(85, N.A5, 0.8),
      coinLayer(120, N.C6, 0.7),
      coinLayer(170, N.E6, 0.6),
    ],
  },

  level_up: {
    description: 'Mamá sube de nivel: fanfarria corta.',
    peak: 0.8,
    layers: [
      note(0, N.C5, 50, 120),
      note(80, N.E5, 50, 120),
      note(160, N.G5, 50, 120),
      note(240, N.C6, 50, 120),
      note(320, N.C6, 250, 350, { p_vib_strength: 0.1, p_vib_speed: 0.5 }),
      { ...note(320, N.E6, 250, 350, { p_vib_strength: 0.1, p_vib_speed: 0.5 }), gain: 0.6 },
      {
        at: 320,
        gain: 0.5,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(N.G5),
          p_env_sustain: ms(250),
          p_env_decay: ms(350),
        },
      },
    ],
  },
};
