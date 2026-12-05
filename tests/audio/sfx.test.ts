import { describe, expect, it } from 'vitest';
import {
  ClickStreak,
  PITCH_VARIANCE,
  STREAK_MAX,
  STREAK_WINDOW_MS,
  SfxPlayer,
  VOICES_PER_SOUND,
  type VoiceLike,
} from '../../src/audio/sfx';
import { createRng } from '../../src/core/rng';
import type { Volume } from '../../src/core/state';

class FakeVoice implements VoiceLike {
  isPlaying = false;
  plays: { rate: number; volume: number }[] = [];
  play(config: { rate: number; volume: number }): boolean {
    this.isPlaying = true;
    this.plays.push(config);
    return true;
  }
  stop(): boolean {
    this.isPlaying = false;
    return true;
  }
}

function setup(volume: Volume = { master: 1, sfx: 1, music: 1 }) {
  const voices: FakeVoice[] = [];
  let time = 0;
  const player = new SfxPlayer(
    {
      add: () => {
        const v = new FakeVoice();
        voices.push(v);
        return v;
      },
    },
    () => volume,
    createRng(1),
    () => time++,
  );
  return { player, voices };
}

describe('SfxPlayer', () => {
  it('varía el tono al azar dentro de ±8%', () => {
    const { player, voices } = setup();
    for (let i = 0; i < 200; i++) {
      player.play('click_pop');
      for (const v of voices) v.isPlaying = false; // terminó de sonar
    }
    const rates = voices.flatMap((v) => v.plays.map((p) => p.rate));
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(1 - PITCH_VARIANCE);
    expect(Math.max(...rates)).toBeLessThanOrEqual(1 + PITCH_VARIANCE);
    expect(new Set(rates).size).toBeGreaterThan(100);
  });

  it('sin variación y con tono propio, suena exacto', () => {
    const { player, voices } = setup();
    player.play('coin', { pitch: 1.5, vary: false });
    expect(voices[0]?.plays[0]?.rate).toBe(1.5);
  });

  it('nunca más de 4 copias del mismo sonido: la quinta reinicia la más vieja', () => {
    const { player, voices } = setup();
    for (let i = 0; i < VOICES_PER_SOUND + 1; i++) player.play('coin');
    expect(voices).toHaveLength(VOICES_PER_SOUND);
    expect(voices[0]?.plays).toHaveLength(2);
    player.play('egg_drop');
    expect(voices).toHaveLength(VOICES_PER_SOUND + 1); // otro sonido tiene sus propias voces
  });

  it('reutiliza una voz que ya terminó en vez de crear otra', () => {
    const { player, voices } = setup();
    player.play('coin');
    voices[0]!.isPlaying = false;
    player.play('coin');
    expect(voices).toHaveLength(1);
  });

  it('volumen = maestro × efectos × el del sonido; en 0 no suena', () => {
    const { player, voices } = setup({ master: 0.5, sfx: 0.5, music: 1 });
    player.play('coin', { volume: 0.8 });
    expect(voices[0]?.plays[0]?.volume).toBeCloseTo(0.2);
    const muted = setup({ master: 0, sfx: 1, music: 1 });
    muted.player.play('coin');
    expect(muted.voices).toHaveLength(0);
  });
});

describe('ClickStreak (el pop sube de tono con clicks rápidos)', () => {
  it('sube con clicks seguidos y vuelve a 0 si pasa la ventana', () => {
    const s = new ClickStreak();
    expect(s.hit(0)).toBe(0);
    expect(s.hit(200)).toBe(1);
    expect(s.hit(200 + STREAK_WINDOW_MS)).toBe(2);
    expect(s.hit(200 + 2 * STREAK_WINDOW_MS + 1)).toBe(0);
  });

  it('el tono sube hasta un tope', () => {
    expect(ClickStreak.pitch(0)).toBe(1);
    expect(ClickStreak.pitch(STREAK_MAX)).toBeCloseTo(1.5);
    expect(ClickStreak.pitch(STREAK_MAX * 3)).toBe(ClickStreak.pitch(STREAK_MAX));
  });
});
