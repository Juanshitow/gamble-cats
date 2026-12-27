/**
 * Página 1: la calle. Llueve, al neón le falla el contacto, el edificio parpadea (sus ventanas son dos ojos) y tus
 * patitas empujan la puerta, que se abre del todo al pasar de página.
 */
import { INTRO_SHEETS } from '../../../art/assetKeys';
import { INTRO_STREET } from '../../../art/backgrounds/introLayout';
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import { beatAt, NowAndThen, SwapPiece, type Beat, type BuildIntroPage } from './page';
import { Rain } from './rain';

/** Empujas, cede un poco, y vuelve. */
const PUSH: Beat = [
  [0, 1500],
  [1, 130],
  [2, 620],
  [1, 160],
  [0, 900],
  [1, 700],
];
const PUSH_MS = PUSH.reduce((sum, [, ms]) => sum + ms, 0);
/** El último empujón, con la puerta de par en par. */
const LEAVE_MS = 420;
const FLICKER: Beat = [
  [1, 50],
  [0, 70],
  [1, 110],
  [0, 50],
  [1, 40],
];
const BLINK: Beat = [
  [1, 70],
  [2, 130],
  [1, 80],
];
/** El sonido de la lluvia dura unos 2 s y se encima con el siguiente: así no se nota el corte. */
const RAIN_SOUND_EVERY = 1300;

export const buildStreet: BuildIntroPage = (scene, root, rng) => {
  const { key } = INTRO_SHEETS.street;
  root.add(scene.add.image(0, 0, key, 'page').setOrigin(0, 0));
  const door = new SwapPiece(scene, root, key, 'door', INTRO_STREET.door);
  const sign = new SwapPiece(scene, root, key, 'sign', INTRO_STREET.sign);
  const eyes = new SwapPiece(scene, root, key, 'eyes', INTRO_STREET.eyes);
  const rain = new Rain(scene, root, rng);
  // De a una: los dos pedazos se tocan.
  const sometimes = new NowAndThen({ sign: FLICKER, eyes: BLINK }, [1400, 3200], rng);
  let leaving = false;
  let nextRainSound = 0;
  let signOff = false;

  return {
    update(now, delta) {
      rain.update(now, delta);
      if (now >= nextRainSound) {
        nextRainSound = now + RAIN_SOUND_EVERY;
        sfx().play('rain', { volume: 0.6 });
      }
      const off = effectsReduced() ? 0 : sometimes.frame('sign', now);
      if (off > 0 && !signOff) sfx().play('neon_buzz', { volume: 0.5 });
      signOff = off > 0;
      sign.show(off);
      eyes.show(sometimes.frame('eyes', now));
      if (!leaving) door.show(beatAt(PUSH, now % PUSH_MS) ?? 0);
    },
    leave() {
      leaving = true;
      door.show(3);
      sfx().play('curtain', { pitch: 1.3, volume: 0.8 });
      return LEAVE_MS;
    },
  };
};
