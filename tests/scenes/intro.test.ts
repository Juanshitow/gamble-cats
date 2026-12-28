/** La intro y el final: cada paso tiene su texto en los dos idiomas y entra en la franja; los parpadeos pasan de a uno. */
import { describe, expect, it } from 'vitest';
import { INTRO_FRAME } from '../../art/backgrounds/introLayout';
import { measureText } from '../../art/fonts/dsl';
import gcSmall from '../../art/fonts/gc_small';
import { createRng } from '../../src/core/rng';
import { ENDING_PAGES, INTRO_PAGES, type StoryPageId } from '../../src/data/story';
import en from '../../src/i18n/en.json';
import es from '../../src/i18n/es.json';
import { beatAt, NowAndThen } from '../../src/scenes/intro/page';

/** Lugar que se guarda para la flechita de seguir. */
const ARROW_W = 24;

interface Page {
  readonly id: StoryPageId;
  readonly steps: readonly (readonly number[])[];
}
type Texts = Readonly<Partial<Record<string, Record<string, string>>>>;
/** Los números del final, en una partida larguísima. */
const VARS: Readonly<Record<string, string>> = {
  '{time}': '128 h 45 min',
  '{clicks}': '1.234.567',
  '{eggs}': '123.456',
};

describe.each<[string, readonly Page[], Texts]>([
  ['la intro (es)', INTRO_PAGES, es.intro],
  ['la intro (en)', INTRO_PAGES, en.intro],
  ['el final (es)', ENDING_PAGES, es.ending],
  ['el final (en)', ENDING_PAGES, en.ending],
])('textos de %s', (_name, pages, story) => {
  it('hay textos para todas las páginas, y ninguno de más', () => {
    expect(Object.keys(story)).toEqual(pages.map((p) => p.id));
  });

  it.each(pages.map((p) => [p.id, p] as const))('%s: un texto por renglón', (id, page) => {
    const texts = story[id] ?? {};
    const lines = page.steps.flat().map(String);
    expect(Object.keys(texts)).toEqual(lines);
    for (const n of lines) {
      const text = (texts[n] ?? '').replace(/\{\w+\}/g, (v) => VARS[v] ?? '');
      expect(text).not.toBe('');
      expect(measureText(gcSmall, text), text).toBeLessThanOrEqual(
        INTRO_FRAME.caption.w - ARROW_W * 2,
      );
    }
    for (const step of page.steps) expect(step.length).toBeLessThanOrEqual(2);
  });
});

describe('lo que pasa cada tanto', () => {
  const BLINK = [
    [1, 50],
    [2, 100],
  ] as const;

  it('recorre los cuadros en orden y termina', () => {
    expect([0, 49, 50, 149, 150].map((t) => beatAt(BLINK, t))).toEqual([1, 1, 2, 2, null]);
  });

  it('nunca pasan dos cosas a la vez, y todas llegan a pasar', () => {
    const sometimes = new NowAndThen({ a: BLINK, b: BLINK }, [200, 400], createRng(7));
    const seen = new Set<string>();
    for (let now = 0; now < 20_000; now += 16) {
      const [a, b] = [sometimes.frame('a', now), sometimes.frame('b', now)];
      expect(a > 0 && b > 0).toBe(false);
      if (a > 0) seen.add('a');
      if (b > 0) seen.add('b');
    }
    expect([...seen].sort()).toEqual(['a', 'b']);
  });
});
