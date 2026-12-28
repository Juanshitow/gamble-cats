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
  G4: 392,
  A4: 440,
  D5: 587.33,
  F5: 698.46,
  A5: 880,
  B5: 987.77,
  C5: 523.25,
  E5: 659.26,
  G5: 783.99,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  G6: 1567.98,
  A6: 1760,
  B6: 1975.53,
  C7: 2093,
  E7: 2637.02,
  G7: 3135.96,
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

/** Nota larga y suave (seno) para acordes que se sostienen debajo de una melodía. */
function pad(at: number, freq: number, hold: number, decay: number, gain = 0.5): SfxLayer {
  return {
    at,
    gain,
    params: {
      wave_type: WAVE.sine,
      p_base_freq: hz(freq),
      p_env_attack: ms(30),
      p_env_sustain: ms(hold),
      p_env_decay: ms(decay),
    },
  };
}

/**
 * Una "voz" del coro: seno con entrada lenta y vibrato, más una sierra muy filtrada que le da
 * color de "aaah". Varias juntas forman el coro del Mítico.
 */
function choirVoice(at: number, freq: number, hold: number, gain = 1): SfxLayer[] {
  const vib = { p_vib_strength: 0.12, p_vib_speed: 0.38 };
  return [
    {
      at,
      gain,
      params: {
        wave_type: WAVE.sine,
        p_base_freq: hz(freq),
        p_env_attack: ms(140),
        p_env_sustain: ms(hold),
        p_env_decay: ms(450),
        ...vib,
      },
    },
    {
      at,
      gain: gain * 0.35,
      params: {
        wave_type: WAVE.saw,
        p_base_freq: hz(freq),
        p_env_attack: ms(160),
        p_env_sustain: ms(hold),
        p_env_decay: ms(400),
        p_lpf_freq: 0.22,
        ...vib,
      },
    },
  ];
}

/** Destello agudo y cortito (cascada de brillos). */
function twinkle(at: number, freq: number, gain = 0.5): SfxLayer {
  return { ...note(at, freq, 10, 90, { p_duty: 0.3, p_lpf_freq: 0.9 }), gain };
}

/** "Fuuush" de ruido que sube: rayos de luz que se abren. */
function whoosh(at: number, length: number, gain = 0.5): SfxLayer {
  return {
    at,
    gain,
    params: {
      wave_type: WAVE.noise,
      p_base_freq: 0.25,
      p_freq_ramp: 0.15,
      p_env_attack: ms(length * 0.6),
      p_env_sustain: ms(length * 0.1),
      p_env_decay: ms(length * 0.3),
      p_lpf_freq: 0.45,
      p_lpf_ramp: 0.1,
      p_hpf_freq: 0.1,
    },
  };
}

/** Campanita: seno con caída larga y un armónico cuadrado suave encima. */
function bell(at: number, freq: number, gain = 1): SfxLayer[] {
  return [
    {
      at,
      gain,
      params: {
        wave_type: WAVE.sine,
        p_base_freq: hz(freq),
        p_env_sustain: ms(40),
        p_env_punch: 0.4,
        p_env_decay: ms(420),
        p_vib_strength: 0.04,
        p_vib_speed: 0.7,
      },
    },
    { ...note(at, freq * 2, 10, 160, { p_duty: 0.3, p_lpf_freq: 0.7 }), gain: gain * 0.25 },
  ];
}

/** Un soplo de ruido: entra, se sostiene y se va. */
function hiss(
  at: number,
  freq: number,
  [attack, hold, decay]: readonly [number, number, number],
  gain = 1,
  extra: Partial<SfxrParams> = {},
): SfxLayer {
  return {
    at,
    gain,
    params: {
      wave_type: WAVE.noise,
      p_base_freq: freq,
      p_env_attack: ms(attack),
      p_env_sustain: ms(hold),
      p_env_decay: ms(decay),
      ...extra,
    },
  };
}

