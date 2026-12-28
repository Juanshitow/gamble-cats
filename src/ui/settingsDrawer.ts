/**
 * Ajustes (GDD §10): un botón ⚙ arriba a la derecha que despliega un cajón desde el borde con idioma,
 * cómo se escriben los números, el volumen de todo y el de la música, "Reducir efectos" y volver a ver la intro (y el final); abajo, la partida: guardar
 * una copia, cargarla o borrar todo (ver saveDialogs.ts). Se cierra con el mismo botón o con ✕.
 */
import { Geom, type Scene } from 'phaser';
import { ATLAS, frameName } from '../../art/assetKeys';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { formatNumber } from '../core/format';
import { LANGS, type Notation } from '../core/state';
import { registerSnapPoint } from '../debug/snapHooks';
import { getLang, t } from '../i18n';
import type { Session } from '../session';
import { makeButton, textButton } from './button';
import { Drawer, closeDrawers } from './drawer';
import { DIM_ALPHA, pixelText } from './pixel';
import { SaveDialogs } from './saveDialogs';

const BUTTON_Y = 4;
const DRAWER = { w: 172, h: 227, y: 30 } as const;
/** En el juego, abajo de todo: volver al menú. */
const TO_MENU = { y: 223, extra: 23 } as const;
/** Dónde va cada opción de una fila, desde el borde derecho. */
const LANG_X = [42, 20] as const;
const NOTATION_X = [62, 24] as const;
const NOTATIONS: readonly Notation[] = ['short', 'scientific'];
/** El número de muestra de cada notación: se ve qué hace sin explicarlo. */
const NOTATION_SAMPLE = 1_230_000;
/** El botón de la intro y, bajo la línea, el título de la partida. */
const INTRO_Y = 128;
const GAME = { lineY: 154, titleY: 161 } as const;
/** Los botones de la partida: dos arriba y uno entero abajo. */
const SAVE_ROW = { x: 8, y: 177, w: 75, h: 18, gap: 6, eraseY: 200 } as const;
/** Las dos barras de volumen: el de todo y, aparte, el de la música. */
const VOLUMES = [
  { kind: 'master', y: 60, label: 'settings.volume' },
  { kind: 'music', y: 78, label: 'settings.music' },
] as const;
type VolumeKind = (typeof VOLUMES)[number]['kind'];
const VOLUME_STEPS = 10;
const SEGMENT = { w: 4, h: 7, gap: 1 } as const;

