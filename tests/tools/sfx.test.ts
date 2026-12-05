import { describe, expect, it } from 'vitest';
import { encodeWav, finish, mixLayers, seedFromText } from '../../tools/lib/sfx';
import { hz, ms } from '../../tools/sfx-presets';

describe('npm run sfx: piezas puras', () => {
  it('mezcla capas cada una desde su posición', () => {
    const out = mixLayers([
      { samples: [1, 1], offset: 0, gain: 0.5 },
      { samples: [1, 1], offset: 1, gain: 1 },
    ]);
    expect([...out]).toEqual([0.5, 1.5, 1]);
  });

  it('recorta el silencio final, normaliza al pico y cae a 0 al final', () => {
    const out = finish(Float64Array.from([0.2, -0.5, 0.25, 0, 0]), 0.8, 1);
    expect(out.length).toBe(3);
    expect(Math.max(...[...out].map(Math.abs))).toBeCloseTo(0.8);
    expect(out[2]).toBe(0);
  });

  it('el .wav lleva una cabecera PCM de 16 bits mono correcta', () => {
    const wav = encodeWav([0, 1, -1], 44100);
    const view = new DataView(wav.buffer);
    const text = (at: number) => String.fromCharCode(...wav.slice(at, at + 4));
    expect(text(0)).toBe('RIFF');
    expect(text(8)).toBe('WAVE');
    expect(view.getUint32(24, true)).toBe(44100);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(6);
    expect(view.getInt16(46, true)).toBe(32767);
    expect(view.getInt16(48, true)).toBe(-32767);
  });

  it('la semilla de cada sonido es estable (los .wav no cambian al regenerar)', () => {
    expect(seedFromText('click_pop#0')).toBe(seedFromText('click_pop#0'));
    expect(seedFromText('click_pop#0')).not.toBe(seedFromText('click_pop#1'));
  });

  it('hz() y ms() traducen a parámetros de sfxr', () => {
    // sfxr: Hz = 3528 × (p² + 0.001); duración = p² × 100000 muestras a 44,1 kHz.
    const p = hz(880);
    expect(3528 * (p * p + 0.001)).toBeCloseTo(880);
    const d = ms(100);
    expect((d * d * 100_000) / 44.1).toBeCloseTo(100);
  });
});
