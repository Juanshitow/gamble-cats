/**
 * Ajustes mínimos (Hito 3): un botón ⚙ arriba a la derecha que despliega un cajón desde el borde
 * con idioma, volumen y "Reducir efectos". Se cierra con el mismo botón o con ✕ (GDD §10).
 * En el Hito 9 se completa (música, notación, exportar/importar, borrar partida...).
 */
import { Geom, type Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { LANGS, type Lang } from '../core/state';
import { registerSnapPoint } from '../debug/snapHooks';
import { getLang, t } from '../i18n';
import type { Session } from '../session';
import { makeButton } from './button';
import { Drawer } from './drawer';
import { pixelText } from './pixel';

const BUTTON_Y = 4;
const DRAWER = { w: 172, h: 98, y: 30 } as const;
const VOLUME_STEPS = 10;
const SEGMENT = { w: 4, h: 7, gap: 1 } as const;

export class SettingsDrawer {
  private readonly drawer: Drawer;
  private readonly box: Phaser.GameObjects.Container;
  private segments: Phaser.GameObjects.Rectangle[] = [];
  private toggle!: Phaser.GameObjects.Sprite;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    depth: number,
  ) {
    this.drawer = new Drawer(scene, {
      id: 'settings',
      side: 'right',
      icon: 'icon_settings',
      buttonY: BUTTON_Y,
      box: DRAWER,
      depth,
      onToggle: (open) => {
        this.spinGear();
        if (open) this.registerPoints();
      },
    });
    this.box = this.drawer.box;
    this.build();
    if (this.drawer.isOpen) this.registerPoints();
  }

  private spinGear(): void {
    const gear = this.drawer.icon;
    this.scene.tweens.killTweensOf(gear);
    gear.setAngle(0);
    this.scene.tweens.add({
      targets: gear,
      angle: 90,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => gear.setAngle(0),
    });
  }

  // ---- Contenido del cajón --------------------------------------------------------------------

  private build(): void {
    const s = this.scene;
    const { w } = DRAWER;
    this.box.add(pixelText(s, 8, 6, t('settings.title'), 'gold_3'));
    this.drawer.addCloseButton();

    // Idioma: el actual en dorado, el otro gris (se ilumina al pasar el mouse).
    this.box.add(pixelText(s, 8, 24, t('settings.lang'), 'cream'));
    const current = getLang();
    LANGS.forEach((lang: Lang, i) => {
      const label = pixelText(
        s,
        w - 42 + i * 22,
        24,
        t(`lang.${lang}`),
        lang === current ? 'gold_3' : 'grey_1',
      ).setOrigin(0.5, 0);
      this.box.add(label);
      if (lang === current) return;
      label.on('pointerover', () => label.setTint(paletteInt('cream')));
      label.on('pointerout', () => label.setTint(paletteInt('grey_1')));
      makeButton(label, () => this.session.changeLang(lang));
    });

    // Volumen general: [-] ▮▮▮▮▮▯▯▯▯▯ [+]
    this.box.add(pixelText(s, 8, 42, t('settings.volume'), 'cream'));
    const barX = w - 20 - VOLUME_STEPS * (SEGMENT.w + SEGMENT.gap) - 3;
    const minus = this.smallButton(barX - 17, 40, '-', () => this.changeVolume(-1));
    const plus = this.smallButton(w - 20, 40, '+', () => this.changeVolume(1));
    this.box.add([minus, plus]);
    for (let i = 0; i < VOLUME_STEPS; i++) {
      const seg = s.add
        .rectangle(barX + i * (SEGMENT.w + SEGMENT.gap), 43, SEGMENT.w, SEGMENT.h, 0)
        .setOrigin(0, 0);
      this.segments.push(seg);
      this.box.add(seg);
    }
    this.renderVolume();

    // Reducir efectos: interruptor y una línea que explica qué hace.
    this.box.add(pixelText(s, 8, 62, t('settings.reduceEffects'), 'cream'));
    this.toggle = s.add.sprite(w - 26, 63, ATLAS.key).setOrigin(0, 0);
    this.renderToggle();
    this.box.add(this.toggle);
    makeButton(this.toggle, () => {
      this.session.setReduceEffects(!this.session.core.state.settings.reduceEffects);
      this.renderToggle();
    });
    this.box.add(pixelText(s, 8, 78, t('settings.reduceEffectsHint'), 'grey_2'));
  }

  private smallButton(
    x: number,
    y: number,
    label: string,
    onPress: () => void,
  ): Phaser.GameObjects.Container {
    // Botón liso (fondo oscuro, borde dorado): el panel con remaches a este tamaño parece una carita.
    const size = 13;
    const c = this.scene.add.container(x, y, [
      this.scene.add
        .rectangle(0, 0, size, size, paletteInt('night_1'))
        .setOrigin(0, 0)
        .setStrokeStyle(1, paletteInt('gold_2')),
      pixelText(this.scene, Math.ceil(size / 2), 0, label, 'gold_3').setOrigin(0.5, 0),
    ]);
    c.setSize(size, size);
    c.setInteractive({
      hitArea: new Geom.Rectangle(size / 2, size / 2, size, size),
      hitAreaCallback: Geom.Rectangle.Contains,
    });
    makeButton(c, onPress);
    return c;
  }

  private level(): number {
    return Math.round(this.session.core.state.settings.volume.master * VOLUME_STEPS);
  }

  private changeVolume(delta: number): void {
    const next = Math.min(VOLUME_STEPS, Math.max(0, this.level() + delta));
    this.session.setVolume('master', next / VOLUME_STEPS);
    this.renderVolume();
    // Una muestra de cómo suena ahora.
    sfx().play('coin', { vary: false });
  }

  private renderVolume(): void {
    const level = this.level();
    this.segments.forEach((seg, i) =>
      seg.setFillStyle(paletteInt(i < level ? 'gold_3' : 'night_3')),
    );
  }

  private renderToggle(): void {
    const on = this.session.core.state.settings.reduceEffects;
    this.toggle.setFrame(frameName('ui_toggle', on ? 'on' : 'off', 0));
  }

  /** Puntos para `npm run snap` (en coordenadas de pantalla, con el cajón abierto). */
  private registerPoints(): void {
    const { w } = DRAWER;
    const point = (name: string, x: number, y: number): void => {
      const p = this.drawer.screen(x, y);
      registerSnapPoint(`settings_${name}`, p.x, p.y);
    };
    point('lang_es', w - 42, 30);
    point('lang_en', w - 20, 30);
    point('volume_down', w - 20 - VOLUME_STEPS * 5 - 3 - 10, 47);
    point('volume_up', w - 13, 47);
    point('reduce', w - 17, 68);
    this.drawer.registerClosePoint();
  }
}
