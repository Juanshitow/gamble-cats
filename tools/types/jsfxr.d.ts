// Tipos mínimos de jsfxr (el paquete no trae los suyos). Solo lo que usa tools/build-sfx.ts.
declare module 'jsfxr' {
  /** Parámetros de sfxr (todos entre 0 y 1, salvo los marcados como "con signo" en -1..1). */
  export interface SfxrParams {
    wave_type: number;
    p_env_attack: number;
    p_env_sustain: number;
    p_env_punch: number;
    p_env_decay: number;
    p_base_freq: number;
    p_freq_limit: number;
    p_freq_ramp: number;
    p_freq_dramp: number;
    p_vib_strength: number;
    p_vib_speed: number;
    p_arp_mod: number;
    p_arp_speed: number;
    p_duty: number;
    p_duty_ramp: number;
    p_repeat_speed: number;
    p_pha_offset: number;
    p_pha_ramp: number;
    p_lpf_freq: number;
    p_lpf_ramp: number;
    p_lpf_resonance: number;
    p_hpf_freq: number;
    p_hpf_ramp: number;
    sound_vol: number;
    sample_rate: number;
    sample_size: number;
  }

  export interface SfxrWave {
    /** Muestras en coma flotante, aproximadamente entre -1 y 1. */
    buffer: number[];
    clipping: number;
  }

  export const sfxr: {
    toWave(params: SfxrParams): SfxrWave;
  };
}
