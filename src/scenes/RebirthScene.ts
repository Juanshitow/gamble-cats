/**
 * La animación del renacer (GDD §7.3), en su propia escena encima de todo: así sigue corriendo
 * mientras CasinoScene y UIScene se reconstruyen con la partida nueva.
 *
 * 1. La pantalla se funde en oro con un tramado (25%, 50%, 75%, lleno): sin transparencias.
 * 2. Con la pantalla dorada se renace de verdad (core + guardado) y las escenas de abajo se rehacen.
 * 3. Mamá brilla al centro con rayos de luz, llueven fichas y aparece "+N fichas".
 * 4. El oro se retira (el tramado al revés) y avisa `FX_EVENTS.rebirthRevealed`: UIScene hace
 *    volar las fichas al contador y abre el Árbol Cósmico; Mamá festeja.
 *
 * Con "Reducir efectos" el fundido es más lento y caen menos fichas (no hay destellos ni temblores).
 */
import { Scene } from 'phaser';
import { ATLAS, animKey } from '../../art/assetKeys';
import { FRONT, SCREEN } from '../../art/backgrounds/casinoLayout';
import { PALETTE, paletteInt } from '../../art/palette';
import { sfx } from '../audio';
import { isLoungeOpen } from '../core/minigames/stations';
import { createRng, randomSeed } from '../core/rng';
import { effectsReduced } from '../fx/effects';
import { LightRays } from '../fx/rays';
import { t } from '../i18n';
import { getSession } from '../session';
import { outlinedText } from '../ui/pixel';
import { FX_EVENTS } from './fxEvents';
import {
  endLoungePremiere,
  endRebirthCelebration,
  startRebirthCelebration,
} from './rebirthCelebration';

/** Matriz de Bayer 4×4: el orden en que se prenden los píxeles del tramado. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;
/** Pasos del fundido: cuántos de los 16 píxeles de cada baldosa de 4×4 son oro. */
const DITHER_LEVELS = [4, 8, 12] as const;
const STEP_MS = { normal: 110, reduced: 220 } as const;
/** Cuánto se queda la pantalla dorada con Mamá brillando. */
const HOLD_MS = 2000;
const RAIN = { normal: 22, reduced: 6, staggerMs: 70, fallMs: [900, 1400] } as const;
const MOM_GLOW_Y = 48;

export class RebirthScene extends Scene {
  constructor() {
    super('Rebirth');
  }

  /** `payDebt`: antes de renacer, el dinero que sobra va a la deuda. */
  create({ payDebt }: { payDebt?: boolean }): void {
    const session = getSession();
    const reduced = effectsReduced();
    const step = reduced ? STEP_MS.reduced : STEP_MS.normal;
    const rng = createRng(randomSeed());
    this.ensureDitherTiles();

    // Atrapa los clicks: durante la animación no se juega.
    this.add.zone(0, 0, SCREEN.width, SCREEN.height).setOrigin(0, 0).setInteractive();
    const cover = this.add
      .tileSprite(0, 0, SCREEN.width, SCREEN.height, ditherKey(DITHER_LEVELS[0]))
      .setOrigin(0, 0);
    const solid = this.add
      .rectangle(0, 0, SCREEN.width, SCREEN.height, paletteInt('gold_3'))
      .setOrigin(0, 0)
      .setVisible(false);
    sfx().play('rebirth', { vary: false });

    const setLevel = (i: number): void => {
      const level = DITHER_LEVELS[i];
      solid.setVisible(level === undefined && i >= 0);
      cover.setVisible(level !== undefined);
      if (level !== undefined) cover.setTexture(ditherKey(level));
    };

    // 1. Fundido a oro.
    DITHER_LEVELS.forEach((_, i) => this.time.delayedCall(i * step, () => setLevel(i)));
    this.time.delayedCall(DITHER_LEVELS.length * step, () => {
      setLevel(DITHER_LEVELS.length);
      // 2. Renacer de verdad (las escenas de abajo se reconstruyen tapadas por el oro).
      const expected = session.core.chips().total;
      startRebirthCelebration(expected, !isLoungeOpen(session.core));
      if (payDebt && session.core.chips().canRebirth) session.core.settleDebt();
      const chips = session.rebirth();
      if (chips === null) {
        endRebirthCelebration();
        endLoungePremiere();
        this.fadeOut(step, setLevel, 0);
        return;
      }
      // 3. Mamá brilla con sus rayos y llueven fichas.
      const shine = this.shine(chips, reduced, rng);
      this.time.delayedCall(HOLD_MS, () => {
        for (const obj of shine) obj.destroy();
        this.fadeOut(step, setLevel, chips);
      });
    });
  }

