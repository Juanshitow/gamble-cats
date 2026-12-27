/**
 * El escenario de una página de la intro: las capas de la ilustración, una encima de otra. Son HTML puesto sobre el
 * canvas y no sprites, porque adentro del juego se verían a 640×360 y son dibujos con mucho más detalle.
 */
import type { Scene } from 'phaser';
import { SCREEN } from '../../../art/backgrounds/casinoLayout';
import { INTRO_ART, INTRO_FRAME } from '../../../art/backgrounds/introLayout';
import type { IntroPageId } from '../../data/intro';
import layout from './layers.json';

/** Tamaño de las ilustraciones; todas las medidas de las páginas están en sus píxeles. */
export const PICTURE = { w: 1792, h: 1008 } as const;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const { edge, corner, medal } = INTRO_FRAME;
/** Dónde se ve la ilustración, en la pantalla del juego. */
const AREA: Rect = { x: edge, y: edge, w: SCREEN.width - edge * 2, h: INTRO_ART.h - edge };

type Layers<Id extends IntroPageId> = keyof (typeof layout)[Id] & string;

const srcOf = (id: IntroPageId, name: string): string => `assets/intro/${id}-${name}.webp`;

/** Las imágenes ya pedidas: se guardan para que el navegador no las suelte antes de usarlas. */
const loaded = new Map<string, HTMLImageElement>();

/** Baja y prepara los dibujos de una página. Si alguno falla, la página se muestra igual, sin él. */
export async function loadLayers(id: IntroPageId): Promise<void> {
  await Promise.all(
    Object.keys(layout[id]).map(async (name) => {
      const src = srcOf(id, name);
      const img = loaded.get(src) ?? new Image();
      if (!loaded.has(src)) img.src = src;
      loaded.set(src, img);
      await img.decode().catch(() => console.warn(`No cargó ${src}`));
    }),
  );
}

export function forgetLayers(): void {
  loaded.clear();
}

/** El borde de la ilustración: sin las esquinas ni el medallón del marco, y con un hueco para el botón SALTAR. */
function outline(skip: Rect): string {
  const arc = (cx: number, cy: number, r: number, from: number, to: number): [number, number][] =>
    Array.from({ length: 13 }, (_, i) => {
      const a = ((from + ((to - from) * i) / 12) * Math.PI) / 180;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
  const [right, bottom] = [AREA.x + AREA.w, AREA.y + AREA.h];
  const start: [number, number] = [AREA.x, bottom];
  const points: [number, number][] = [
    start,
    ...arc(AREA.x, AREA.y, corner, 90, 0),
    ...arc(right, AREA.y, corner, 180, 90),
    [right, bottom],
    ...arc(medal.x, medal.y, medal.r, 350, 190),
    start,
    // El hueco, unido al borde por una línea sin ancho.
    [skip.x, skip.y + skip.h],
    [skip.x + skip.w, skip.y + skip.h],
    [skip.x + skip.w, skip.y],
    [skip.x, skip.y],
    [skip.x, skip.y + skip.h],
    start,
  ];
  const percent = (v: number): string => `${(v * 100).toFixed(2)}%`;
  const list = points.map(
    ([x, y]) => `${percent((x - AREA.x) / AREA.w)} ${percent((y - AREA.y) / AREA.h)}`,
  );
  return `polygon(evenodd, ${list.join(', ')})`;
}

export class Stage<Id extends IntroPageId = IntroPageId> {
  /** Lo que se ve: recortado con la forma del marco. */
  private readonly view = document.createElement('div');
  /** La ilustración entera, a su tamaño; la cámara la acerca. */
  private readonly root = document.createElement('div');
  private readonly camera = document.createElement('div');
  private size = 0;

  /** `cropTop`: la ilustración es más alta que su lugar; cuánto se le quita de arriba (el resto, de abajo). */
  constructor(
    private readonly scene: Scene,
    private readonly card: Phaser.GameObjects.Container,
    private readonly id: Id,
    skip: Rect,
    private readonly cropTop: number,
  ) {
    this.view.className = 'gc-intro';
    this.view.style.clipPath = outline(skip);
    this.view.append(this.root);
    this.root.append(this.camera);
    Object.assign(this.camera.style, { width: `${PICTURE.w}px`, height: `${PICTURE.h}px` });
    this.camera.style.willChange = 'transform';
    document.body.append(this.view);
    this.place();
  }

  /** Una pieza de la ilustración, en su lugar. */
  layer(name: Layers<Id>, css = '', parent?: HTMLElement, origin = { x: 0, y: 0 }): HTMLElement {
    const at = (layout[this.id] as Record<string, Rect>)[name] as Rect;
    const img = document.createElement('img');
    img.src = srcOf(this.id, name);
    img.alt = '';
    img.style.cssText = `left:${at.x - origin.x}px;top:${at.y - origin.y}px;${css}`;
    (parent ?? this.camera).append(img);
    return img;
  }

  /** Una caja para agrupar piezas, o para una luz hecha con CSS. */
  box(css: string, r: Rect = { x: 0, y: 0, ...PICTURE }): HTMLElement {
    const div = document.createElement('div');
    div.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;${css}`;
    this.camera.append(div);
    return div;
  }

  add(el: HTMLElement): void {
    this.camera.append(el);
  }

  /** Acerca la cámara a un punto de la ilustración. */
  zoom(scale: number, x: number, y: number): void {
    this.camera.style.transformOrigin = `${x}px ${y}px`;
    this.camera.style.transform = `scale(${scale})`;
  }

  /** En cada cuadro: sigue al canvas si la ventana cambió, y se angosta con la hoja al darse vuelta. */
  place(): void {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / SCREEN.width;
    Object.assign(this.view.style, {
      left: `${canvas.left + AREA.x * k}px`,
      top: `${canvas.top + AREA.y * k}px`,
      width: `${AREA.w * k}px`,
      height: `${AREA.h * k}px`,
      transform: `scaleX(${this.card.scaleX})`,
    });
    if (this.size === k) return;
    this.size = k;
    const fit = (AREA.w * k) / PICTURE.w;
    this.root.style.transform = `scale(${fit}) translateY(${-this.cropTop}px)`;
  }

  destroy(): void {
    this.view.remove();
  }
}