export class SettingsDrawer {
  private readonly drawer: Drawer;
  private readonly box: Phaser.GameObjects.Container;
  private segments: Record<VolumeKind, Phaser.GameObjects.Rectangle[]> = { master: [], music: [] };
  private toggle!: Phaser.GameObjects.Sprite;
  private readonly dialogs: SaveDialogs;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    depth: number,
    dialogDepth: number,
    /** Volver al menú. En el menú no va. */
    private readonly toMenu?: () => void,
  ) {
    this.dialogs = new SaveDialogs(scene, session, dialogDepth, closeDrawers);
    this.drawer = new Drawer(scene, {
      id: 'settings',
      side: 'right',
      icon: 'icon_settings',
      buttonY: BUTTON_Y,
      box: { ...DRAWER, h: DRAWER.h + (toMenu ? TO_MENU.extra : 0) },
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

  /**
   * Para el menú, que copia el juego encima de su ilustración: los pedazos de pantalla que ocupan el cajón y sus ventanas, y
   * cuánto oscurecen lo de atrás.
   */
  get seen(): { areas: { x: number; y: number; w: number; h: number }[]; veil: number } {
    const dialog = this.dialogs.area;
    return {
      areas: [this.drawer.area, dialog].filter((area) => area !== null),
      veil: dialog ? DIM_ALPHA : 0,
    };
  }

  /** El menú lo abre con su propio botón: el del engranaje se esconde. */
  hideButton(): void {
    this.drawer.button.setVisible(false);
  }

  toggleOpen(): void {
    this.drawer.toggle();
  }

  /** Partida nueva: pregunta dos veces antes de borrar la de ahora. */
  askErase(): void {
    this.dialogs.openErase();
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

    const lang = getLang();
    this.optionRow(24, t('settings.lang'), LANGS, LANG_X, lang, {
      label: (l) => t(`lang.${l}`),
      pick: (l) => this.session.changeLang(l),
    });
    this.optionRow(42, t('settings.numbers'), NOTATIONS, NOTATION_X, this.notation(), {
      label: (notation) => formatNumber(NOTATION_SAMPLE, { lang, notation }),
      pick: (notation) => this.session.setNotation(notation),
    });

    // Cada volumen: [-] ▮▮▮▮▮▯▯▯▯▯ [+]
    const barX = w - 20 - VOLUME_STEPS * (SEGMENT.w + SEGMENT.gap) - 3;
    for (const { kind, y, label } of VOLUMES) {
      this.segments[kind] = Array.from({ length: VOLUME_STEPS }, (_, i) =>
        s.add
          .rectangle(barX + i * (SEGMENT.w + SEGMENT.gap), y + 1, SEGMENT.w, SEGMENT.h, 0)
          .setOrigin(0, 0),
      );
      this.box.add([
        pixelText(s, 8, y, t(label), 'cream'),
        this.smallButton(barX - 17, y - 2, '-', () => this.changeVolume(kind, -1)),
        this.smallButton(w - 20, y - 2, '+', () => this.changeVolume(kind, 1)),
        ...this.segments[kind],
      ]);
      this.renderVolume(kind);
    }

    // Reducir efectos: interruptor y una línea que explica qué hace.
    this.box.add(pixelText(s, 8, 97, t('settings.reduceEffects'), 'cream'));
    this.toggle = s.add.sprite(w - 26, 98, ATLAS.key).setOrigin(0, 0);
    this.renderToggle();
    this.box.add(this.toggle);
    makeButton(this.toggle, () => {
      this.session.setReduceEffects(!this.session.core.state.settings.reduceEffects);
      this.renderToggle();
    });
    this.box.add(pixelText(s, 8, 111, t('settings.reduceEffectsHint'), 'grey_2'));

    // La historia otra vez (el final, cuando ya se vio), y la partida: una copia como texto, cargarla, y borrar todo.
    const { x, y, w: half, h, gap, eraseY } = SAVE_ROW;
    const { endingSeen } = this.session.core.state;
    const watch = (scene: 'Intro' | 'Ending', left: number, w: number): void => {
      const label = scene === 'Intro' ? t('settings.watchIntro') : t('settings.watchEnding');
      this.box.add(
        textButton(s, { x: left, y: INTRO_Y, w, h }, label, 'cream', () => {
          closeDrawers();
          s.scene.launch(scene);
        }),
      );
    };
    watch('Intro', x, endingSeen ? half : 2 * half + gap);
    if (endingSeen) watch('Ending', x + half + gap, half);
    this.box.add([
      s.add.rectangle(x, GAME.lineY, w - 2 * x, 1, paletteInt('night_3')).setOrigin(0, 0),
      pixelText(s, x, GAME.titleY, t('settings.game'), 'gold_3'),
      textButton(s, { x, y, w: half, h }, t('settings.saveCopy'), 'cream', () =>
        this.dialogs.openExport(),
      ),
      textButton(s, { x: x + half + gap, y, w: half, h }, t('settings.loadCopy'), 'cream', () =>
        this.dialogs.openImport(),
      ),
      textButton(s, { x, y: eraseY, w: 2 * half + gap, h }, t('settings.erase'), 'velvet_3', () =>
        this.dialogs.openErase(),
      ),
    ]);
    const { toMenu } = this;
    if (!toMenu) return;
    this.box.add(
      textButton(
        s,
        { x, y: TO_MENU.y, w: 2 * half + gap, h },
        t('settings.toMenu'),
        'cream',
        () => {
          closeDrawers();
          toMenu();
        },
      ),
    );
  }

  /** Una fila con opciones: la elegida en dorado, las otras en gris (se iluminan con el mouse). */
  private optionRow<T extends string>(
    y: number,
    title: string,
    options: readonly T[],
    fromRight: readonly number[],
    current: T,
    { label, pick }: { label: (option: T) => string; pick: (option: T) => void },
  ): void {
    this.box.add(pixelText(this.scene, 8, y, title, 'cream'));
    options.forEach((option, i) => {
      const x = DRAWER.w - (fromRight[i] ?? 0);
      const chosen = option === current;
      const text = pixelText(this.scene, x, y, label(option), chosen ? 'gold_3' : 'grey_1');
      this.box.add(text.setOrigin(0.5, 0));
      if (chosen) return;
      text.on('pointerover', () => text.setTint(paletteInt('cream')));
      text.on('pointerout', () => text.setTint(paletteInt('grey_1')));
      makeButton(text, () => pick(option));
    });
  }

  private notation(): Notation {
    return this.session.core.state.settings.notation;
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

  private level(kind: VolumeKind): number {
    return Math.round(this.session.core.state.settings.volume[kind] * VOLUME_STEPS);
  }

  private changeVolume(kind: VolumeKind, delta: number): void {
    const next = Math.min(VOLUME_STEPS, Math.max(0, this.level(kind) + delta));
    this.session.setVolume(kind, next / VOLUME_STEPS);
    this.renderVolume(kind);
    // Una muestra de cómo suena ahora. La música no hace falta: ya se está oyendo.
    if (kind === 'master') sfx().play('coin', { vary: false });
  }

  private renderVolume(kind: VolumeKind): void {
    const level = this.level(kind);
    this.segments[kind].forEach((seg, i) =>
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
    LANGS.forEach((lang, i) => point(`lang_${lang}`, w - (LANG_X[i] ?? 0), 30));
    NOTATIONS.forEach((n, i) => point(`numbers_${n}`, w - (NOTATION_X[i] ?? 0), 48));
    for (const { kind, y } of VOLUMES) {
      const name = kind === 'master' ? 'volume' : 'music';
      point(`${name}_down`, w - 20 - VOLUME_STEPS * 5 - 3 - 10, y + 5);
      point(`${name}_up`, w - 13, y + 5);
    }
    point('reduce', w - 17, 103);
    const { x, y, w: half, h, gap, eraseY } = SAVE_ROW;
    point('intro', x + half / 2, INTRO_Y + h / 2);
    if (this.session.core.state.endingSeen)
      point('ending', x + half + gap + half / 2, INTRO_Y + h / 2);
    point('save_copy', x + half / 2, y + h / 2);
    point('load_copy', x + half + gap + half / 2, y + h / 2);
    point('erase', w / 2, eraseY + h / 2);
    if (this.toMenu) point('menu', w / 2, TO_MENU.y + h / 2);
    this.drawer.registerClosePoint();
  }
}
