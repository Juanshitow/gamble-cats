import { Scene } from 'phaser';
import { PALETTE, PALETTE_NAMES, paletteInt, type PaletteName } from '../../art/palette';
import { markSceneReady, registerSnapPoint } from '../debug/snapHooks';

// Escena de prueba del Hito 0. Es andamiaje temporal: se reemplaza por CasinoScene en el Hito 2.
// Por eso sus textos no pasan todavía por i18n (`t()` llega en el Hito 2).

/** Fuente temporal del sistema. La fuente pixel con español verificado llega en el Hito 1. */
const TEMP_FONT = 'monospace';

const GRID = { x: 12, y: 40, cols: 5, cellW: 124, cellH: 25, swatch: 17 } as const;
const BOX = { x: 548, y: 300, w: 96, h: 56 } as const;

/** Colores por los que va rotando el cuadro al clickearlo. */
const BOX_COLORS: PaletteName[] = [
  'velvet_2',
  'felt_2',
  'rare_epic',
  'gold_2',
  'rare_special',
  'rare_mythic',
];

export class TestScene extends Scene {
  private clicks = 0;
  private counterText!: Phaser.GameObjects.Text;

  constructor() {
    super('Test');
  }

  create(): void {
    this.clicks = 0;
    this.drawTitle();
    this.drawPalette();
    this.drawTextSample();
    this.createClickBox();
    markSceneReady(this.scene.key);
  }

  private drawTitle(): void {
    this.add.text(12, 10, 'GAMBLE CATS', {
      fontFamily: TEMP_FONT,
      fontSize: '18px',
      fontStyle: 'bold',
      color: PALETTE.gold_3,
    });
    this.add.text(150, 15, 'Hito 0 · escena de prueba · paleta oficial (30 colores)', {
      fontFamily: TEMP_FONT,
      fontSize: '10px',
      color: PALETTE.grey_2,
    });
  }

  private drawPalette(): void {
    PALETTE_NAMES.forEach((name, i) => {
      const col = i % GRID.cols;
      const row = Math.floor(i / GRID.cols);
      const x = GRID.x + col * GRID.cellW;
      const y = GRID.y + row * GRID.cellH;

      // Borde night_3 alrededor de cada muestra para que ink/night_1 también se distingan del fondo.
      this.add
        .rectangle(x, y, GRID.swatch, GRID.swatch, paletteInt(name))
        .setOrigin(0, 0)
        .setStrokeStyle(1, paletteInt('night_3'));
      this.add.text(x + GRID.swatch + 5, y + 3, name, {
        fontFamily: TEMP_FONT,
        fontSize: '10px',
        color: PALETTE.cream,
      });
    });
  }

  private drawTextSample(): void {
    this.add.text(12, 210, '¡Ñandú pidió más jugo! ¿Qué? — 1.234.567', {
      fontFamily: TEMP_FONT,
      fontSize: '14px',
      color: PALETTE.cream,
    });
    this.add.text(12, 230, 'á é í ó ú ü ñ Ñ ¡ ¿  (fuente temporal: la pixel llega en el Hito 1)', {
      fontFamily: TEMP_FONT,
      fontSize: '10px',
      color: PALETTE.grey_2,
    });
    this.add
      .text(BOX.x - BOX.w / 2 - 12, BOX.y, 'Haz click en el cuadro  →', {
        fontFamily: TEMP_FONT,
        fontSize: '12px',
        color: PALETTE.gold_3,
      })
      .setOrigin(1, 0.5);
  }

  private createClickBox(): void {
    // El contador va debajo del cuadro: arriba es el espacio de los "+1" que suben.
    this.counterText = this.add
      .text(BOX.x, BOX.y + BOX.h / 2 + 12, 'Clicks: 0', {
        fontFamily: TEMP_FONT,
        fontSize: '12px',
        color: PALETTE.cream,
      })
      .setOrigin(0.5, 0.5);

    const box = this.add
      .rectangle(BOX.x, BOX.y, BOX.w, BOX.h, paletteInt('velvet_2'))
      .setStrokeStyle(2, paletteInt('gold_3'))
      .setInteractive({ useHandCursor: true });

    const label = this.add
      .text(BOX.x, BOX.y, '¡CLICK!', {
        fontFamily: TEMP_FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: PALETTE.cream,
        // Contorno ink: el texto se lee sobre cualquiera de los colores del cuadro.
        stroke: PALETTE.ink,
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5);

    // Hover: el cuadro "sube" 1 px, como los botones del juego final.
    box.on('pointerover', () => {
      box.y = BOX.y - 1;
      label.y = BOX.y - 1;
    });
    box.on('pointerout', () => {
      box.y = BOX.y;
      label.y = BOX.y;
    });

    box.on('pointerdown', () => {
      this.clicks += 1;
      const colorName = BOX_COLORS[this.clicks % BOX_COLORS.length] ?? 'velvet_2';
      box.setFillStyle(paletteInt(colorName));
      this.squash([box, label]);
      this.popCounter();
      this.spawnFloatingText();
    });

    registerSnapPoint('clickBox', BOX.x, BOX.y);
  }

  /** Squash & stretch: aplastar de golpe y volver con un rebote (easing Back). */
  private squash(targets: Phaser.GameObjects.Components.Transform[]): void {
    this.tweens.killTweensOf(targets);
    for (const t of targets) t.setScale(1.25, 0.75);
    this.tweens.add({ targets, scaleX: 1, scaleY: 1, duration: 280, ease: 'Back.easeOut' });
  }

  private popCounter(): void {
    this.counterText.setText(`Clicks: ${this.clicks}`);
    this.tweens.killTweensOf(this.counterText);
    this.counterText.setScale(1.4);
    this.tweens.add({ targets: this.counterText, scale: 1, duration: 200, ease: 'Quad.easeOut' });
  }

  /** "+1" que sube y se desvanece. Desplazamiento alternado (sin azar: el azar vivirá en core/rng). */
  private spawnFloatingText(): void {
    const offsets = [-14, 0, 14];
    const dx = offsets[this.clicks % offsets.length] ?? 0;
    const text = this.add
      .text(BOX.x + dx, BOX.y - BOX.h / 2, '+1', {
        fontFamily: TEMP_FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: PALETTE.gold_3,
        stroke: PALETTE.ink,
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(10); // siempre por encima del resto
    this.tweens.add({
      targets: text,
      y: text.y - 28,
      alpha: 0,
      duration: 650,
      ease: 'Quad.easeOut',
      onComplete: () => text.destroy(),
    });
  }
}
