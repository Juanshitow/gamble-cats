/**
 * Contador que "rueda": en vez de saltar al valor nuevo, el número sube poco a poco (un tween de
 * número). Si el salto es de varios órdenes de magnitud, interpola en escala logarítmica para que
 * se vean pasar las cifras y no se quede casi todo el tiempo en el valor final.
 */
import Decimal from 'break_eternity.js';
import type { Scene } from 'phaser';

const ROLL_MS = 450;
/** A partir de cuántas veces más grande el salto se interpola en escala logarítmica. */
const LOG_RATIO = 10;

export class RollingCounter {
  private shown: Decimal;
  private from: Decimal;
  private target: Decimal;
  private tween: Phaser.Tweens.Tween | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly text: Phaser.GameObjects.BitmapText,
    private readonly format: (value: Decimal) => string,
    initial: Decimal,
  ) {
    this.shown = initial;
    this.from = initial;
    this.target = initial;
    this.render();
  }

  get value(): Decimal {
    return this.target;
  }

  /** Va hacia `value`. Con `instant` salta directo (al cargar o cambiar de idioma). */
  setValue(value: Decimal, instant = false): void {
    this.target = value;
    this.tween?.stop();
    this.tween = null;
    if (instant || value.eq(this.shown)) {
      this.shown = value;
      this.render();
      return;
    }
    this.from = this.shown;
    const useLog =
      this.from.gt(0) && value.gt(0) && value.div(this.from).abs().gte(LOG_RATIO) === true;
    this.tween = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ROLL_MS,
      ease: 'Cubic.easeOut',
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 1;
        this.shown = useLog
          ? Decimal.pow(10, this.from.log10().add(value.log10().sub(this.from.log10()).mul(t)))
          : this.from.add(value.sub(this.from).mul(t));
        this.render();
      },
      onComplete: () => {
        this.shown = value;
        this.tween = null;
        this.render();
      },
    });
  }

  /** Vuelve a escribir el texto (p. ej. si cambió la notación). */
  render(): void {
    this.text.setText(this.format(this.shown));
  }
}
