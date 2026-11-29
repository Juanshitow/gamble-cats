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
  CUSHION,
  EGG_FLOOR_Y,
  MOM_BOTTOM_Y,
  SLOT_LIGHTS_OFFSET,
  SLOT_MACHINES,
  STAGE_X,
} from '../../art/backgrounds/casinoLayout';
import { paletteInt, type PaletteName } from '../../art/palette';
import { markSceneReady, registerSnapPoint } from '../debug/snapHooks';

// Vitrina de estilo del Hito 1: todo el arte junto en el escenario, para aprobar el estilo.
// Es andamiaje temporal (se reemplaza por CasinoScene en el Hito 2); por eso sus textos todavía
// no pasan por i18n (`t()` llega en el Hito 2).

/** Esquinas del panel 9-slice (art/sprites/ui.ts). */
const PANEL_CORNER = 6;
const MOM_CLICK = animKey('mom', 'click');
const MOM_IDLE = animKey('mom', 'idle');

export class TestScene extends Scene {
  private mom!: Phaser.GameObjects.Sprite;

  constructor() {
    super('Test');
  }

  create(): void {
    this.add.image(0, 0, BACKGROUNDS.casino.key).setOrigin(0, 0);
    this.createSlotLights();
    this.createStage();
    this.createMoneyPanel();
    this.createCatdexPanel();
    this.createFontPanel();
    this.createRevealCard();
    this.createMiniCards();
    this.text(STAGE_X, 344, 'Haz click en Mamá', 'cream').setOrigin(0.5, 0);
    this.text(636, 348, 'Hito 1 · vitrina de estilo', 'grey_2').setOrigin(1, 0);
    markSceneReady(this.scene.key);
  }

  // ---- Escenario ------------------------------------------------------------------------------

  private createSlotLights(): void {
    SLOT_MACHINES.forEach((m, i) => {
      this.add
        .sprite(m.x + SLOT_LIGHTS_OFFSET.x, m.y + SLOT_LIGHTS_OFFSET.y, ATLAS.key)
        .setOrigin(0, 0)
        // Máquinas vecinas empiezan en frames distintos: las luces "corren" a lo largo de la fila.
        .play({ key: animKey('bg_slot_lights', 'blink'), startFrame: i % 2 });
    });
  }

  private createStage(): void {
    this.add
      .image(CUSHION.x, CUSHION.y, ATLAS.key, frameName('mom_cushion', 'default', 0))
      .setOrigin(0.5, 0);

    // Origen abajo al centro: al aplastarse, Mamá se queda "sentada" en el cojín.
    this.mom = this.add
      .sprite(STAGE_X, MOM_BOTTOM_Y, ATLAS.key)
      .setOrigin(0.5, 1)
      .play(MOM_IDLE)
      .setInteractive({ useHandCursor: true });
    this.mom.on(Animations.Events.ANIMATION_COMPLETE_KEY + MOM_CLICK, () =>
      this.mom.play(MOM_IDLE),
    );
    this.mom.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onMomClick(pointer));
    registerSnapPoint('mom', STAGE_X, MOM_BOTTOM_Y - 30);

    const eggs: [string, number][] = [
      ['egg_common', 232],
      ['egg_common', 252],
      ['egg_common', 330],
      ['egg_legendary', 352],
    ];
    eggs.forEach(([id, x], i) => {
      this.add
        .sprite(x, EGG_FLOOR_Y, ATLAS.key)
        .setOrigin(0.5, 1)
        .play({ key: animKey(id, 'idle'), startFrame: i % 2 });
    });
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

    const plus = this.text(Math.round(pointer.worldX), MOM_BOTTOM_Y - 66, '+1', 'gold_3', 2)
      .setOrigin(0.5, 1)
      .setDepth(10);
    this.tweens.add({
      targets: plus,
      y: plus.y - 26,
      alpha: 0,
      duration: 650,
      ease: 'Quad.easeOut',
      onComplete: () => plus.destroy(),
    });
  }

  // ---- Paneles de muestra ---------------------------------------------------------------------

  private createMoneyPanel(): void {
    this.panel(4, 4, 112, 22);
    this.add.sprite(12, 11, ATLAS.key).setOrigin(0, 0).play(animKey('coin', 'spin'));
    this.text(24, 9, '$1.234.567', 'gold_3');
  }

  private createCatdexPanel(): void {
    this.panel(4, 30, 112, 116);
    this.text(60, 37, 'CATDEX', 'gold_3').setOrigin(0.5, 0);
    const slots: [string, boolean][] = [
      ['cat_michi_pan_icon', false],
      ['cat_crupier_icon', false],
      ['cat_rey_poker_icon', false],
      ['cat_rey_poker_icon', true],
    ];
    slots.forEach(([id, hidden], i) => {
      const x = 14 + (i % 2) * 50;
      const y = 52 + Math.floor(i / 2) * 42;
      this.add.rectangle(x, y, 42, 36, paletteInt('night_1')).setOrigin(0, 0);
      const frame = hidden ? silhouetteName(id) : frameName(id, 'default', 0);
      const icon = this.add.image(x + 9, y + 6, ATLAS.key, frame).setOrigin(0, 0);
      if (hidden) {
        icon.setTint(paletteInt('night_3'));
        this.text(x + 21, y + 13, '?', 'cream').setOrigin(0.5, 0);
      }
    });
    this.text(60, 129, '3 / 24 gatos', 'grey_2').setOrigin(0.5, 0);
  }

  private createFontPanel(): void {
    this.panel(4, 150, 112, 96);
    this.text(12, 157, '¡Ñandú pidió más jugo! ¿Qué? — 1.234.567', 'cream').setMaxWidth(96);
    this.text(12, 199, 'ÁÉÍÓÚÜÑ áéíóúüñ', 'rare_special');
    this.text(12, 213, '¡CRÍTICO! ×10', 'neon_orange');
    this.text(12, 227, 'Más rápido 50%', 'rare_uncommon');
  }

  private createRevealCard(): void {
    const x = 466;
    const cx = x + 85;
    this.panel(x, 30, 170, 196);
    this.text(cx, 38, '¡LEGENDARIO!', 'rare_legendary', 2).setOrigin(0.5, 0);
    this.add.sprite(cx, 106, ATLAS.key).setScale(2).play(animKey('cat_rey_poker', 'idle'));
    this.text(cx, 158, 'Rey del Póker', 'cream').setOrigin(0.5, 0);
    this.text(cx, 173, 'Nunca ha perdido. Nadie se atreve a ganarle.', 'grey_2')
      .setMaxWidth(150)
      .setCenterAlign()
      .setOrigin(0.5, 0);
    this.add
      .sprite(cx - 26, 204, ATLAS.key)
      .setOrigin(0, 0)
      .play(animKey('coin', 'spin'));
    this.text(cx - 14, 202, '+$2.500', 'gold_3');
  }

  private createMiniCards(): void {
    const cards: [string, string, string, PaletteName][] = [
      ['cat_michi_pan', 'Michi Pan', 'Común', 'rare_common'],
      ['cat_crupier', 'Crupier', 'Especial', 'rare_special'],
    ];
    cards.forEach(([id, name, rarity, color], i) => {
      const x = 466 + i * 86;
      const cx = x + 42;
      this.panel(x, 230, 84, 112);
      this.add.sprite(cx, 266, ATLAS.key).play(animKey(id, 'idle'));
      this.text(cx, 296, name, 'cream').setOrigin(0.5, 0);
      this.text(cx, 310, rarity, color).setOrigin(0.5, 0);
    });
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
