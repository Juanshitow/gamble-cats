/**
 * Las ventanas de la partida (GDD §10), que se abren desde Ajustes:
 * - Guardar una copia: el texto de la partida, para copiarlo y guardarlo donde quieras.
 * - Cargar una copia: pegar ese texto. Si no sirve, avisa y no toca nada; si sirve, muestra las dos
 *   partidas lado a lado y pide confirmación.
 * - Borrar la partida: pregunta dos veces, y la segunda con los botones al revés, así un doble click
 *   sin querer nunca borra nada.
 */
import { Scenes, type Scene } from 'phaser';
import { paletteInt, type PaletteName } from '../../art/palette';
import { catdexProgress } from '../core/catdex';
import { SaveError, type SavedGame } from '../core/save';
import type { GameState } from '../core/state';
import { getLang, t, type I18nKey } from '../i18n';
import type { Session } from '../session';
import { playedText } from './catdexStats';
import { Dialog, type DialogButton } from './dialog';
import { pixelText } from './pixel';
import { TextField } from './textField';

const TEXT_BOX = { w: 372, h: 232 } as const;
const FIELD = { x: 14, y: 66, w: TEXT_BOX.w - 28, h: 98 } as const;
const STATUS_Y = FIELD.y + FIELD.h + 7;
const COMPARE = { w: 332, h: 206, nowX: 214, copyX: 306, labelX: 26, y: 62, rowH: 14 } as const;
const ERASE = { w: 312, h: 144 } as const;

/** El aviso que queda para después de que las escenas se rehagan con la partida nueva. */
let notice: I18nKey | null = null;

/** El aviso pendiente ("¡Copia cargada!"), una sola vez. */
export function takeSaveNotice(): I18nKey | null {
  const key = notice;
  notice = null;
  return key;
}

