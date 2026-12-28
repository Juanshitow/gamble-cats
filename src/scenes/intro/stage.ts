/**
 * El escenario de una página de la intro o del final: las capas de la ilustración, una encima de otra. Son HTML puesto sobre el
 * canvas y no sprites, porque adentro del juego se verían a 640×360 y son dibujos con mucho más detalle.
 */
import { Core, type Scene } from 'phaser';
import { SCREEN } from '../../../art/backgrounds/casinoLayout';
import { INTRO_ART, INTRO_FRAME } from '../../../art/backgrounds/introLayout';
import { PALETTE } from '../../../art/palette';
import type { StoryPageId } from '../../data/story';
import type { View } from './page';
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
export const WHOLE: Rect = { x: 0, y: 0, w: SCREEN.width, h: SCREEN.height };

/** Las luces se pintan así de chicas y se agrandan: son manchas suaves, y a tamaño real pesaban en cada cuadro. */
const LIGHT_SHRINK = 8;
/** Los adornos del marco se copian así de grandes: sus píxeles quedan nítidos y su borde redondo, liso. */
const SHARP = 6;

type Layers<Id extends StoryPageId> = keyof (typeof layout)[Id] & string;
/** Dónde va una pieza; `from`, si es de otra página y no se guarda dos veces. */
type Place = Rect & { from?: string };

const placeOf = (id: StoryPageId, name: string): Place =>
  (layout[id] as Record<string, Place>)[name] as Place;
const srcOf = (id: StoryPageId, name: string): string =>
  `assets/intro/${placeOf(id, name).from ?? `${id}-${name}`}.webp`;

/** Las imágenes ya pedidas: se guardan para que el navegador no las suelte antes de usarlas. */
const loaded = new Map<string, HTMLImageElement>();

/** Baja y prepara los dibujos de una página. Si alguno falla, la página se muestra igual, sin él. */
export async function loadLayers(id: StoryPageId): Promise<void> {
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

/**
 * Los adornos del marco que asoman sobre la ilustración: los abanicos de arriba y el medallón. Se copian encima en vez
 * de recortarla con su forma, porque recortar algo que se mueve le cuesta mucho al navegador. El medallón va entero, con la
 * mitad que ya cae sobre el marco: si la copia terminara en el borde de la ilustración, ahí se vería una línea.
 */
function ornaments(frame: CanvasImageSource): HTMLElement[] {
  const right = AREA.x + AREA.w;
  // Los abanicos pisan un píxel del marco: con la ventana a un tamaño cualquiera, entre los dos asomaba el dibujo.
  const [top, fan] = [AREA.y - 1, corner + 1];
  return [
    { x: AREA.x - 1, y: top, w: fan, h: fan, cx: AREA.x, cy: AREA.y, r: corner },
    { x: right - corner, y: top, w: fan, h: fan, cx: right, cy: AREA.y, r: corner },
    {
      x: medal.x - medal.r,
      y: medal.y - medal.r,
      w: medal.r * 2,
      h: medal.r * 2,
      cx: medal.x,
      cy: medal.y,
      r: medal.r,
    },
  ].map(({ x, y, w, h, cx, cy, r }) => {
    const el = document.createElement('canvas');
    el.width = w * SHARP;
    el.height = h * SHARP;
    const ctx = el.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(SHARP, 0, 0, SHARP, -x * SHARP, -y * SHARP);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(frame, 0, 0);
    }
    const percent = (v: number, whole: number): string => `${(v / whole) * 100}%`;
    el.style.cssText = `will-change:transform;left:${percent(x - AREA.x, AREA.w)};top:${percent(y - AREA.y, AREA.h)};width:${percent(w, AREA.w)};height:${percent(h, AREA.h)}`;
    return el;
  });
}

/** Lo que se copia en un cuadro: qué pedazos del juego, y cuánto se oscurece la ilustración de atrás (0 a 1). */
export interface Seen {
  areas: readonly Rect[];
  veil: number;
}

/**
 * Un pedazo del canvas copiado encima de la ilustración: los botones, que si no quedarían tapados. Los clicks le llegan igual al
 * juego. Con `live` se copia en cada cuadro (el menú, donde se mueven cosas); si no, solo al pedirlo con `refresh`.
 */
export class FrontCopy {
  private readonly el = document.createElement('canvas');
  private stale = true;

  constructor(
    private readonly scene: Scene,
    private readonly rect: Rect,
    private readonly live?: () => Seen,
  ) {
    this.el.className = 'gc-intro-front';
    this.el.width = rect.w;
    this.el.height = rect.h;
    document.body.append(this.el);
    this.scene.game.events.on(Core.Events.POST_RENDER, this.copy);
  }

  /** Vuelve a copiarlo, cuando cambió cómo se ve. */
  refresh(): void {
    this.stale = true;
  }

  fade(opacity: number): void {
    this.el.style.opacity = String(opacity);
  }

