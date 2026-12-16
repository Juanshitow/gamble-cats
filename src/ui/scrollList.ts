/**
 * Lista que se desplaza de a una línea (rueda del mouse o flechas) y nunca corta una línea a la
 * mitad: así no hace falta recortar con máscaras y todo queda en la grilla de píxeles. Las líneas
 * que no entran se esconden. La usan el Catdex y la Tienda.
 *
 * El desplazamiento vive en un objeto de quien la usa (`memory`), así se recuerda aunque la lista
 * se reconstruya (al cambiar de pestaña o de idioma).
 */
import { Scenes, type Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import { makeButton } from './button';

export interface ScrollLine {
  container: Phaser.GameObjects.Container;
  height: number;
}

/** La barra de desplazamiento va pegada al borde derecho de la vista. */
const SCROLLBAR = { inset: 5, w: 3, arrowH: 6 } as const;

export class ScrollList<L extends ScrollLine = ScrollLine> {
  readonly lines: L[] = [];
  private parts: {
    thumb: Phaser.GameObjects.Rectangle;
    up: Phaser.GameObjects.Image;
    down: Phaser.GameObjects.Image;
  } | null = null;

  /**
   * @param page contenedor donde van las líneas (su (0,0) es la esquina de la vista)
   * @param view tamaño de la vista
   * @param onScroll se llama después de desplazar (p. ej. para actualizar puntos de `npm run snap`)
   */
  constructor(
    private readonly scene: Scene,
    private readonly page: Phaser.GameObjects.Container,
    private readonly view: { w: number; h: number },
    private readonly memory: { offset: number },
    private readonly onScroll: () => void = () => {},
  ) {}

  add(line: L): void {
    this.lines.push(line);
    this.page.add(line.container);
  }

  /** Llamar después de agregar todas las líneas: ajusta el desplazamiento y arma la barra. */
  finish(): void {
    this.memory.offset = Math.min(this.memory.offset, this.maxOffset());
    this.buildScrollbar();
    this.layout();
  }

  scroll(delta: number): void {
    const next = Math.max(0, Math.min(this.maxOffset(), this.memory.offset + delta));
    if (next === this.memory.offset) return;
    this.memory.offset = next;
    this.layout();
    this.onScroll();
  }

  /** Dónde están las flechas (relativo a la vista), si hay barra. */
  arrows(): { up: { x: number; y: number }; down: { x: number; y: number } } | null {
    if (!this.parts) return null;
    const x = this.view.w - SCROLLBAR.inset + 1;
    return { up: { x, y: 3 }, down: { x, y: this.view.h - 3 } };
  }

  /** Cuántas líneas entran desde `offset` sin cortar ninguna. */
  private visibleFrom(offset: number): number {
    let used = 0;
    let n = 0;
    for (const line of this.lines.slice(offset)) {
      if (used + line.height > this.view.h) break;
      used += line.height;
      n++;
    }
    return n;
  }

  /** El desplazamiento más grande que todavía llena la vista. */
  private maxOffset(): number {
    for (let offset = 0; offset < this.lines.length; offset++) {
      if (offset + this.visibleFrom(offset) >= this.lines.length) return offset;
    }
    return 0;
  }

  private layout(): void {
    const { offset } = this.memory;
    const visible = this.visibleFrom(offset);
    let y = 0;
    this.lines.forEach((line, i) => {
      const show = i >= offset && i < offset + visible;
      line.container.setVisible(show);
      if (!show) return;
      line.container.setY(y);
      y += line.height;
    });
    this.renderScrollbar();
  }

  private buildScrollbar(): void {
    if (this.maxOffset() === 0) return;
    const s = this.scene;
    const x = this.view.w - SCROLLBAR.inset;
    const trackTop = SCROLLBAR.arrowH + 2;
    const trackH = this.view.h - 2 * trackTop;
    const track = s.add
      .rectangle(x, trackTop, SCROLLBAR.w, trackH, paletteInt('night_1'))
      .setOrigin(0, 0);
    const thumb = s.add
      .rectangle(x, trackTop, SCROLLBAR.w, 4, paletteInt('gold_2'))
      .setOrigin(0, 0);
    const arrow = frameName('ui_arrow', 'default', 0);
    const up = s.add.image(x + 1, 3, ATLAS.key, arrow);
    const down = s.add.image(x + 1, this.view.h - 3, ATLAS.key, arrow).setFlipY(true);
    makeButton(up, () => this.scroll(-1));
    makeButton(down, () => this.scroll(1));
    this.page.add([track, thumb, up, down]);
    this.parts = { thumb, up, down };
  }

  private renderScrollbar(): void {
    const parts = this.parts;
    if (!parts || !parts.thumb.active) return;
    const trackTop = SCROLLBAR.arrowH + 2;
    const trackH = this.view.h - 2 * trackTop;
    const total = this.lines.length;
    const { offset } = this.memory;
    const visible = this.visibleFrom(offset);
    const h = Math.max(4, Math.round((trackH * visible) / total));
    const max = this.maxOffset();
    const y = trackTop + (max > 0 ? Math.round(((trackH - h) * offset) / max) : 0);
    parts.thumb.setPosition(this.view.w - SCROLLBAR.inset, y).setSize(SCROLLBAR.w, h);
    parts.up.setAlpha(offset > 0 ? 1 : 0.4);
    parts.down.setAlpha(offset < max ? 1 : 0.4);
  }
}

/**
 * Engancha la rueda del mouse a una lista mientras el puntero esté sobre su vista. `active` decide
 * si en este momento corresponde (cajón abierto, pestaña correcta...). Se suelta sola al cerrar
 * la escena.
 */
export function wheelScroll(
  scene: Scene,
  viewOnScreen: () => { x: number; y: number; w: number; h: number },
  target: () => ScrollList | null,
): void {
  const onWheel = (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
    const list = target();
    if (!list || dy === 0) return;
    const v = viewOnScreen();
    const inside =
      pointer.x >= v.x && pointer.x < v.x + v.w && pointer.y >= v.y && pointer.y < v.y + v.h;
    if (inside) list.scroll(Math.sign(dy));
  };
  scene.input.on('wheel', onWheel);
  scene.events.once(Scenes.Events.SHUTDOWN, () => scene.input.off('wheel', onWheel));
}
