import { Animations, Scene } from 'phaser';
import {
  ATLAS,
  BACKGROUNDS,
  FONT_SMALL,
  animKey,
  frameName,
  silhouetteName,
} from '../../art/assetKeys';
import {
  FRONT,
  SCREEN,
  SLOT_LIGHTS_OFFSET,
  STAGE_X,
  TOP,
  type StageLayout,
} from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { markSceneReady, registerSnapPoint } from '../debug/snapHooks';

// Vitrina de estilo del Hito 1: todo el arte junto en el escenario, para aprobar el estilo.
// Tiene dos vistas para comparar (frontal y cenital) y se cambia con la tecla V.
// Es andamiaje temporal (se reemplaza por CasinoScene en el Hito 2); por eso sus textos todavía
// no pasan por i18n (`t()` llega en el Hito 2).

type View = 'front' | 'top';
type DrawerId = 'shop' | 'catdex';

/** Esquinas del panel 9-slice (art/sprites/ui.ts). */
const PANEL_CORNER = 6;
const MOM_CLICK = animKey('mom', 'click');
const MOM_IDLE = animKey('mom', 'idle');

const DRAWER = { w: 204, h: 300, y: 32 } as const;
const EDGE_BUTTON = { size: 34, y: 146 } as const;

/** Capas: el escenario se ordena por su "y" (lo de más abajo tapa a lo de más arriba). */
const DEPTH = { ui: 1000, drawer: 1100, modal: 2000 } as const;

interface CatCard {
  id: string;
  name: string;
  rarity: string;
  color: PaletteName;
  desc: string;
  money: string;
}

const CARDS: Record<'common' | 'legendary', CatCard> = {
  common: {
    id: 'cat_michi_pan',
    name: 'Michi Pan',
    rarity: 'Común',
    color: 'rare_common',
    desc: 'Horneado a la perfección. No apto para tostadora.',
    money: '+$1',
  },
  legendary: {
    id: 'cat_rey_poker',
    name: 'Rey del Póker',
    rarity: '¡LEGENDARIO!',
    color: 'rare_legendary',
    desc: 'Nunca ha perdido. Nadie se atreve a ganarle.',
    money: '+$2.500',
  },
};

/** La vista se puede elegir desde la URL: `?vista=cenital`. */
function viewFromUrl(): View {
  return new URLSearchParams(window.location.search).get('vista') === 'cenital' ? 'top' : 'front';
}

