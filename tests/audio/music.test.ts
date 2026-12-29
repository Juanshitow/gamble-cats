import { describe, expect, it } from 'vitest';
import { cueAt, frenzyLeft, nextMark, Soundtrack } from '../../src/audio/music';
import type { Buff, Volume } from '../../src/core/state';
import { barSeconds, loopSeconds, MUSIC, type MusicId } from '../../src/data/music';
import { ENDING_PAGES, INTRO_PAGES } from '../../src/data/story';

const VOLUME: Volume = { master: 1, sfx: 1, music: 0.5 };
const frenzy = (msLeft: number, source = 'frenzy'): Buff =>
  ({ source, stat: 'money', mult: 5, msLeft, durationMs: msLeft }) as unknown as Buff;

class FakeParam {
  value = 0;
  ramps: [number, number][] = [];
  setValueAtTime(): void {}
  cancelScheduledValues(): void {}
  setTargetAtTime(value: number): void {
    this.value = value;
  }
  linearRampToValueAtTime(value: number, at: number): void {
    this.ramps.push([value, at]);
  }
}
class FakeSource {
  buffer: { id: MusicId } | null = null;
  onended: (() => void) | null = null;
  at = -1;
  offset = -1;
  stopAt = Infinity;
  connect<T>(node: T): T {
    return node;
  }
  disconnect(): void {}
  start(at: number, offset: number): void {
    this.at = at;
    this.offset = offset;
  }
  stop(at: number): void {
    this.stopAt = at;
  }
}

/** Un sonido de mentira: anota qué canción se programó, a qué segundo y desde qué parte. */
function setup() {
  const sources: FakeSource[] = [];
  const filter = { type: '', frequency: new FakeParam(), connect: <T>(node: T): T => node };
  const context = {
    currentTime: 0,
    createGain: () => ({
      gain: new FakeParam(),
      connect: <T>(node: T): T => node,
      disconnect: () => undefined,
    }),
    createBiquadFilter: () => filter,
    createBufferSource: () => {
      const source = new FakeSource();
      sources.push(source);
      return source;
    },
    decodeAudioData: (data: { id: MusicId }) => Promise.resolve(data),
  };
  const loaded: MusicId[] = [];
  const music = new Soundtrack(
    { context: context as unknown as AudioContext, destination: {} as AudioNode },
    (id) => {
      loaded.push(id);
      return Promise.resolve({ id } as unknown as ArrayBuffer);
    },
  );
  /** Un cuadro del juego en ese segundo, y lo que tarda en bajar. */
  const at = async (seconds: number, buffs: Buff[] = []): Promise<void> => {
    context.currentTime = seconds;
    music.update(buffs, VOLUME);
    for (let i = 0; i < 12; i++) await Promise.resolve();
  };
  const of = (id: MusicId): FakeSource[] => sources.filter((s) => s.buffer?.id === id);
  return { music, at, of, loaded, filter, sources };
}