  /** 4. El oro se retira y la partida nueva queda a la vista. */
  private fadeOut(step: number, setLevel: (i: number) => void, chips: number): void {
    const levels = DITHER_LEVELS.length;
    for (let i = 0; i < levels; i++)
      this.time.delayedCall(i * step, () => setLevel(levels - 1 - i));
    this.time.delayedCall(levels * step, () => {
      if (chips > 0) this.game.events.emit(FX_EVENTS.rebirthRevealed, { chips });
      this.scene.stop();
    });
  }

  private shine(
    chips: number,
    reduced: boolean,
    rng: ReturnType<typeof createRng>,
  ): { destroy(): void }[] {
    const { x, y } = FRONT.mom;
    const rays = new LightRays(this, x, y - MOM_GLOW_Y, {
      color: 'gold_4',
      inner: 30,
      outer: 300,
      turnSeconds: 12,
      depth: 1,
    });
    const mom = this.add
      .sprite(x, y, ATLAS.key)
      .setOrigin(0.5, 1)
      .setDepth(2)
      .play(animKey('mom', 'idle'));
    if (!reduced) {
      mom.setScale(0.85);
      this.tweens.add({ targets: mom, scale: 1, duration: 420, ease: 'Back.easeOut' });
    }
    // Letra blanca con contorno de tinta: sobre el oro y los rayos claros se lee igual.
    const title = outlinedText(
      this,
      SCREEN.width / 2,
      24,
      t('rebirth.celebrate'),
      'white',
      'ink',
      2,
    ).setDepth(3);
    const gain = outlinedText(
      this,
      SCREEN.width / 2,
      y + 10,
      t('rebirth.gained', { n: getSession().number(chips) }),
      'white',
      'ink',
      2,
    ).setDepth(3);

    const objects: { destroy(): void }[] = [{ destroy: () => rays.close() }, mom, title, gain];
    const count = reduced ? RAIN.reduced : RAIN.normal;
    for (let i = 0; i < count; i++) {
      const chip = this.add
        .sprite(rng.int(16, SCREEN.width - 16), -12, ATLAS.key)
        .setDepth(2)
        .play({ key: animKey('lucky_chip', 'spin'), startFrame: rng.int(0, 7) });
      this.tweens.add({
        targets: chip,
        y: SCREEN.height + 12,
        delay: i * RAIN.staggerMs,
        duration: rng.int(RAIN.fallMs[0], RAIN.fallMs[1]),
        ease: 'Quad.easeIn',
      });
      objects.push(chip);
    }
    return objects;
  }

  /** Baldosas de 4×4 del tramado dorado (se generan una vez, en memoria). */
  private ensureDitherTiles(): void {
    for (const level of DITHER_LEVELS) {
      const key = ditherKey(level);
      if (this.textures.exists(key)) continue;
      const tex = this.textures.createCanvas(key, 4, 4);
      if (!tex) continue;
      const ctx = tex.getContext();
      ctx.fillStyle = PALETTE.gold_3;
      BAYER.forEach((row, y) =>
        row.forEach((v, x) => {
          if (v < level) ctx.fillRect(x, y, 1, 1);
        }),
      );
      tex.refresh();
    }
  }
}

function ditherKey(level: number): string {
  return `rebirth_gold_${level}`;
}