export class SaveDialogs {
  private dialog: Dialog | null = null;
  private field: TextField | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly depth: number,
    /** Justo antes de cambiar de partida (las escenas se van a rehacer). */
    private readonly onReplace: () => void,
  ) {
    // El campo es HTML: si la escena se rehace, Phaser no lo borra solo.
    scene.events.once(Scenes.Events.SHUTDOWN, () => this.close());
  }

  close(): void {
    this.field?.destroy();
    this.field = null;
    this.dialog?.destroy();
    this.dialog = null;
  }

  /** Lo que tapa la ventana abierta; `null` si no hay ninguna. */
  get area(): Dialog['area'] | null {
    return this.dialog?.area ?? null;
  }

  // ---- Guardar una copia ----------------------------------------------------------------------

  openExport(): void {
    const dialog = this.open('copy', TEXT_BOX, t('copy.saveTitle'), t('copy.saveHint'));
    const status = dialog.line(STATUS_Y, '', 'rare_uncommon');
    const field = this.addField(dialog, {
      label: t('copy.saveTitle'),
      value: this.session.exportCode(),
      readOnly: true,
    });
    dialog.buttons([
      this.cancel(t('copy.close')),
      {
        id: 'ok',
        label: t('copy.copy'),
        color: 'gold_3',
        onPress: () => {
          void field.copy().then((ok) => {
            if (this.field !== field) return; // se cerró mientras tanto
            this.say(status, ok ? 'copy.copied' : 'copy.copyByHand', ok);
          });
        },
      },
    ]);
  }

  // ---- Cargar una copia -----------------------------------------------------------------------

  openImport(): void {
    const dialog = this.open('copy', TEXT_BOX, t('copy.loadTitle'), t('copy.loadHint'));
    const status = dialog.line(STATUS_Y, '', 'velvet_3');
    const check = (): void => {
      const code = field.value.trim();
      if (!code) return this.say(status, 'copy.empty', false);
      let copy: SavedGame;
      try {
        copy = this.session.readCode(code);
      } catch (err) {
        const newer = err instanceof SaveError && err.code === 'futureVersion';
        return this.say(status, newer ? 'copy.newer' : 'copy.invalid', false);
      }
      this.confirmLoad(copy);
    };
    const field = this.addField(dialog, {
      label: t('copy.loadTitle'),
      placeholder: t('copy.placeholder'),
      onEnter: check,
    });
    dialog.buttons([
      this.cancel(t('copy.cancel')),
      { id: 'ok', label: t('copy.load'), color: 'gold_3', onPress: check },
    ]);
  }

  /** Las dos partidas lado a lado: se ve qué se pierde y qué llega antes de aceptar. */
  private confirmLoad(copy: SavedGame): void {
    const date =
      copy.savedAt === null
        ? null
        : new Intl.DateTimeFormat(getLang(), { dateStyle: 'medium' }).format(copy.savedAt);
    const dialog = this.open(
      'copy_confirm',
      COMPARE,
      t('copy.confirmTitle'),
      date === null ? t('copy.confirmHint') : t('copy.confirmHintDate', { date }),
    );
    const s = this.scene;
    const { nowX, copyX, labelX, rowH } = COMPARE;
    let y = COMPARE.y;
    const row = (cells: [string, string, string], colors: PaletteName[]): void => {
      const [label, now, next] = cells;
      const [a = 'cream', b = 'cream', c = 'cream'] = colors;
      dialog.box.add([
        pixelText(s, labelX, y, label, a),
        pixelText(s, nowX, y, now, b).setOrigin(1, 0),
        pixelText(s, copyX, y, next, c).setOrigin(1, 0),
      ]);
      y += rowH;
    };
    row(['', t('copy.now'), t('copy.theCopy')], ['cream', 'grey_2', 'gold_3']);
    const now = this.summary(this.session.core.state);
    const next = this.summary(copy.state);
    now.forEach(([label, value], i) =>
      row([label, value, next[i]?.[1] ?? ''], ['grey_2', 'cream', 'gold_4']),
    );
    dialog.line(y + 4, t('copy.confirmWarn'), 'velvet_3');
    dialog.buttons([
      this.cancel(t('copy.confirmNo')),
      {
        id: 'ok',
        label: t('copy.confirmYes'),
        color: 'gold_3',
        onPress: () => this.replace('copy.loaded', () => this.session.loadCopy(copy)),
      },
    ]);
  }

  private summary(state: GameState): [string, string][] {
    const { discovered, total } = catdexProgress(state);
    return [
      [t('copy.money'), this.session.money(state.money)],
      [t('copy.momLevel'), this.session.number(state.momLevel + 1)],
      [t('copy.cats'), t('catdex.progress', { n: discovered, total })],
      [t('stats.rebirths'), this.session.number(state.stats.rebirths)],
      [t('stats.played'), playedText(state.stats.playedMs)],
    ];
  }

  // ---- Borrar la partida ----------------------------------------------------------------------

  openErase(): void {
    const dialog = this.open('erase', ERASE, t('erase.title'), t('erase.lose'), 'velvet_3');
    dialog.line(70, t('erase.keep'), 'cream');
    dialog.buttons([
      this.cancel(t('erase.no')),
      { id: 'yes', label: t('erase.yes'), color: 'velvet_3', onPress: () => this.confirmErase() },
    ]);
  }

  private confirmErase(): void {
    const dialog = this.open('erase_sure', ERASE, t('erase.sureTitle'), t('erase.sure'), 'cream');
    dialog.line(70, t('erase.noUndo'), 'velvet_3');
    // Al revés que la primera: donde estaba "borrar" ahora está "no".
    dialog.buttons([
      {
        id: 'yes',
        label: t('erase.sureYes'),
        color: 'velvet_3',
        onPress: () => this.replace('erase.done', () => this.session.erase()),
      },
      this.cancel(t('erase.sureNo')),
    ]);
  }

  // ---- Piezas ---------------------------------------------------------------------------------

  /** Abre una ventana con su título y la explicación debajo (cierra la que hubiera). */
  private open(
    id: string,
    size: { w: number; h: number },
    title: string,
    hint: string,
    hintColor: PaletteName = 'cream',
  ): Dialog {
    this.close();
    const { w, h } = size;
    const dialog = new Dialog(this.scene, {
      id,
      w,
      h,
      depth: this.depth,
      onEsc: () => this.close(),
    });
    dialog.line(10, title, 'gold_3', 2);
    dialog.line(36, hint, hintColor);
    this.dialog = dialog;
    return dialog;
  }

  private addField(
    dialog: Dialog,
    opts: Omit<ConstructorParameters<typeof TextField>[1], 'x' | 'y' | 'w' | 'h' | 'onEsc'>,
  ): TextField {
    this.field = new TextField(this.scene, {
      ...opts,
      x: dialog.x + FIELD.x,
      y: dialog.y + FIELD.y,
      w: FIELD.w,
      h: FIELD.h,
      onEsc: () => this.close(),
    });
    return this.field;
  }

  private cancel(label: string): DialogButton {
    return { id: 'no', label, color: 'cream', onPress: () => this.close() };
  }

  private say(status: Phaser.GameObjects.BitmapText, key: I18nKey, good: boolean): void {
    status.setText(t(key)).setTint(paletteInt(good ? 'rare_uncommon' : 'velvet_3'));
  }

  private replace(done: I18nKey, change: () => void): void {
    this.close();
    this.onReplace();
    notice = done;
    change();
  }
}