/** Un "bonk" grave que baja de tono. */
function bonk(at: number, freq: number, gain = 1): SfxLayer {
  return {
    at,
    gain,
    params: {
      wave_type: WAVE.square,
      p_duty: 0.5,
      p_base_freq: hz(freq),
      p_freq_ramp: -0.15,
      p_env_sustain: ms(40),
      p_env_punch: 0.3,
      p_env_decay: ms(130),
      p_lpf_freq: 0.32,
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

  reveal_uncommon: {
    description: 'Revelación Poco común: "ta-dá" de tres notas con destellos.',
    peak: 0.65,
    layers: [
      note(0, N.G5, 50, 180),
      note(80, N.C6, 50, 180),
      note(160, N.E6, 90, 280),
      twinkle(200, N.C7, 0.4),
      twinkle(260, N.E7, 0.3),
    ],
  },

  reveal_special: {
    description: 'Revelación Especial: rayos de luz que se abren ("fuuush") y arpegio brillante.',
    peak: 0.7,
    layers: [
      whoosh(0, 320, 0.6),
      note(120, N.C6, 40, 150, { p_duty: 0.35 }),
      note(180, N.E6, 40, 150, { p_duty: 0.35 }),
      note(240, N.G6, 40, 150, { p_duty: 0.35 }),
      note(300, N.C7, 120, 360, { p_duty: 0.35, p_vib_strength: 0.1, p_vib_speed: 0.5 }),
      pad(300, N.C6, 120, 380),
    ],
  },

  reveal_epic: {
    description: 'Revelación Épica: fanfarria corta (ta-ta-ta-táaa) con acorde.',
    peak: 0.8,
    layers: [
      note(0, N.C5, 40, 70),
      note(100, N.C5, 40, 70),
      note(200, N.C5, 40, 70),
      note(300, N.G5, 280, 420, { p_vib_strength: 0.1, p_vib_speed: 0.5 }),
      { ...note(300, N.E5, 280, 420), gain: 0.6 },
      { ...note(300, N.C6, 280, 420, { p_vib_strength: 0.1, p_vib_speed: 0.5 }), gain: 0.5 },
      pad(300, N.C5, 300, 450, 0.6),
      twinkle(320, N.E7, 0.35),
      twinkle(400, N.G7, 0.25),
    ],
  },

  reveal_legendary: {
    description: 'Revelación Legendaria: fanfarria grande, acorde mayor y lluvia de monedas.',
    peak: 0.85,
    layers: [
      note(0, N.G4, 50, 90),
      note(90, N.C5, 50, 90),
      note(180, N.E5, 50, 90),
      note(270, N.G5, 50, 90),
      note(360, N.C6, 420, 600, { p_vib_strength: 0.12, p_vib_speed: 0.45 }),
      { ...note(360, N.E6, 420, 600, { p_vib_strength: 0.12, p_vib_speed: 0.45 }), gain: 0.6 },
      { ...note(360, N.G5, 420, 600), gain: 0.5 },
      pad(360, N.C5, 450, 650, 0.7),
      pad(360, N.G4, 450, 650, 0.5),
      coinLayer(450, N.B5, 0.5),
      coinLayer(520, N.D6, 0.45),
      coinLayer(600, N.A5, 0.4),
      coinLayer(690, N.E6, 0.4),
      coinLayer(780, N.C6, 0.35),
    ],
  },

  reveal_mythic: {
    description: 'Revelación Mítica: destello y coro celestial ("aaah") en acorde que se abre.',
    peak: 0.85,
    layers: [
      twinkle(0, N.C7, 0.6),
      twinkle(50, N.G7, 0.5),
      { ...note(0, N.E7, 30, 300, { p_duty: 0.25, p_lpf_freq: 0.7 }), gain: 0.4 },
      ...choirVoice(60, N.A4, 650, 0.8),
      ...choirVoice(60, N.C5, 650, 0.7),
      ...choirVoice(60, N.E5, 650, 0.7),
      ...choirVoice(500, N.A5, 400, 0.6),
      ...choirVoice(500, N.D5, 400, 0.5),
      twinkle(700, N.E7, 0.3),
      twinkle(820, N.B6, 0.3),
      twinkle(940, N.G7, 0.25),
    ],
  },

  reveal_cosmic: {
    description:
      'Revelación Cósmica: barrido que sube al espacio, acorde enorme y lluvia de estrellas.',
    peak: 0.9,
    layers: [
      {
        at: 0,
        gain: 0.7,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(180),
          p_freq_ramp: 0.12,
          p_env_attack: ms(350),
          p_env_sustain: ms(100),
          p_env_decay: ms(120),
        },
      },
      whoosh(0, 500, 0.5),
      ...choirVoice(450, N.C5, 700, 0.7),
      ...choirVoice(450, N.G5, 700, 0.6),
      note(450, N.C6, 500, 700, { p_vib_strength: 0.15, p_vib_speed: 0.4 }),
      { ...note(450, N.E6, 500, 700, { p_vib_strength: 0.15, p_vib_speed: 0.4 }), gain: 0.6 },
      { ...note(450, N.G6, 500, 700, { p_vib_strength: 0.15, p_vib_speed: 0.4 }), gain: 0.5 },
      ...[N.G7, N.E7, N.C7, N.A6, N.G6, N.E6, N.C6].map((f, i) => twinkle(520 + i * 85, f, 0.35)),
      ...[N.C7, N.E7, N.G7].map((f, i) => twinkle(1150 + i * 90, f, 0.3)),
    ],
  },

  heartbeat: {
    description: 'Latido ("pum-pum") antes de una revelación Mítica o Cósmica.',
    peak: 0.9,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(75),
          p_freq_ramp: -0.15,
          p_env_sustain: ms(30),
          p_env_punch: 0.7,
          p_env_decay: ms(130),
        },
      },
      {
        at: 150,
        gain: 0.75,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(62),
          p_freq_ramp: -0.15,
          p_env_sustain: ms(25),
          p_env_punch: 0.6,
          p_env_decay: ms(150),
        },
      },
    ],
  },

  variant_shine: {
    description: 'El gato salió dorado u holográfico: brillo mágico que sube.',
    peak: 0.7,
    layers: [
      ...[N.E6, N.G6, N.B6, N.E7, N.G7].map((f, i) => twinkle(i * 55, f, 0.6)),
      note(275, N.E7, 120, 380, { p_duty: 0.3, p_vib_strength: 0.2, p_vib_speed: 0.6 }),
      pad(275, N.B6, 120, 380, 0.4),
    ],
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

  crit: {
    description: 'Golpe crítico (×10): zarpazo de ruido y un "¡shing!" agudo.',
    peak: 0.7,
    layers: [
      {
        at: 0,
        gain: 0.6,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.55,
          p_freq_ramp: -0.2,
          p_env_sustain: ms(15),
          p_env_punch: 0.6,
          p_env_decay: ms(90),
          p_hpf_freq: 0.15,
        },
      },
      note(20, N.E6, 20, 120, { p_duty: 0.25 }),
      {
        ...note(70, N.B6, 30, 220, { p_duty: 0.25, p_vib_strength: 0.08, p_vib_speed: 0.6 }),
        gain: 0.8,
      },
      twinkle(110, N.E7, 0.4),
    ],
  },

  combo_up: {
    description: 'El combo sube un escalón (cada 10 clicks seguidos): blip que sube.',
    peak: 0.5,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.square,
          p_duty: 0.4,
          p_base_freq: hz(N.G5),
          p_freq_ramp: 0.2,
          p_env_sustain: ms(30),
          p_env_decay: ms(80),
          p_lpf_freq: 0.7,
        },
      },
      note(60, N.D6, 20, 110, { p_duty: 0.4 }),
    ],
  },

  buy: {
    description: 'Compra en la Tienda: "¡ka-ching!" de caja registradora.',
    peak: 0.75,
    layers: [
      {
        at: 0,
        gain: 0.5,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.4,
          p_env_sustain: ms(20),
          p_env_punch: 0.5,
          p_env_decay: ms(60),
          p_lpf_freq: 0.6,
        },
      },
      coinLayer(60, N.E6),
      coinLayer(60, N.G6, 0.6),
      ...bell(60, N.C7, 0.4),
    ],
  },

  cant_afford: {
    description: 'No te alcanza: "bonk-bonk" grave y corto (avisa sin retar).',
    peak: 0.55,
    layers: [bonk(0, 220), bonk(100, 165, 0.8)],
  },

  ability_use: {
    description: 'Se usa una habilidad: "fuuush" y un arpegio que sube.',
    peak: 0.75,
    layers: [
      whoosh(0, 260, 0.5),
      note(120, N.G5, 30, 90),
      note(170, N.C6, 30, 90),
      note(220, N.E6, 30, 90),
      note(270, N.G6, 120, 260, { p_vib_strength: 0.1, p_vib_speed: 0.5 }),
      twinkle(300, N.C7, 0.4),
    ],
  },

  ability_ready: {
    description: 'Una habilidad terminó de recargarse: "¡ding-ding!" de campanita.',
    peak: 0.6,
    layers: [...bell(0, N.G6), ...bell(110, N.C7, 0.9)],
  },

  chip_appear: {
    description: 'Aparece la Ficha Dorada: brillito que sube y un "tlin" (¡búscala!).',
    peak: 0.55,
    layers: [
      twinkle(0, N.E6, 0.4),
      note(40, N.G6, 20, 70),
      note(100, N.C7, 20, 70),
      twinkle(140, N.G7, 0.5),
      ...bell(180, N.E7, 0.5),
    ],
  },

  chip_collect: {
    description: 'Se agarra la Ficha Dorada: "¡ka-ching!" brillante con lluvia de monedas.',
    peak: 0.8,
    layers: [
      coinLayer(0, N.B5),
      coinLayer(70, N.E6),
      coinLayer(140, N.G6, 0.8),
      note(200, N.C6, 60, 220),
      note(200, N.E6, 60, 220),
      note(200, N.G6, 60, 220),
      twinkle(240, N.C7, 0.5),
      twinkle(320, N.E7, 0.4),
    ],
  },

  rebirth: {
    description:
      'Renacer: barrido que sube, la pantalla se funde en oro con coro y campanas, y cae una lluvia de brillos.',
    peak: 0.9,
    layers: [
      {
        at: 0,
        gain: 0.6,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(220),
          p_freq_ramp: 0.1,
          p_env_attack: ms(500),
          p_env_sustain: ms(80),
          p_env_decay: ms(120),
        },
      },
      whoosh(0, 650, 0.45),
      ...choirVoice(550, N.C5, 800, 0.7),
      ...choirVoice(550, N.E5, 800, 0.6),
      ...choirVoice(550, N.G5, 800, 0.6),
      ...bell(560, N.C6, 0.8),
      ...bell(760, N.G6, 0.6),
      ...bell(960, N.C7, 0.5),
      ...[N.C7, N.G6, N.E7, N.C7, N.G7, N.E7].map((f, i) => twinkle(600 + i * 110, f, 0.3)),
    ],
  },

  chip_drop: {
    description: 'Cae una ficha del renacer en el contador: "clac" seco de ficha de casino.',
    peak: 0.5,
    layers: [
      note(0, N.E6, 4, 45, { p_duty: 0.5, p_hpf_freq: 0.18 }),
      { ...note(18, N.B5, 4, 60, { p_duty: 0.4, p_hpf_freq: 0.12 }), gain: 0.6 },
      {
        at: 0,
        gain: 0.3,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.6,
          p_env_sustain: ms(8),
          p_env_decay: ms(35),
          p_hpf_freq: 0.3,
        },
      },
    ],
  },

  scratch: {
    description: 'Raspar la lámina con la moneda: "rrsh" corto y áspero (se repite al arrastrar).',
    peak: 0.35,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.72,
          p_freq_ramp: -0.12,
          p_env_attack: ms(8),
          p_env_sustain: ms(35),
          p_env_decay: ms(55),
          p_hpf_freq: 0.32,
        },
      },
    ],
  },

  symbol_pop: {
    description:
      'Aparece un símbolo en la tarjeta: "plin" redondito (sube de tono en cada casilla).',
    peak: 0.5,
    layers: [note(0, N.C6, 14, 80, { p_duty: 0.5 }), { ...note(35, N.G6, 10, 90), gain: 0.5 }],
  },

  table_lose: {
    description: 'La jugada no ganó nada: dos notitas que bajan, sin dramatismo.',
    peak: 0.45,
    layers: [note(0, N.E5, 60, 110, { p_duty: 0.4 }), note(130, N.C5, 90, 200, { p_duty: 0.4 })],
  },

  slots_lever: {
    description: 'La palanca de la Tragamonedas baja: "cla-chunk" con resorte.',
    peak: 0.6,
    layers: [
      note(0, 220, 12, 60, { p_duty: 0.5, p_freq_ramp: -0.2 }),
      {
        at: 0,
        gain: 0.4,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.4,
          p_env_sustain: ms(14),
          p_env_decay: ms(60),
          p_hpf_freq: 0.1,
        },
      },
      note(110, 130, 24, 110, { p_duty: 0.35, p_freq_ramp: -0.15 }),
      {
        at: 110,
        gain: 0.6,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.28,
          p_env_sustain: ms(18),
          p_env_decay: ms(80),
        },
      },
      {
        ...note(150, 420, 20, 150, { p_duty: 0.2, p_freq_ramp: 0.18, p_vib_strength: 0.3 }),
        gain: 0.25,
      },
    ],
  },

  slots_spin: {
    description: 'Los rodillos a toda velocidad: "trrrr" de trinquete (se repite mientras giran).',
    peak: 0.3,
    layers: [0, 35, 70, 105, 140, 175].flatMap((at, i) => [
      note(at, i % 2 === 0 ? 330 : 392, 4, 22, { p_duty: 0.5, p_hpf_freq: 0.1 }),
      {
        at,
        gain: 0.25,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.7,
          p_env_sustain: ms(3),
          p_env_decay: ms(14),
          p_hpf_freq: 0.3,
        },
      },
    ]),
  },

  reel_stop: {
    description: 'Un rodillo se traba en su lugar: "¡clac!" pesado y metálico (sube en cada uno).',
    peak: 0.7,
    layers: [
      note(0, 175, 18, 90, { p_duty: 0.45, p_freq_ramp: -0.25, p_env_punch: 0.6 }),
      { ...note(6, N.A5, 4, 70, { p_duty: 0.3 }), gain: 0.4 },
      {
        at: 0,
        gain: 0.5,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.5,
          p_env_sustain: ms(6),
          p_env_decay: ms(45),
          p_hpf_freq: 0.12,
        },
      },
    ],
  },

  slots_jackpot: {
    description: '¡Jackpot!: campana de casino que no para, fanfarria y lluvia de monedas.',
    peak: 0.9,
    layers: [
      ...[0, 90, 180, 270, 360, 450, 540, 630].flatMap((at, i) =>
        bell(at, i % 2 === 0 ? N.E6 : N.C6, 0.45),
      ),
      ...[N.C5, N.E5, N.G5].map((f, i) => note(i * 110, f, 70, 90)),
      ...[N.C6, N.E6, N.G6].map((f) =>
        note(360, f, 420, 620, { p_vib_strength: 0.14, p_vib_speed: 0.5 }),
      ),
      ...[N.E7, N.C7, N.G6, N.E7, N.C7, N.A6, N.E7, N.C7].map((f, i) =>
        twinkle(520 + i * 95, f, 0.4),
      ),
    ],
  },

  curtain: {
    description: 'Las cortinas de la Sala VIP se corren: "fsshh" de terciopelo, suave y largo.',
    peak: 0.4,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.34,
          p_freq_ramp: 0.12,
          p_env_attack: ms(110),
          p_env_sustain: ms(90),
          p_env_decay: ms(230),
          p_lpf_freq: 0.42,
          p_hpf_freq: 0.08,
        },
      },
      {
        at: 60,
        gain: 0.5,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.6,
          p_freq_ramp: -0.1,
          p_env_attack: ms(90),
          p_env_sustain: ms(50),
          p_env_decay: ms(180),
          p_lpf_freq: 0.5,
          p_hpf_freq: 0.2,
        },
      },
    ],
  },

  dice_roll: {
    description: 'Los dados salen del cubilete: "tracatraca" de madera que se abre al rodar.',
    peak: 0.55,
    layers: [0, 42, 78, 108, 150, 205, 275].flatMap((at, i) => [
      note(at, [520, 610, 470, 660, 560, 500, 440][i] ?? 500, 4, 26, {
        p_duty: 0.35,
        p_freq_ramp: -0.2,
        p_hpf_freq: 0.12,
      }),
      {
        at,
        gain: 0.45,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.55,
          p_env_sustain: ms(4),
          p_env_decay: ms(24),
          p_hpf_freq: 0.18,
        },
      },
    ]),
  },

  dice_land: {
    description: 'Un dado golpea el tapete: "toc" corto y seco (más suave en cada rebote).',
    peak: 0.6,
    layers: [
      note(0, 300, 6, 46, { p_duty: 0.4, p_freq_ramp: -0.28, p_env_punch: 0.5 }),
      { ...note(0, 900, 2, 18, { p_duty: 0.3, p_hpf_freq: 0.15 }), gain: 0.4 },
      {
        at: 0,
        gain: 0.4,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.35,
          p_env_sustain: ms(5),
          p_env_decay: ms(34),
          p_lpf_freq: 0.5,
        },
      },
    ],
  },

  dice_step: {
    description: 'Un escalón más en la escalera de dobles: "¡ta-ding!" (más agudo en cada uno).',
    peak: 0.7,
    layers: [
      note(0, N.G5, 24, 50),
      ...bell(60, N.C6, 0.8),
      note(60, N.E6, 50, 190, { p_duty: 0.3 }),
      twinkle(150, N.G6, 0.4),
    ],
  },

  roulette_throw: {
    description:
      'La gata lanza la bola: "fiuuu" que arranca rápido y un tic al entrar en la pista.',
    peak: 0.5,
    layers: [
      whoosh(0, 260, 0.5),
      { ...note(40, 1250, 3, 28, { p_duty: 0.25, p_hpf_freq: 0.2 }), gain: 0.5 },
    ],
  },

  roulette_roll: {
    description:
      'La bola corre por la pista: "rrrrr" de marfil sobre madera (se repite mientras gira).',
    peak: 0.28,
    layers: [0, 30, 62, 90, 122, 150, 182, 210].flatMap((at, i) => [
      { ...note(at, i % 2 === 0 ? 880 : 990, 2, 16, { p_duty: 0.3, p_hpf_freq: 0.25 }), gain: 0.5 },
      {
        at,
        gain: 0.3,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.8,
          p_env_sustain: ms(4),
          p_env_decay: ms(18),
          p_hpf_freq: 0.35,
        },
      },
    ]),
  },

  roulette_bounce: {
    description: 'La bola pega en un separador: "¡tic!" agudo y seco (más suave en cada rebote).',
    peak: 0.55,
    layers: [
      note(0, 1480, 2, 30, { p_duty: 0.3, p_freq_ramp: -0.15, p_hpf_freq: 0.2 }),
      { ...note(0, 620, 3, 26, { p_duty: 0.45, p_env_punch: 0.5 }), gain: 0.5 },
      {
        at: 0,
        gain: 0.35,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.75,
          p_env_sustain: ms(2),
          p_env_decay: ms(20),
          p_hpf_freq: 0.3,
        },
      },
    ],
  },

  roulette_land: {
    description: 'La bola cae en su casilla: "cla-clac" de dos golpecitos que se asientan.',
    peak: 0.65,
    layers: [
      note(0, 520, 4, 40, { p_duty: 0.4, p_freq_ramp: -0.2, p_env_punch: 0.6 }),
      { ...note(0, 1320, 2, 22, { p_duty: 0.3, p_hpf_freq: 0.2 }), gain: 0.5 },
      { ...note(85, 440, 4, 60, { p_duty: 0.4, p_freq_ramp: -0.25, p_env_punch: 0.5 }), gain: 0.7 },
      {
        at: 85,
        gain: 0.35,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.5,
          p_env_sustain: ms(4),
          p_env_decay: ms(40),
          p_lpf_freq: 0.6,
        },
      },
    ],
  },

  card_deal: {
    description: 'El Crupier reparte una carta: "fwip" de papel que se desliza por el paño.',
    peak: 0.45,
    layers: [
      {
        at: 0,
        gain: 0.55,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.55,
          p_freq_ramp: -0.12,
          p_env_attack: ms(10),
          p_env_sustain: ms(30),
          p_env_decay: ms(70),
          p_hpf_freq: 0.28,
          p_lpf_freq: 0.75,
        },
      },
      { ...note(95, 760, 2, 18, { p_duty: 0.35, p_hpf_freq: 0.2 }), gain: 0.35 },
    ],
  },

  card_flip: {
    description: 'Se da vuelta una carta: "flap" corto, un chasquido de cartulina.',
    peak: 0.5,
    layers: [
      {
        at: 0,
        gain: 0.5,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.7,
          p_env_sustain: ms(6),
          p_env_decay: ms(34),
          p_hpf_freq: 0.32,
        },
      },
      note(4, 980, 2, 20, { p_duty: 0.3, p_freq_ramp: -0.2, p_hpf_freq: 0.2 }),
      { ...note(40, 620, 2, 22, { p_duty: 0.4, p_env_punch: 0.4 }), gain: 0.45 },
    ],
  },

  card_shuffle: {
    description: 'El Crupier baraja: "brrrrt" de cartas que se intercalan y un toque al juntarlas.',
    peak: 0.35,
    layers: [
      ...[0, 22, 42, 60, 77, 93, 108, 122, 135, 147, 158].map((at, i) => ({
        at,
        gain: 0.32 + (i % 3) * 0.06,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.62 + (i % 2) * 0.08,
          p_env_sustain: ms(3),
          p_env_decay: ms(14),
          p_hpf_freq: 0.34,
        },
      })),
      { ...note(205, 420, 4, 40, { p_duty: 0.45, p_env_punch: 0.5 }), gain: 0.5 },
      {
        at: 205,
        gain: 0.3,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.45,
          p_env_sustain: ms(4),
          p_env_decay: ms(36),
          p_lpf_freq: 0.6,
        },
      },
    ],
  },

  dice_risk: {
    description: '¡Doble o nada!: redoble grave y una nota que sube y queda en el aire.',
    peak: 0.7,
    layers: [
      ...[0, 70, 130, 180, 222, 258].map((at, i) => ({
        at,
        gain: 0.5 + i * 0.08,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(95 + i * 8),
          p_freq_ramp: -0.12,
          p_env_sustain: ms(16),
          p_env_punch: 0.6,
          p_env_decay: ms(70),
        },
      })),
      {
        at: 0,
        gain: 0.45,
        params: {
          wave_type: WAVE.saw,
          p_base_freq: hz(196),
          p_freq_ramp: 0.16,
          p_env_attack: ms(60),
          p_env_sustain: ms(200),
          p_env_decay: ms(160),
          p_lpf_freq: 0.45,
        },
      },
    ],
  },

  wheel_tick: {
    description: 'La luz de la Rueda pasa al foco siguiente: "tic" seco y corto.',
    peak: 0.45,
    layers: [
      note(0, N.A5, 5, 30, { p_duty: 0.5, p_hpf_freq: 0.15 }),
      { ...note(0, N.E6, 3, 20), gain: 0.4 },
    ],
  },

  wheel_win: {
    description: 'La Rueda frena en un premio: redoble corto y acorde de "¡ganaste!".',
    peak: 0.8,
    layers: [
      note(0, N.G5, 30, 60),
      note(70, N.G5, 30, 60),
      note(140, N.C6, 30, 60),
      note(240, N.C6, 200, 400, { p_vib_strength: 0.12, p_vib_speed: 0.5 }),
      note(240, N.E6, 200, 400, { p_vib_strength: 0.12, p_vib_speed: 0.5 }),
      note(240, N.G6, 200, 400, { p_vib_strength: 0.12, p_vib_speed: 0.5 }),
      twinkle(300, N.C7, 0.5),
      twinkle(420, N.G7, 0.4),
    ],
  },

  achievement: {
    description: 'Logro conseguido: trompetita "ta-ta-taaan" con campanitas.',
    peak: 0.8,
    layers: [
      note(0, N.G5, 40, 80),
      note(90, N.G5, 40, 80),
      note(180, N.E6, 300, 400, { p_vib_strength: 0.1, p_vib_speed: 0.45 }),
      { ...note(180, N.C6, 300, 400), gain: 0.6 },
      pad(180, N.G5, 300, 400, 0.4),
      ...bell(260, N.G6, 0.6),
      ...bell(380, N.C7, 0.5),
    ],
  },

  dealer_party: {
    description:
      'Blackjack de la casa: el Crupier festeja con un "¡miau-miau!" y una tonadita que sube.',
    peak: 0.6,
    layers: [
      ...[N.C5, N.E5, N.G5, N.C6].map((f, i) => note(i * 95, f, 40, 70, { p_duty: 0.45 })),
      note(400, N.G5, 30, 50, { p_duty: 0.45 }),
      note(490, N.C6, 110, 260, { p_duty: 0.45, p_vib_strength: 0.12, p_vib_speed: 0.5 }),
      ...[60, 330].map((at) => ({
        at,
        gain: 0.8,
        params: {
          wave_type: WAVE.saw,
          p_base_freq: hz(620),
          p_freq_ramp: 0.16,
          p_freq_dramp: -0.22,
          p_env_attack: ms(30),
          p_env_sustain: ms(90),
          p_env_decay: ms(120),
          p_lpf_freq: 0.32,
        },
      })),
    ],
  },

  dealer_angry: {
    description: 'Blackjack tuyo: el Crupier se enoja: "¡mrrraaau!" ronco, con un bufido.',
    peak: 0.6,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.saw,
          p_base_freq: hz(300),
          p_freq_ramp: 0.14,
          p_freq_dramp: -0.16,
          p_vib_strength: 0.35,
          p_vib_speed: 0.75,
          p_env_attack: ms(60),
          p_env_sustain: ms(260),
          p_env_decay: ms(260),
          p_lpf_freq: 0.3,
        },
      },
      {
        at: 0,
        gain: 0.6,
        params: {
          wave_type: WAVE.square,
          p_base_freq: hz(150),
          p_freq_ramp: 0.1,
          p_vib_strength: 0.4,
          p_vib_speed: 0.8,
          p_env_attack: ms(40),
          p_env_sustain: ms(240),
          p_env_decay: ms(200),
          p_lpf_freq: 0.22,
        },
      },
      {
        at: 120,
        gain: 0.35,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.75,
          p_env_attack: ms(60),
          p_env_sustain: ms(120),
          p_env_decay: ms(260),
          p_lpf_freq: 0.7,
          p_hpf_freq: 0.25,
        },
      },
    ],
  },

  table_thump: {
    description: 'El Crupier golpea la mesa: "¡pum!" de madera, y las fichas tintinean.',
    peak: 0.7,
    layers: [
      note(0, 120, 18, 130, { p_duty: 0.5, p_freq_ramp: -0.22, p_env_punch: 0.7, p_lpf_freq: 0.3 }),
      {
        at: 0,
        gain: 0.5,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.18,
          p_env_sustain: ms(10),
          p_env_decay: ms(90),
          p_lpf_freq: 0.3,
        },
      },
      ...[45, 80, 120].map((at, i) => ({
        ...note(at, 1900 + i * 260, 3, 30, { p_duty: 0.3, p_hpf_freq: 0.25 }),
        gain: 0.28 - i * 0.06,
      })),
    ],
  },

  guide_talk: {
    description: 'El Crupier habla en el tutorial: un "mip" suave por cada pocas letras.',
    peak: 0.28,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(470),
          p_freq_ramp: 0.2,
          p_env_attack: ms(4),
          p_env_sustain: ms(14),
          p_env_decay: ms(42),
          p_lpf_freq: 0.6,
        },
      },
    ],
  },
  lock_break: {
    description: 'Se rompe un candado de la salida: el "¡crac!" del metal y la cadena que cae.',
    peak: 0.75,
    layers: [
      note(0, 210, 14, 110, { p_duty: 0.4, p_freq_ramp: -0.25, p_env_punch: 0.8 }),
      {
        at: 0,
        gain: 0.7,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.55,
          p_env_sustain: ms(8),
          p_env_decay: ms(80),
          p_hpf_freq: 0.2,
        },
      },
      ...[240, 300, 350, 420, 510, 560].map((at, i) => ({
        ...note(at, 1500 + ((i * 370) % 900), 4, 45, { p_duty: 0.25, p_hpf_freq: 0.2 }),
        gain: 0.4 - i * 0.05,
      })),
    ],
  },

  baron_enter: {
    description: 'Aparece el Barón Zarpas: dos notas graves de órgano y un pisotón.',
    peak: 0.75,
    layers: [
      note(0, 98, 130, 160, { p_duty: 0.5, p_lpf_freq: 0.35 }),
      { ...note(0, 147, 130, 160, { p_duty: 0.5, p_lpf_freq: 0.35 }), gain: 0.6 },
      note(210, 78, 240, 420, { p_duty: 0.5, p_lpf_freq: 0.32 }),
      { ...note(210, 93, 240, 420, { p_duty: 0.5, p_lpf_freq: 0.32 }), gain: 0.7 },
      {
        at: 210,
        gain: 0.6,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.14,
          p_env_sustain: ms(14),
          p_env_decay: ms(140),
          p_lpf_freq: 0.25,
        },
      },
    ],
  },

  rain: {
    description:
      'Lluvia de la intro: "shhh" parejo que entra y se va, para encimarlo consigo mismo.',
    peak: 0.16,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.noise,
          p_base_freq: 0.82,
          p_env_attack: ms(560),
          p_env_sustain: ms(700),
          p_env_decay: ms(680),
          p_lpf_freq: 0.5,
          p_hpf_freq: 0.12,
        },
      },
    ],
  },

  neon_buzz: {
    description: 'Al neón le falla el contacto: "bzt" eléctrico cortito.',
    peak: 0.2,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.saw,
          p_base_freq: hz(118),
          p_env_sustain: ms(45),
          p_env_decay: ms(30),
          p_hpf_freq: 0.08,
          p_lpf_freq: 0.5,
        },
      },
      {
        at: 110,
        gain: 0.7,
        params: {
          wave_type: WAVE.saw,
          p_base_freq: hz(124),
          p_env_sustain: ms(70),
          p_env_decay: ms(30),
          p_hpf_freq: 0.08,
          p_lpf_freq: 0.5,
        },
      },
    ],
  },

  purr: {
    description:
      'Las máquinas del salón ronronean: "prrr" grave que entra y se va, para encimarlo.',
    peak: 0.3,
    layers: Array.from({ length: 30 }, (_, i) => {
      // Un ronroneo son unos 24 golpecitos por segundo; en el medio suenan más fuerte.
      const swell = Math.sin((Math.PI * (i + 1)) / 31);
      return hiss(i * 42, 0.1, [6, 8, 26], swell * (i % 2 === 0 ? 1 : 0.7), {
        p_lpf_freq: 0.2,
        p_lpf_resonance: 0.4,
      });
    }),
  },

  applause: {
    description: 'Aplausos con patitas: muchas palmadas blandas a destiempo, para encimarlo.',
    peak: 0.42,
    layers: Array.from({ length: 34 }, (_, i) => {
      const at = i * 38 + ((i * 53) % 29);
      const swell = Math.min(1, (i + 2) / 8, (35 - i) / 8);
      return hiss(at, 0.3 + ((i * 7) % 5) * 0.05, [1, 5, 38], swell * (0.5 + ((i * 11) % 6) / 12), {
        p_env_punch: 0.4,
        p_lpf_freq: 0.4,
        p_hpf_freq: 0.06,
      });
    }),
  },

  baron_chuckle: {
    description: 'El Barón se ríe por lo bajo: "jo, jo, jo" grave y sin apuro.',
    peak: 0.6,
    layers: [0, 210, 420].flatMap((at, i) => [
      note(at, 104 - i * 7, 46, 120, { p_duty: 0.35, p_freq_ramp: -0.12, p_lpf_freq: 0.24 }),
      hiss(at, 0.16, [10, 20, 80], 0.35, { p_lpf_freq: 0.18 }),
    ]),
  },

  quill: {
    description: 'La pluma raspa el papel: "sk, skrr" seco y cortito.',
    peak: 0.24,
    layers: [
      hiss(0, 0.62, [12, 26, 40], 1, { p_hpf_freq: 0.34, p_freq_ramp: 0.12 }),
      hiss(96, 0.7, [18, 44, 54], 0.8, { p_hpf_freq: 0.36, p_freq_ramp: -0.1 }),
    ],
  },

  candle_out: {
    description: 'Se apaga la vela: un soplido y el "fss" de la mecha.',
    peak: 0.4,
    layers: [
      hiss(0, 0.3, [70, 60, 170], 1, { p_lpf_freq: 0.3 }),
      hiss(230, 0.8, [10, 40, 260], 0.3, { p_hpf_freq: 0.4 }),
    ],
  },

  lock_close: {
    description: 'Se cierra un candado de la salida: la cadena se tensa y "¡clac!".',
    peak: 0.7,
    layers: [
      ...[0, 32, 62].map((at, i) => ({
        ...note(at, 1700 - i * 190, 4, 34, { p_duty: 0.25, p_hpf_freq: 0.2 }),
        gain: 0.3,
      })),
      note(96, 150, 22, 130, { p_duty: 0.45, p_freq_ramp: -0.2, p_env_punch: 0.8 }),
      { ...note(100, 640, 6, 90, { p_duty: 0.3 }), gain: 0.4 },
      hiss(96, 0.42, [0, 8, 70], 0.6, { p_hpf_freq: 0.1 }),
    ],
  },

  light_on: {
    description: 'Se prende un reflector: "¡clonc!" de llave grande y un zumbido que se asienta.',
    peak: 0.6,
    layers: [
      note(0, 96, 26, 170, { p_duty: 0.5, p_freq_ramp: -0.12, p_env_punch: 0.8, p_lpf_freq: 0.4 }),
      hiss(0, 0.34, [0, 10, 90], 0.6),
      { ...note(30, 118, 160, 420, { wave_type: WAVE.saw, p_lpf_freq: 0.2 }), gain: 0.35 },
    ],
  },

  birds: {
    description: 'Pajaritos a la mañana: gorjeos agudos y cortos, de a dos y de a tres.',
    peak: 0.3,
    layers: [
      [0, 2300, 0.32],
      [90, 2650, 0.36],
      [180, 2450, 0.3],
      [620, 3100, -0.3],
      [720, 3300, -0.34],
      [1180, 2500, 0.34],
      [1270, 2900, 0.3],
      [1360, 2600, 0.36],
    ].map(([at = 0, freq = 0, ramp = 0], i) => ({
      ...note(at, freq, 18, 60, { wave_type: WAVE.sine, p_freq_ramp: ramp }),
      gain: i > 2 && i < 5 ? 0.5 : 0.9,
    })),
  },

  dealer_arrive: {
    description: 'Llega el crupier: silbidito simpático de dos notas.',
    peak: 0.6,
    layers: [
      {
        at: 0,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(N.E6),
          p_freq_ramp: 0.12,
          p_env_sustain: ms(70),
          p_env_decay: ms(60),
          p_vib_strength: 0.15,
          p_vib_speed: 0.6,
        },
      },
      {
        at: 170,
        params: {
          wave_type: WAVE.sine,
          p_base_freq: hz(N.B5),
          p_freq_ramp: 0.08,
          p_env_sustain: ms(140),
          p_env_decay: ms(140),
          p_vib_strength: 0.15,
          p_vib_speed: 0.6,
        },
      },
    ],
  },
};
