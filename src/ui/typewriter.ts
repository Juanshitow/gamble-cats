/**
 * Texto que se escribe letra por letra, como si alguien hablara: pausas en los signos y la boca que
 * se abre y se cierra. Funciones puras y un relojito, sin Phaser: se prueban aparte.
 */

/** Cuánto tarda cada letra, y la pausa que dejan los signos (ms). */
export const TYPE_MS = 24;
const PAUSE_MS: Readonly<Record<string, number>> = {
  ',': 110,
  ':': 150,
  ';': 150,
  '.': 230,
  '!': 230,
  '?': 230,
  '…': 260,
};
/** La boca cambia cada tanto mientras habla. */
const MOUTH_MS = 85;
const MOUTHS = ['say', 'shout', 'say', 'rest'] as const;
/** Suena un "miau" cortito cada tantas letras. */
const BLIP_EVERY = 3;

const LETTER = /[\p{L}\p{N}]/u;

/** Parte el texto en renglones que entran en `width`, sin mover palabras mientras se escribe. */
export function wrapText(text: string, width: number, measure: (line: string) => number): string {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line === '' ? word : `${line} ${word}`;
    if (line !== '' && measure(longer) > width) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  if (line !== '') lines.push(line);
  return lines.join('\n');
}

export class Typewriter {
  /** Letras ya escritas. */
  private shown = 0;
  /** Lo que falta para la próxima letra. */
  private wait = 0;
  private letters = 0;
  private elapsed = 0;

  constructor(readonly text: string) {}

  get done(): boolean {
    return this.shown >= this.text.length;
  }

  get visible(): string {
    return this.text.slice(0, this.shown);
  }

  /** La boca en este momento: cerrada en las pausas y al terminar. */
  get mouth(): (typeof MOUTHS)[number] {
    if (this.done || this.wait > TYPE_MS) return 'rest';
    return MOUTHS[Math.floor(this.elapsed / MOUTH_MS) % MOUTHS.length] ?? 'rest';
  }

  /** Avanza; devuelve cuántos "miaus" tocan. */
  advance(ms: number): number {
    if (this.done) return 0;
    this.elapsed += ms;
    this.wait -= ms;
    let blips = 0;
    while (this.wait <= 0 && !this.done) {
      const ch = this.text.charAt(this.shown);
      this.shown++;
      if (LETTER.test(ch) && this.letters++ % BLIP_EVERY === 0) blips++;
      // Varios signos juntos ("¡...!", "?!") hacen una sola pausa, en el último.
      const next = this.text.charAt(this.shown);
      this.wait += TYPE_MS + (PAUSE_MS[next] === undefined ? (PAUSE_MS[ch] ?? 0) : 0);
    }
    return blips;
  }

  finish(): void {
    this.shown = this.text.length;
    this.wait = 0;
  }
}
