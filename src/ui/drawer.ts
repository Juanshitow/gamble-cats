/**
 * Cajón de menú (GDD §10): un botón en el borde de la pantalla que despliega un panel deslizándose
 * desde ese borde; se cierra con el mismo botón o con ✕. Lo usan Ajustes (derecha) y el Catdex
 * (izquierda); después, la Tienda, Renacer y las Mesas.
 *
 * El panel atrapa los clicks: lo que está debajo (Mamá, los huevos) no los recibe. Si la escena se
 * reconstruye (p. ej. al cambiar de idioma), el cajón sigue abierto. Abrir uno cierra el que
 * estuviera abierto del mismo lado (Ajustes y la Tienda comparten el borde derecho).
 */
import { Geom, Scenes, type Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { SCREEN } from '../../art/backgrounds/casinoLayout';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { makeButton } from './button';
import { panel } from './pixel';

export const DRAWER_BUTTON = 22;
/** Cuántas capas por encima de los botones van los paneles (y sus tooltips, una más). */
export const DRAWER_PANEL_ABOVE = 1;
const EDGE = 4;
const OPEN_MS = 220;
const CLOSE_MS = 160;

export interface DrawerOptions {
  /** Nombre del punto de `npm run snap` del botón (los del contenido empiezan con `<id>_`). */
  id: string;
  side: 'left' | 'right';
  /** Sprite del ícono del botón. */
  icon: string;
  buttonY: number;
  /** Tamaño del panel y altura a la que aparece. */
  box: { w: number; h: number; y: number };
  depth: number;
  /** Al abrir o cerrar (para animar el ícono, refrescar el contenido...). */
  onToggle?: (open: boolean) => void;
}

const openDrawers = new Set<string>();
/** Los cajones de las escenas vivas (para cerrar el otro del mismo lado al abrir uno). */
const liveDrawers = new Set<Drawer>();

/** Cierra los que estén abiertos (al cambiar de partida, la nueva empieza con la pantalla limpia). */
export function closeDrawers(): void {
  for (const drawer of liveDrawers) if (drawer.isOpen) drawer.close();
}

/** ¿Está abierto el cajón `id` (o cualquiera, si no se dice cuál)? */
export function isDrawerOpen(id?: string): boolean {
  return id === undefined ? openDrawers.size > 0 : openDrawers.has(id);
}

export class Drawer {
  readonly box: Phaser.GameObjects.Container;
  readonly button: Phaser.GameObjects.Container;
  readonly icon: Phaser.GameObjects.Image;

  constructor(
    private readonly scene: Scene,
    private readonly opts: DrawerOptions,
  ) {
    removeSnapPoints(opts.id);
    liveDrawers.add(this);
    scene.events.once(Scenes.Events.SHUTDOWN, () => liveDrawers.delete(this));
    const { size, x, y } = this.buttonRect();
    this.icon = scene.add.image(size / 2, size / 2, ATLAS.key, frameName(opts.icon, 'default', 0));
    this.button = scene.add
      .container(x, y, [panel(scene, 0, 0, size, size), this.icon])
      .setDepth(opts.depth);
    this.button.setSize(size, size);
    // El contenedor tiene su origen arriba a la izquierda: el área de click va de (0,0) a (size,size).
    this.button.setInteractive({
      hitArea: new Geom.Rectangle(size / 2, size / 2, size, size),
      hitAreaCallback: Geom.Rectangle.Contains,
      useHandCursor: true,
    });
    makeButton(this.button, () => this.toggle());
    registerSnapPoint(opts.id, x + size / 2, y + size / 2);

    const { w, h } = opts.box;
    const background = panel(scene, 0, 0, w, h);
    // Atrapa los clicks sobre el panel para que no lleguen al escenario.
    background.setInteractive();
    // Los paneles van por encima de los botones de los cajones: el de la derecha tapa a los botones
    // de abajo del suyo (si no, su ✕ caería sobre el botón de la Tienda y abriría la Tienda).
    this.box = scene.add
      .container(this.isOpen ? this.openX() : this.closedX(), opts.box.y, [background])
      .setDepth(opts.depth + DRAWER_PANEL_ABOVE)
      .setVisible(this.isOpen);
  }

  get isOpen(): boolean {
    return openDrawers.has(this.opts.id);
  }

  /** Esquina y tamaño del botón, en pantalla. */
  buttonRect(): { x: number; y: number; size: number } {
    const size = DRAWER_BUTTON;
    const x = this.opts.side === 'left' ? EDGE : SCREEN.width - EDGE - size;
    return { x, y: this.opts.buttonY, size };
  }

  /** El pedazo de pantalla que ocupa el panel ahora mismo, también mientras se desliza. */
  get area(): { x: number; y: number; w: number; h: number } | null {
    if (!this.box.visible) return null;
    const { w, h } = this.opts.box;
    return { x: Math.round(this.box.x), y: this.box.y, w, h };
  }

  /** Dónde queda el panel abierto: junto al botón, sin taparlo. */
  openX(): number {
    const { w } = this.opts.box;
    return this.opts.side === 'left' ? EDGE : SCREEN.width - EDGE - w;
  }

  private closedX(): number {
    return this.opts.side === 'left' ? -this.opts.box.w - EDGE : SCREEN.width + EDGE;
  }

  /** Un punto del panel (abierto) en coordenadas de pantalla, para `npm run snap`. */
  screen(x: number, y: number): { x: number; y: number } {
    return { x: this.openX() + x, y: this.opts.box.y + y };
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  open(): void {
    for (const other of liveDrawers) {
      if (other !== this && other.opts.side === this.opts.side && other.isOpen) other.close();
    }
    openDrawers.add(this.opts.id);
    this.scene.tweens.killTweensOf(this.box);
    this.box.setVisible(true);
    this.scene.tweens.add({
      targets: this.box,
      x: this.openX(),
      duration: OPEN_MS,
      ease: 'Back.easeOut',
    });
    this.opts.onToggle?.(true);
  }

  close(): void {
    openDrawers.delete(this.opts.id);
    removeSnapPoints(`${this.opts.id}_`);
    this.scene.tweens.killTweensOf(this.box);
    this.scene.tweens.add({
      targets: this.box,
      x: this.closedX(),
      duration: CLOSE_MS,
      ease: 'Cubic.easeIn',
      onComplete: () => this.box.setVisible(false),
    });
    this.opts.onToggle?.(false);
  }

  /** La ✕ de la esquina de arriba a la derecha del panel. */
  addCloseButton(): Phaser.GameObjects.Image {
    const x = this.opts.box.w - 12;
    const close = this.scene.add.image(x, 12, ATLAS.key, frameName('icon_close', 'default', 0));
    this.box.add(close);
    makeButton(close, () => this.close());
    return close;
  }

  /** Puntos de la ✕ para `npm run snap` (llamar al abrir). */
  registerClosePoint(): void {
    const p = this.screen(this.opts.box.w - 12, 12);
    registerSnapPoint(`${this.opts.id}_close`, p.x, p.y);
  }
}