export class TestScene extends Scene {
  private view: View = 'front';
  private layout: StageLayout = FRONT;
  private mom!: Phaser.GameObjects.Sprite;
  private drawers = new Map<DrawerId, Phaser.GameObjects.Container>();
  private openDrawer: DrawerId | null = null;
  private modal: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('Test');
  }

  init(data: { view?: View }): void {
    this.view = data.view ?? viewFromUrl();
    this.layout = this.view === 'top' ? TOP : FRONT;
    this.drawers.clear();
    this.openDrawer = null;
    this.modal = [];
  }

  create(): void {
    const bg = this.view === 'top' ? BACKGROUNDS.casinoTop : BACKGROUNDS.casino;
    this.add.image(0, 0, bg.key).setOrigin(0, 0);
    this.createSlotLights();
    this.createStage();
    this.createEggs();
    this.createHud();
    this.createDrawer('catdex', 'left');
    this.createDrawer('shop', 'right');
    this.createEdgeButton('catdex', 'left', 'icon_catdex', 'Catdex');
    this.createEdgeButton('shop', 'right', 'icon_shop', 'Tienda');

    const viewName = this.view === 'top' ? 'cenital' : 'frontal';
    this.text(STAGE_X, 346, 'Click en Mamá · click en un huevo para abrirlo', 'cream')
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.ui);
    this.text(636, 4, `Vista ${viewName} · [V] cambiar`, 'grey_2')
      .setOrigin(1, 0)
      .setDepth(DEPTH.ui);
    this.input.keyboard?.on('keydown-V', () => {
      this.scene.restart({ view: this.view === 'top' ? 'front' : 'top' });
    });
    markSceneReady(this.scene.key);
  }

  // ---- Escenario ------------------------------------------------------------------------------

  private createSlotLights(): void {
    this.layout.slotMachines.forEach((m, i) => {
      this.add
        .sprite(m.x + SLOT_LIGHTS_OFFSET.x, m.y + SLOT_LIGHTS_OFFSET.y, ATLAS.key)
        .setOrigin(0, 0)
        // Máquinas vecinas empiezan en frames distintos: las luces "corren" a lo largo de la fila.
        .play({ key: animKey('bg_slot_lights', 'blink'), startFrame: i % 2 });
    });
  }

  private createStage(): void {
    const { cushion, mom } = this.layout;
    this.add
      .image(cushion.x, cushion.y, ATLAS.key, frameName('mom_cushion', 'default', 0))
      .setOrigin(0.5, 0)
      .setDepth(mom.y - 1);

    // Origen abajo al centro: al aplastarse, Mamá se queda "sentada" en el cojín.
    this.mom = this.add
      .sprite(mom.x, mom.y, ATLAS.key)
      .setOrigin(0.5, 1)
      .setDepth(mom.y)
      .play(MOM_IDLE)
      .setInteractive({ useHandCursor: true });
    this.mom.on(Animations.Events.ANIMATION_COMPLETE_KEY + MOM_CLICK, () =>
      this.mom.play(MOM_IDLE),
    );
    this.mom.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onMomClick(pointer));
    registerSnapPoint('mom', mom.x, mom.y - 40);
  }

  private onMomClick(pointer: Phaser.Input.Pointer): void {
    this.mom.play(MOM_CLICK);
    // Squash & stretch: se aplasta de golpe y vuelve con un rebote.
    this.tweens.killTweensOf(this.mom);
    this.mom.setScale(1.12, 0.86);
    this.tweens.add({
      targets: this.mom,
      scaleX: 1,
      scaleY: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });

    const plus = this.text(Math.round(pointer.worldX), this.layout.mom.y - 98, '+1', 'gold_3', 2)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.ui - 1);
    this.tweens.add({
      targets: plus,
      y: plus.y - 26,
      alpha: 0,
      duration: 650,
      ease: 'Quad.easeOut',
      onComplete: () => plus.destroy(),
    });
  }

  private createEggs(): void {
    // En la vitrina, el 4º huevo es legendario y el resto comunes.
    this.layout.eggSpots.forEach((spot, i) => {
      const kind = i === 3 ? 'legendary' : 'common';
      const id = kind === 'legendary' ? 'egg_legendary' : 'egg_common';
      this.add
        .image(spot.x, spot.y - 2, ATLAS.key, frameName('egg_shadow', 'default', 0))
        .setOrigin(0.5, 0)
        .setDepth(spot.y - 1);
      const egg = this.add
        .sprite(spot.x, spot.y, ATLAS.key)
        .setOrigin(0.5, 1)
        .setDepth(spot.y)
        .play({ key: animKey(id, 'idle'), startFrame: i % 2 })
        .setInteractive({ useHandCursor: true });
      egg.on('pointerover', () => egg.setScale(1.08));
      egg.on('pointerout', () => egg.setScale(1));
      egg.on('pointerdown', () => this.openEgg(egg, kind));
      if (kind === 'legendary') registerSnapPoint('eggLegendary', spot.x, spot.y - 14);
    });
  }

  /** Abrir un huevo: se aplasta, desaparece y sale la tarjeta del gato. */
  private openEgg(egg: Phaser.GameObjects.Sprite, kind: 'common' | 'legendary'): void {
    if (this.modal.length > 0) return;
    egg.disableInteractive();
    this.tweens.add({
      targets: egg,
      scaleX: 1.3,
      scaleY: 0.7,
      duration: 90,
      yoyo: true,
      onComplete: () => {
        egg.setVisible(false).setScale(1);
        this.showRevealCard(CARDS[kind], () => this.dropEgg(egg));
      },
    });
  }

  /** El huevo vuelve a caer (vista previa de la caída con rebote del Hito 2). */
  private dropEgg(egg: Phaser.GameObjects.Sprite): void {
    const restY = egg.y;
    egg.setVisible(true).setY(restY - 40);
    this.tweens.add({
      targets: egg,
      y: restY,
      duration: 420,
      ease: 'Bounce.easeOut',
      onComplete: () => egg.setInteractive({ useHandCursor: true }),
    });
  }

  // ---- Tarjeta de revelación (modal) -----------------------------------------------------------

  private showRevealCard(card: CatCard, onClose: () => void): void {
    const cx = SCREEN.width / 2;
    const cy = SCREEN.height / 2;
    const dim = this.add
      .tileSprite(0, 0, SCREEN.width, SCREEN.height, ATLAS.key, frameName('ui_dim', 'default', 0))
      .setOrigin(0, 0)
      .setDepth(DEPTH.modal)
      .setInteractive();

    const w = 184;
    const h = 214;
    const box = this.add.container(cx, cy).setDepth(DEPTH.modal + 1);
    box.add([
      this.panel(-w / 2, -h / 2, w, h),
      this.text(0, -h / 2 + 8, card.rarity, card.color, 2).setOrigin(0.5, 0),
      this.add.sprite(0, -28, ATLAS.key).setScale(2).play(animKey(card.id, 'idle')),
      this.text(0, 26, card.name, 'cream').setOrigin(0.5, 0),
      this.text(0, 41, card.desc, 'grey_2').setMaxWidth(160).setCenterAlign().setOrigin(0.5, 0),
      this.add.sprite(-22, 73, ATLAS.key).setOrigin(0, 0).play(animKey('coin', 'spin')),
      this.text(-10, 71, card.money, 'gold_3'),
      this.text(0, h / 2 + 6, 'click para cerrar', 'grey_2').setOrigin(0.5, 0),
    ]);
    // "Pop": la tarjeta aparece desde chica con un rebote.
    box.setScale(0.5);
    this.tweens.add({ targets: box, scale: 1, duration: 260, ease: 'Back.easeOut' });

    this.modal = [dim, box];
    dim.once('pointerdown', () => {
      for (const obj of this.modal) obj.destroy();
      this.modal = [];
      onClose();
    });
  }

  // ---- Interfaz: dinero, botones de borde y menús desplegables --------------------------------

  private createHud(): void {
    this.panel(4, 4, 112, 22).setDepth(DEPTH.ui);
    this.add
      .sprite(12, 11, ATLAS.key)
      .setOrigin(0, 0)
      .setDepth(DEPTH.ui)
      .play(animKey('coin', 'spin'));
    this.text(24, 9, '$1.234.567', 'gold_3').setDepth(DEPTH.ui);
  }

  /** Botón pegado al borde que abre/cierra su menú. */
  private createEdgeButton(
    id: DrawerId,
    side: 'left' | 'right',
    icon: string,
    label: string,
  ): void {
    const s = EDGE_BUTTON.size;
    const x = side === 'left' ? 4 : SCREEN.width - 4 - s;
    const btn = this.add.container(x, EDGE_BUTTON.y).setDepth(DEPTH.drawer + 1);
    const bg = this.panel(0, 0, s, s);
    btn.add([
      bg,
      this.add.image(s / 2, s / 2, ATLAS.key, frameName(icon, 'default', 0)),
      this.text(s / 2, s + 2, label, 'cream').setOrigin(0.5, 0),
    ]);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => btn.setY(EDGE_BUTTON.y - 1));
    bg.on('pointerout', () => btn.setY(EDGE_BUTTON.y));
    bg.on('pointerdown', () => {
      btn.setScale(0.92);
      this.tweens.add({ targets: btn, scale: 1, duration: 160, ease: 'Back.easeOut' });
      this.toggleDrawer(id);
    });
    registerSnapPoint(`${id}Button`, x + s / 2, EDGE_BUTTON.y + s / 2);
  }

  private drawerX(side: 'left' | 'right', open: boolean): number {
    if (side === 'left') return open ? 0 : -DRAWER.w - 8;
    return open ? SCREEN.width - DRAWER.w : SCREEN.width + 8;
  }

  private toggleDrawer(id: DrawerId): void {
    const next = this.openDrawer === id ? null : id;
    for (const [key, drawer] of this.drawers) {
      const side = key === 'catdex' ? 'left' : 'right';
      this.tweens.add({
        targets: drawer,
        x: this.drawerX(side, key === next),
        duration: 200,
        ease: 'Cubic.easeOut',
      });
    }
    this.openDrawer = next;
  }

  private createDrawer(id: DrawerId, side: 'left' | 'right'): void {
    const drawer = this.add.container(this.drawerX(side, false), DRAWER.y).setDepth(DEPTH.drawer);
    // Del lado del borde, el panel se mete 8 px fuera de pantalla para que no se vea su marco.
    const px = side === 'left' ? -8 : 0;
    const inner = side === 'left' ? 46 : 8;
    drawer.add(this.panel(px, 0, DRAWER.w + 8, DRAWER.h));
    const close = this.add
      .image(
        side === 'left' ? DRAWER.w - 16 : DRAWER.w - 54,
        8,
        ATLAS.key,
        frameName('icon_close', 'default', 0),
      )
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => this.toggleDrawer(id));
    drawer.add(close);
    if (id === 'shop') this.fillShop(drawer, inner);
    else this.fillCatdex(drawer, inner);
    this.drawers.set(id, drawer);
  }

  private fillShop(drawer: Phaser.GameObjects.Container, x0: number): void {
    const items: [string, string, string, boolean][] = [
      ['Patitas Fuertes', '+1 progreso por click', '$10', true],
      ['Barra Exprés', 'clicks requeridos ×0,93', '$50', true],
      ['Leche de Oro', 'dinero ×1,25', '$100', true],
      ['Canasta Grande', '+3 huevos de capacidad', '$150', false],
      ['Nido Extra', '+1 huevo por barra', '$200', false],
    ];
    drawer.add(this.text(x0 + 74, 10, 'TIENDA', 'gold_3', 2).setOrigin(0.5, 0));
    items.forEach(([name, effect, price, affordable], i) => {
      const y = 42 + i * 44;
      drawer.add([
        this.panel(x0, y, 148, 40),
        this.text(x0 + 8, y + 6, name, affordable ? 'cream' : 'grey_2'),
        this.text(x0 + 8, y + 20, effect, 'grey_2'),
        this.text(x0 + 140, y + 6, price, affordable ? 'gold_3' : 'grey_1').setOrigin(1, 0),
      ]);
    });
    ['x1', 'x10', 'MAX'].forEach((label, i) => {
      const x = x0 + i * 50;
      drawer.add([
        this.panel(x, 266, 46, 22),
        this.text(x + 23, 271, label, i === 0 ? 'gold_3' : 'cream').setOrigin(0.5, 0),
      ]);
    });
  }

  private fillCatdex(drawer: Phaser.GameObjects.Container, x0: number): void {
    drawer.add(this.text(x0 + 74, 10, 'CATDEX', 'gold_3', 2).setOrigin(0.5, 0));
    const known = ['cat_michi_pan_icon', 'cat_crupier_icon', 'cat_rey_poker_icon'];
    const hidden = ['cat_rey_poker_icon', 'cat_crupier_icon', 'cat_michi_pan_icon'];
    for (let i = 0; i < 12; i++) {
      const x = x0 + (i % 4) * 38;
      const y = 40 + Math.floor(i / 4) * 38;
      drawer.add(this.add.rectangle(x, y, 34, 34, paletteInt('night_1')).setOrigin(0, 0));
      const id = known[i] ?? hidden[i % hidden.length] ?? 'cat_michi_pan_icon';
      const isKnown = i < known.length;
      const icon = this.add
        .image(x + 5, y + 5, ATLAS.key, isKnown ? frameName(id, 'default', 0) : silhouetteName(id))
        .setOrigin(0, 0);
      if (!isKnown) icon.setTint(paletteInt('night_3'));
      drawer.add(icon);
      if (!isKnown) drawer.add(this.text(x + 17, y + 11, '?', 'grey_2').setOrigin(0.5, 0));
    }
    drawer.add([
      this.text(x0 + 74, 158, '3 / 24 gatos', 'grey_2').setOrigin(0.5, 0),
      this.panel(x0, 176, 148, 108),
      this.text(x0 + 8, 184, 'Michi Pan', 'cream'),
      this.text(x0 + 140, 184, 'Común', 'rare_common').setOrigin(1, 0),
      this.text(
        x0 + 8,
        200,
        'Horneado a la perfección. No apto para tostadora.',
        'grey_2',
      ).setMaxWidth(132),
      this.text(x0 + 8, 240, 'Tienes: 12', 'cream'),
      this.text(x0 + 8, 256, 'Prob.: 15%', 'rare_special'),
    ]);
  }

  // ---- Utilidades -----------------------------------------------------------------------------

  /** Panel con marco dorado (9-slice): las esquinas no se deforman al estirarlo. */
  private panel(x: number, y: number, w: number, h: number): Phaser.GameObjects.NineSlice {
    return this.add
      .nineslice(
        x,
        y,
        ATLAS.key,
        frameName('ui_panel', 'default', 0),
        w,
        h,
        PANEL_CORNER,
        PANEL_CORNER,
        PANEL_CORNER,
        PANEL_CORNER,
      )
      .setOrigin(0, 0);
  }

  /** Texto con la fuente pixel, teñido con un color de la paleta y sombra de 1 px en tinta. */
  private text(
    x: number,
    y: number,
    value: string,
    color: PaletteName,
    scale = 1,
  ): Phaser.GameObjects.BitmapText {
    return this.add
      .bitmapText(x, y, FONT_SMALL.key, value, FONT_SMALL.size * scale)
      .setTint(paletteInt(color))
      .setDropShadow(scale, scale, paletteInt('ink'), 1);
  }
}
