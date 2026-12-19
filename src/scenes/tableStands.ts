/**
 * Los puestos de las mesas del casino en el escenario (docs/GDD.md §8): cada mesa comprada en el
 * Salón VIP reemplaza una tragamonedas del fondo. Click = jugar.
 *
 * - Lista: abierto, con las luces corriendo.
 * - Esperando: persiana baja con la cuenta regresiva.
 * - Con una jugada gratis del Crupier: cartel "¡GRATIS!" saltando arriba.
 *
 * Un puesto recién comprado espera a que cierres el Salón y entonces cae del techo.
 */
import type { Scene } from 'phaser';
import { ATLAS, animKey } from '../../art/assetKeys';
import { FRONT, RAIL_Y, TABLE_SPOTS, TABLE_STAND } from '../../art/backgrounds/casinoLayout';
import { paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { formatClock } from '../core/format';
import { TABLES, type TableDef, type TableId } from '../data/minigames';
import { registerSnapPoint, removeSnapPoints } from '../debug/snapHooks';
import { shake } from '../fx/effects';
import type { Particles } from '../fx/particles';
import { t, tKey } from '../i18n';
import type { Session } from '../session';
import { panel, pixelText } from '../ui/pixel';
import { FX_EVENTS } from './fxEvents';

/** Delante de las tragamonedas y sus luces; detrás del Crupier, de Mamá y de los huevos. */
const DEPTH = 2;
const LABEL_DEPTH = 780;
/** Centro de la persiana (desde arriba del puesto): ahí va la cuenta regresiva. */
const SHUTTER_Y = 38;
/** Lo que sobresale el puesto a la izquierda de la máquina que tapa. */
const OVERHANG = 3;

interface Stand {
  def: TableDef;
  sprite: Phaser.GameObjects.Sprite;
  time: Phaser.GameObjects.BitmapText;
  label: Phaser.GameObjects.Container | null;
  labelText: string;
  hover: boolean;
  open: boolean | null;
}

export class TableStands {
  private readonly stands = new Map<TableId, Stand>();

  constructor(
    private readonly scene: Scene,
    private readonly session: Session,
    private readonly particles: Particles,
  ) {
    removeSnapPoints('table_stand_');
    for (const def of TABLES) {
      if (session.core.tableStatus(def.id).unlocked) this.add(def);
    }
  }

  /** Cada frame: abre o cierra la persiana, cuenta el tiempo y estrena los puestos comprados. */
  update(): void {
    if (this.stands.size < TABLES.length && !this.scene.scene.isActive('Vip')) {
      for (const def of TABLES) {
        if (this.stands.has(def.id) || !this.session.core.tableStatus(def.id).unlocked) continue;
        this.dropIn(this.add(def));
      }
    }
    for (const stand of this.stands.values()) this.paint(stand);
  }

  /** La espera terminó: sube la persiana con un destello. */
  onReady(table: TableId): void {
    const stand = this.stands.get(table);
    if (!stand) return;
    sfx().play('ability_ready', { volume: 0.5, vary: false });
    const { x, y } = this.center(stand);
    this.particles.burst('sparkle', x, y - 10, 8, { tint: paletteInt('gold_4') });
  }

  private add(def: TableDef): Stand {
    const s = this.scene;
    const spot = FRONT.slotMachines[TABLE_SPOTS[def.id]] ?? { x: 0, y: 0 };
    const x = spot.x - OVERHANG;
    const y = RAIL_Y - TABLE_STAND.h;
    const sprite = s.add.sprite(x, y, ATLAS.key).setOrigin(0, 0).setDepth(DEPTH);
    const time = pixelText(s, x + TABLE_STAND.w / 2, y + SHUTTER_Y, '', 'cream')
      .setOrigin(0.5, 0.5)
      .setDepth(DEPTH + 1);
    const stand: Stand = {
      def,
      sprite,
      time,
      label: null,
      labelText: '',
      hover: false,
      open: null,
    };
    this.stands.set(def.id, stand);
    this.paint(stand);
    sprite.setInteractive({ useHandCursor: true });
    sprite.on('pointerover', () => (stand.hover = true));
    sprite.on('pointerout', () => (stand.hover = false));
    sprite.on('pointerdown', () => {
      // La ventana tapa el puesto: el aviso de "salió el mouse" ya no va a llegar.
      stand.hover = false;
      sfx().play('click_pop', { pitch: 1.4, vary: false });
      s.game.events.emit(FX_EVENTS.openTable, { table: def.id });
    });
    registerSnapPoint(`table_stand_${def.id}`, x + TABLE_STAND.w / 2, y + TABLE_STAND.h / 2);
    return stand;
  }

  private center(stand: Stand): { x: number; y: number } {
    return { x: stand.sprite.x + TABLE_STAND.w / 2, y: RAIL_Y - TABLE_STAND.h / 2 };
  }

  private paint(stand: Stand): void {
    const { id, vip } = stand.def;
    const status = this.session.core.tableStatus(id);
    const free = status.freePlays > 0;
    const open = status.waitMs <= 0 || free;
    if (open !== stand.open) {
      stand.open = open;
      stand.sprite.play(animKey(`table_${id}`, open ? 'open' : 'closed'));
    }
    stand.time.setText(open ? '' : formatClock(status.waitMs));
    const name = stand.hover ? tKey(`vip.${vip}.name`) : '';
    this.setLabel(stand, free ? t('casino.free') : name, free);
  }

  /** Cartelito sobre el puesto: "¡GRATIS!" (saltando) o su nombre al pasar el mouse. */
  private setLabel(stand: Stand, text: string, bounce: boolean): void {
    if (text === stand.labelText) return;
    stand.labelText = text;
    if (stand.label) {
      this.scene.tweens.killTweensOf(stand.label);
      stand.label.destroy();
      stand.label = null;
    }
    if (!text) return;
    const s = this.scene;
    const label = pixelText(s, 0, 0, text, bounce ? 'gold_4' : 'cream').setOrigin(0.5, 0.5);
    const w = Math.ceil(label.width) + 14;
    const y = RAIL_Y - TABLE_STAND.h - 11;
    stand.label = s.add
      .container(this.center(stand).x, y, [panel(s, -Math.round(w / 2), -9, w, 18), label])
      .setDepth(LABEL_DEPTH);
    if (!bounce) return;
    s.tweens.add({
      targets: stand.label,
      y: y - 4,
      duration: 320,
      yoyo: true,
      repeat: -1,
      ease: 'Quad.easeOut',
    });
  }

  /** Estreno: el puesto cae del techo, rebota y suelta confeti. */
  private dropIn(stand: Stand): void {
    const rest = stand.sprite.y;
    stand.sprite.setY(-TABLE_STAND.h);
    this.scene.tweens.add({
      targets: stand.sprite,
      y: rest,
      duration: 700,
      delay: 250,
      ease: 'Bounce.easeOut',
      onComplete: () => {
        const { x } = this.center(stand);
        shake(this.scene, 2, 160);
        sfx().play('achievement', { vary: false, volume: 0.7 });
        this.particles.burst('puff', x, RAIL_Y - 6, 6);
        this.particles.burst('confetti', x, rest, 24, {
          tint: [paletteInt('gold_3'), paletteInt('rare_mythic'), paletteInt('rare_special')],
        });
      },
    });
  }
}