  /** Recién dibujado el cuadro: un instante después, el navegador ya no deja leerlo. */
  private readonly copy = (): void => {
    const ctx = this.el.getContext('2d');
    if (!ctx || (!this.live && !this.stale)) return;
    this.stale = false;
    const { x, y, w, h } = this.rect;
    const { areas, veil } = this.live?.() ?? { areas: [this.rect], veil: 0 };
    ctx.clearRect(0, 0, w, h);
    if (veil > 0) {
      ctx.globalAlpha = veil;
      ctx.fillStyle = PALETTE.ink;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    for (const a of areas)
      ctx.drawImage(this.scene.game.canvas, a.x, a.y, a.w, a.h, a.x - x, a.y - y, a.w, a.h);
  };

  place(): void {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / SCREEN.width;
    Object.assign(this.el.style, {
      left: `${canvas.left + this.rect.x * k}px`,
      top: `${canvas.top + this.rect.y * k}px`,
      width: `${this.rect.w * k}px`,
      height: `${this.rect.h * k}px`,
    });
  }

  destroy(): void {
    this.scene.game.events.off(Core.Events.POST_RENDER, this.copy);
    this.el.remove();
  }
}

export class Stage<Id extends StoryPageId = StoryPageId> {
  /** Lo que se ve, adentro del marco. */
  private readonly view = document.createElement('div');
  /** La ilustración entera, a su tamaño; la cámara la acerca. */
  private readonly root = document.createElement('div');
  private readonly camera = document.createElement('div');
  /** Los adornos del marco, encima. */
  private readonly rim = document.createElement('div');
  private size = 0;
  /** Dónde está la ilustración, en la pantalla del juego. */
  private area = AREA;
  /** Cuánto se salió del marco (0 a 1). */
  private grown = 0;

  /** `card`: la hoja, que se angosta al darse vuelta. `frame`: el dibujo del marco; sin él, ocupa toda la pantalla. `cropTop`: la ilustración es más alta que su lugar; cuánto se le quita de arriba (el resto, de abajo). */
  constructor(
    private readonly scene: Scene,
    private readonly card: { readonly scaleX: number },
    private readonly id: Id,
    frame: CanvasImageSource | null,
    private readonly cropTop = 0,
  ) {
    this.view.className = 'gc-intro';
    this.view.append(this.root);
    this.rim.className = 'gc-intro-rim';
    if (frame) this.rim.append(...ornaments(frame));
    this.root.append(this.camera);
    Object.assign(this.camera.style, { width: `${PICTURE.w}px`, height: `${PICTURE.h}px` });
    this.camera.style.willChange = 'transform';
    document.body.append(this.view, this.rim);
    if (!frame) this.grow(1);
    this.place();
  }

  /** Una pieza de la ilustración, en su lugar. */
  layer(name: Layers<Id>, css = '', parent?: HTMLElement, origin = { x: 0, y: 0 }): HTMLElement {
    const at = placeOf(this.id, name);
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

  /**
   * Una luz (o una sombra con un hueco de luz): una mancha ovalada. `stops` son los colores del centro hacia afuera; el
   * último sigue hasta los bordes.
   */
  light(at: { x: number; y: number; rx: number; ry: number }, stops: string): HTMLElement {
    const k = LIGHT_SHRINK;
    const small = { x: 0, y: 0, w: PICTURE.w / k, h: PICTURE.h / k };
    return this.box(
      `will-change:opacity,transform;transform:scale(${k});background:radial-gradient(ellipse ${at.rx / k}px ${at.ry / k}px at ${at.x / k}px ${at.y / k}px, ${stops})`,
      small,
    );
  }

  add(el: Element): void {
    this.camera.append(el);
  }

  /** Acerca la cámara a un punto de la ilustración, que se queda quieto en su lugar. */
  zoom(scale: number, x: number, y: number): void {
    this.camera.style.transformOrigin = `${x}px ${y}px`;
    this.camera.style.transform = `scale(${scale})`;
  }

  /** Pone un punto de la ilustración en el medio, sin pasarse de sus bordes: sirve también para subir y bajar. */
  look({ x, y, zoom }: View): void {
    const seen = { w: PICTURE.w, h: (PICTURE.w * this.area.h) / this.area.w };
    const shift = (at: number, size: number, whole: number): number =>
      Math.min(0, Math.max(size - whole * zoom, size / 2 - at * zoom));
    this.camera.style.transformOrigin = '0 0';
    this.camera.style.transform = `translate(${shift(x, seen.w, PICTURE.w)}px, ${shift(y, seen.h, PICTURE.h)}px) scale(${zoom})`;
  }

  /** La ilustración se sale del marco hasta tapar toda la pantalla (`t` de 0 a 1), o vuelve a meterse. */
  grow(t: number): void {
    this.size = 0;
    this.grown = t;
    this.rim.style.visibility = t > 0 ? 'hidden' : 'visible';
    const mix = (k: keyof Rect): number => AREA[k] + (WHOLE[k] - AREA[k]) * t;
    this.area = { x: mix('x'), y: mix('y'), w: mix('w'), h: mix('h') };
  }

  fade(opacity: number): void {
    this.view.style.opacity = String(opacity);
    this.view.style.visibility = opacity > 0 ? 'visible' : 'hidden';
  }

  /** En cada cuadro: sigue al canvas si la ventana cambió, y se angosta con la hoja al darse vuelta. */
  place(): void {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const k = canvas.width / SCREEN.width;
    const place = {
      left: `${canvas.left + this.area.x * k}px`,
      top: `${canvas.top + this.area.y * k}px`,
      width: `${this.area.w * k}px`,
      height: `${this.area.h * k}px`,
      transform: `scaleX(${this.card.scaleX})`,
    };
    Object.assign(this.view.style, place);
    Object.assign(this.rim.style, place);
    if (this.size === k) return;
    this.size = k;
    const fit = (this.area.w * k) / PICTURE.w;
    this.root.style.transform = `scale(${fit}) translateY(${-this.cropTop * (1 - this.grown)}px)`;
  }

  destroy(): void {
    this.rim.remove();
    this.view.remove();
  }
}
