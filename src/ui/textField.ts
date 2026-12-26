/**
 * Un campo de texto de verdad encima del juego. El juego es un solo dibujo (el canvas) y ahí no se
 * puede seleccionar ni pegar: para eso se pone un `<textarea>` de HTML justo sobre su lugar en la
 * ventana, y se mueve con ella si la pantalla cambia de tamaño. Su estilo está en style.css.
 */
import { Scale, type Scene } from 'phaser';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { PALETTE } from '../../art/palette';

/** Alto de la letra, en píxeles del juego. */
const FONT_PX = 8;

export interface TextFieldOptions {
  /** Dónde va, en coordenadas del juego (640×360). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Qué es, para los lectores de pantalla. */
  label: string;
  value?: string;
  placeholder?: string;
  readOnly?: boolean;
  onEnter?: () => void;
  onEsc?: () => void;
}

export class TextField {
  private readonly el = document.createElement('textarea');
  private readonly place = (): void => this.layout();

  constructor(
    private readonly scene: Scene,
    private readonly opts: TextFieldOptions,
  ) {
    const { el } = this;
    el.className = 'gc-field';
    el.value = opts.value ?? '';
    el.placeholder = opts.placeholder ?? '';
    el.readOnly = opts.readOnly ?? false;
    el.spellcheck = false;
    el.autocomplete = 'off';
    el.setAttribute('aria-label', opts.label);
    for (const name of ['night_1', 'gold_2', 'cream', 'grey_2', 'gold_3', 'ink'] as const) {
      el.style.setProperty(`--${name}`, PALETTE[name]);
    }
    el.addEventListener('keydown', (e) => {
      // Lo que se escribe aquí no le llega al juego.
      e.stopPropagation();
      if (e.key === 'Escape') opts.onEsc?.();
      if (e.key === 'Enter' && opts.onEnter) {
        e.preventDefault();
        opts.onEnter();
      }
    });
    el.addEventListener('keyup', (e) => e.stopPropagation());
    document.body.append(el);
    this.layout();
    scene.scale.on(Scale.Events.RESIZE, this.place);
    el.focus();
    if (opts.readOnly) el.select();
  }

  get value(): string {
    return this.el.value;
  }

  /** Copia todo el texto. `false` si el navegador no dejó: queda seleccionado para hacerlo a mano. */
  async copy(): Promise<boolean> {
    this.el.focus();
    this.el.select();
    try {
      await navigator.clipboard.writeText(this.el.value);
      return true;
    } catch {
      // Sin permiso (p. ej. dentro de la página de itch.io): la forma vieja, con lo seleccionado.
      try {
        return document.execCommand('copy');
      } catch {
        return false;
      }
    }
  }

  destroy(): void {
    this.scene.scale.off(Scale.Events.RESIZE, this.place);
    this.el.remove();
  }

  private layout(): void {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / SCREEN.width;
    const { x, y, w, h } = this.opts;
    Object.assign(this.el.style, {
      left: `${canvas.left + x * k}px`,
      top: `${canvas.top + y * k}px`,
      width: `${w * k}px`,
      height: `${h * k}px`,
      fontSize: `${FONT_PX * k}px`,
      borderWidth: `${k}px`,
      padding: `${3 * k}px`,
    });
  }
}
