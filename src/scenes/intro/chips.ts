/**
 * Página 4: la montaña de fichas. Caen sin parar y las abrazas; los invitados aplauden, cada uno a su ritmo; y la cámara
 * termina en lo único que nadie mira: la puerta del fondo.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import {
  between,
  easeInOut,
  easeOut,
  fade,
  progress,
  pulse,
  show,
  type IntroPageDef,
  type View,
} from './page';
import { Air, Falling, Glints } from './weather';

const PILE: View = { x: 896, y: 640, zoom: 1.42 };
const EVERYONE: View = { x: 896, y: 560, zoom: 1.02 };
const DOOR: View = { x: 948, y: 392, zoom: 2.5 };
const TO_EVERYONE_MS = 1100;
const TO_DOOR_MS = 2300;
const HUG = { at: 500, ms: 900 } as const;
/** Lo que tarda cada uno en juntar y separar las patas (ms), para que no aplaudan a la vez. */
const CLAPS = [
  { id: 'clap_siamese', every: 330, late: 60 },
  { id: 'clap_orange', every: 250, late: 0 },
  { id: 'clap_monocle', every: 390, late: 170 },
  { id: 'clap_coat', every: 300, late: 110 },
] as const;
const APPLAUSE_EVERY = 900;
/** La ladera de la montaña: a qué altura cae una ficha según su columna. */
const slope = (x: number): number => 440 + Math.abs(x - 900) * 0.95;

export const chips: IntroPageDef<'chips'> = {
  settle: [2300, 1500, 2700],
  build(stage, rng) {
    stage.layer('table');
    const claps = CLAPS.map((c) => ({ ...c, el: stage.layer(c.id) }));
    const rain = new Falling(rng, 'chip', 46, { x: 560, y: -120, w: 680, h: 90 }, slope, 30);
    const air = new Air(rain, new Glints(rng, [{ x: 640, y: 430, w: 520, h: 420 }], 7));
    stage.add(air.el);
    const arms = [
      stage.layer('arm_left', 'will-change:transform'),
      stage.layer('arm_right', 'will-change:transform'),
    ];
    // Todo se apaga menos la puerta.
    const dusk = stage.light(
      { x: 948, y: 400, rx: 210, ry: 230 },
      'transparent 45%, rgba(12,6,24,.86)',
    );
    let nextClap = 0;
    let nextDrop = 0;

    return {
      update(now, delta, step, since) {
        const [wide, door] = [
          step > 1 ? Infinity : step === 1 ? since : -1,
          step === 2 ? since : -1,
        ];
        rain.on = step === 0;
        air.update(delta);
        if (step === 0 && now > 350 && now >= nextDrop) {
          nextDrop = now + 190;
          sfx().play('chip_drop', { volume: 0.4 });
        }

        const clapping = wide >= 350;
        for (const { el, every, late } of claps)
          show(el, clapping && (now + late) % every < every * 0.45);
        if (clapping && now >= nextClap) {
          nextClap = now + APPLAUSE_EVERY;
          // Hacia la puerta, los aplausos quedan lejos.
          const far = progress(door, 0, TO_DOOR_MS);
          sfx().play('applause', { volume: 0.9 - far * 0.65, pitch: 1 - far * 0.25 });
        }

        const hug = 1 - easeOut(progress(now, HUG.at, HUG.ms));
        arms.forEach((el, i) => {
          const side = i ? 1 : -1;
          const squeeze = (step === 0 ? 1 : 0.35) * 9 * pulse(now, 900);
          el.style.transform = `translate(${side * (hug * 300 - squeeze)}px, ${hug * 420 + Math.sin(now / 640) * 3 + 3}px)`;
        });

        fade(dusk, easeInOut(progress(door, 300, TO_DOOR_MS - 300)));
        let view = between(PILE, EVERYONE, easeInOut(progress(wide, 0, TO_EVERYONE_MS)));
        view = between(view, DOOR, easeInOut(progress(door, 0, TO_DOOR_MS)));
        if (effectsReduced()) view = [PILE, EVERYONE, DOOR][step] ?? EVERYONE;
        stage.look(view);
      },
      leave: () => 0,
    };
  },
};