describe('Soundtrack', () => {
  it('toca el salón, y cada vuelta empieza justo donde termina la anterior', async () => {
    const { music, at, of } = setup();
    await at(0);
    expect(music.playing).toBe('lounge');
    const [first, second] = of('lounge');
    expect(first?.offset).toBe(0);
    expect((second?.at ?? 0) - (first?.at ?? 0)).toBeCloseTo(loopSeconds('lounge'), 6);
    // Al apagarse la primera queda programada la tercera.
    first?.onended?.();
    expect((of('lounge')[2]?.at ?? 0) - (second?.at ?? 0)).toBeCloseTo(loopSeconds('lounge'), 6);
  });

  it('el Frenesí entra sobre un pulso del salón, que se calla cuando explota', async () => {
    const { music, at, of } = setup();
    await at(0);
    await at(10.3, [frenzy(20_000)]);
    expect(music.playing).toBe('chase');
    const calm = of('lounge')[0] as FakeSource;
    const chase = of('chase')[0] as FakeSource;
    const beats = (chase.at - calm.at) / (barSeconds('lounge') / 4);
    expect(beats).toBeCloseTo(Math.round(beats), 6);
    expect(chase.at).toBeGreaterThan(10.3);
    expect(chase.at).toBeLessThan(10.9);
    expect(chase.offset).toBe(0);
    expect(calm.stopAt).toBeGreaterThan(chase.at + MUSIC.chase.leadIn);
    expect(calm.stopAt).toBeLessThan(chase.at + MUSIC.chase.leadIn + 0.3);
    // La segunda vuelta ya no lleva la entrada.
    expect(of('chase')[1]?.offset).toBe(MUSIC.chase.leadIn);
  });

  it('un Frenesí corto entra por la mitad del redoble', async () => {
    const { at, of } = setup();
    await at(0);
    await at(5, [frenzy(10_000, 'click_frenzy')]);
    expect(of('chase')[0]?.offset).toBeCloseTo(MUSIC.chase.leadIn / 2, 6);
  });

  it('al terminar vuelve la calma, desde el compás que seguía', async () => {
    const { music, at, of } = setup();
    await at(0);
    await at(10.3, [frenzy(20_000)]);
    await at(30.4);
    expect(music.playing).toBe('lounge');
    const chase = of('chase')[0] as FakeSource;
    const back = of('lounge')[2] as FakeSource;
    const bars = (back.at - chase.at - MUSIC.chase.leadIn) / barSeconds('chase');
    expect(bars).toBeCloseTo(Math.round(bars), 6);
    expect(back.at - 30.4).toBeLessThan(barSeconds('chase') + 0.1);
    // Explotó justo al cerrar el sexto compás: sigue en el séptimo.
    expect(back.offset / barSeconds('lounge')).toBeCloseTo(6, 6);
  });

  it('el Barón manda sobre el Frenesí, y la historia sobre todos', async () => {
    const { music, at, loaded } = setup();
    await at(0);
    music.setGuest('baron');
    await at(1, [frenzy(20_000)]);
    expect(music.playing).toBe('baron');
    expect(music.arriving).toBe(false);
    music.setStory(null);
    await at(2, [frenzy(20_000)]);
    expect(music.playing).toBe('');
    music.setStory({ track: 'dawn' });
    await at(3);
    expect(music.playing).toBe('dawn');
    music.setStory(undefined);
    music.setGuest(null);
    await at(4);
    expect(music.playing).toBe('lounge');
    expect(new Set(loaded).size).toBe(loaded.length);
  });

  it('desde la calle se oye apagada, y al entrar se destapa sin volver a empezar', async () => {
    const { music, at, of, filter } = setup();
    music.setStory({ track: 'lounge', muffled: true });
    await at(0);
    expect(music.playing).toBe('lounge (de lejos)');
    music.setStory({ track: 'lounge' });
    await at(3);
    expect(filter.frequency.value).toBeGreaterThan(10_000);
    expect(of('lounge')).toHaveLength(2);
  });

  it('sin sonido, o si no baja, se juega igual', async () => {
    const silent = new Soundtrack(null, () => Promise.reject(new Error('no')));
    silent.update([], VOLUME);
    expect(silent.playing).toBe('');
    expect(await silent.load('lounge')).toBeNull();
  });
});

describe('cuándo suena cada una', () => {
  it('solo cuentan los buffs de Frenesí y Hora Feliz', () => {
    expect(frenzyLeft([])).toBe(0);
    expect(frenzyLeft([frenzy(3000, 'otra_cosa')])).toBe(0);
    expect(frenzyLeft([frenzy(3000), frenzy(8000, 'happy_hour')])).toBe(8000);
  });

  it('el próximo pulso nunca queda atrás', () => {
    expect(nextMark(1, 0.5, 1.2)).toBeCloseTo(1.5, 6);
    expect(nextMark(1, 0.5, 1.5)).toBeCloseTo(1.5, 6);
  });

  it('la historia: se oye de lejos, llega el Barón, se corta y amanece', () => {
    const intro = (page: number, step = 0) => cueAt(INTRO_PAGES, page, step);
    expect(intro(0)).toEqual({ track: 'lounge', muffled: true });
    expect(intro(3, 2)).toEqual({ track: 'lounge' });
    expect(intro(4)).toEqual({ track: 'baron' });
    expect(intro(7, 2)).toEqual({ track: 'baron' });
    const ending = (page: number, step = 0) => cueAt(ENDING_PAGES, page, step);
    expect(ending(0, 2)).toEqual({ track: 'baron' });
    expect(ending(1, 0)).toEqual({ track: 'baron' });
    expect(ending(1, 1)).toBeNull();
    expect(ending(3, 0)).toBeNull();
    expect(ending(3, 1)).toEqual({ track: 'dawn' });
    expect(ending(5, 2)).toEqual({ track: 'dawn' });
  });
});
