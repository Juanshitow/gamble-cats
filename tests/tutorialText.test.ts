/** Los textos del tutorial: existen en los dos idiomas y entran en el cuadro del Crupier. */
import { describe, expect, it } from 'vitest';
import { guideTextWidth } from '../art/backgrounds/guideLayout';
import { measureText } from '../art/fonts/dsl';
import gcSmall from '../art/fonts/gc_small';
import { LESSONS } from '../src/data/tutorial';
import en from '../src/i18n/en.json';
import es from '../src/i18n/es.json';
import { Typewriter, TYPE_MS, wrapText } from '../src/ui/typewriter';

const MAX_LINES = 3;
const measure = (line: string): number => measureText(gcSmall, line);

describe.each([
  ['es', es.guide],
  ['en', en.guide],
] as const)('textos del Crupier (%s)', (_lang, guide) => {
  it.each(LESSONS.map((l) => [l.id, l] as const))(
    '%s: un texto por paso, y entra',
    (id, lesson) => {
      const texts: Record<string, string> = guide[id];
      expect(Object.keys(texts)).toHaveLength(lesson.steps.length);
      lesson.steps.forEach((step, i) => {
        const text = texts[String(i + 1)];
        expect(text, `guide.${id}.${i + 1}`).toBeTruthy();
        const width = guideTextWidth(step.boxOnTop ? 'top' : 'bottom');
        const lines = wrapText(text ?? '', width, measure).split('\n');
        expect(lines.length, text).toBeLessThanOrEqual(MAX_LINES);
        for (const line of lines) expect(measure(line), line).toBeLessThanOrEqual(width);
      });
    },
  );
});

describe('la máquina de escribir', () => {
  it('escribe de a una letra y termina con el texto entero', () => {
    const tw = new Typewriter('Hola');
    tw.advance(1);
    expect(tw.visible).toBe('H');
    tw.advance(TYPE_MS);
    expect(tw.visible).toBe('Ho');
    tw.advance(TYPE_MS * 10);
    expect(tw.visible).toBe('Hola');
    expect(tw.done).toBe(true);
    expect(tw.advance(1000)).toBe(0);
  });

  it('hace una pausa en los signos, con la boca cerrada', () => {
    const tw = new Typewriter('Oh, sí');
    tw.advance(1 + TYPE_MS * 2);
    expect(tw.visible).toBe('Oh,');
    expect(tw.mouth).toBe('rest');
    tw.advance(TYPE_MS);
    expect(tw.visible).toBe('Oh,');
  });

  it('un click la completa', () => {
    const tw = new Typewriter('Un texto largo.');
    tw.advance(1);
    tw.finish();
    expect(tw.visible).toBe('Un texto largo.');
    expect(tw.mouth).toBe('rest');
  });

  it('no parte palabras entre renglones', () => {
    expect(wrapText('uno dos tres', 7, (s) => s.length)).toBe('uno dos\ntres');
  });
});
