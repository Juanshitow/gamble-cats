/**
 * Página 2: el salón. Los invitados se alejan por la alfombra, las lamparitas corren alrededor de cada máquina y la araña
 * brilla. Después la cámara va al de monóculo, que ya tiene la patita estirada. Al pasar, entras en una máquina.
 */
import { sfx } from '../../audio';
import { effectsReduced } from '../../fx/effects';
import { between, easeInOut, progress, pulse, show, type StoryPageDef, type View } from './page';
import { Air, Glints } from './weather';

const DOOR: View = { x: 896, y: 470, zoom: 1 };
const INSIDE: View = { x: 896, y: 500, zoom: 1.12 };
const MONOCLE: View = { x: 1130, y: 590, zoom: 1.85 };
const MACHINE: View = { x: 130, y: 400, zoom: 3.4 };
const WALK_IN_MS = 7000;
const TO_MONOCLE_MS = 1500;
const LEAVE_MS = 850;

/** Hacia dónde se van achicando: el fondo de la alfombra. */
const FAR = { x: 897, y: 585 } as const;
/** Del más lejano al más cercano. `feet`: dónde pisa; `away`: cuánto se aleja (0 = no camina); `step`: ms por paso. */
const GUESTS = [
  { id: 'monocle', feet: { x: 1140, y: 752 }, wide: 90, away: 0, step: 0 },
  { id: 'orange', feet: { x: 650, y: 790 }, wide: 120, away: 0.16, step: 420 },
  { id: 'coat', feet: { x: 1310, y: 905 }, wide: 130, away: 0.2, step: 520 },
  { id: 'siamese', feet: { x: 440, y: 925 }, wide: 150, away: 0.22, step: 470 },
] as const;
const WALK_MS = 5200;

const CHANDELIER = [
  { x: 770, y: 120, w: 260, h: 120 },
  { x: 850, y: 40, w: 100, h: 230 },
] as const;
const CHASE_MS = 420;
const PURR_EVERY = 1050;

export const hall: StoryPageDef<'hall'> = {
  settle: [1500, 1900],
  build(stage, rng) {
    stage.layer('room');
    const bulbs = [stage.layer('off1'), stage.layer('off2')];
    const glow = stage.light(
      { x: 897, y: 170, rx: 560, ry: 420 },
      'rgba(255,222,140,.34), rgba(255,190,90,.12) 55%, transparent',
    );
    const guests = GUESTS.map((g) => {
      const origin = `transform-origin:${g.feet.x}px ${g.feet.y}px;will-change:transform`;
      const body = stage.box(origin);
      const shade = document.createElement('div');
      shade.style.cssText = `left:${g.feet.x - g.wide}px;top:${g.feet.y - 22}px;width:${g.wide * 2}px;height:44px;background:radial-gradient(closest-side, rgba(40,6,16,.5), transparent)`;
      body.append(shade);
      return { ...g, body, img: stage.layer(g.id, origin, body) };
    });
    const glints = new Air(new Glints(rng, CHANDELIER, 9));
    stage.add(glints.el);

    let clock = 0;
    let leftAt: number | null = null;
    let nextPurr = 0;

    return {
      update(now, delta, step, since) {
        clock = now;
        glints.update(delta);
        if (now >= nextPurr) {
          nextPurr = now + PURR_EVERY;
          sfx().play('purr', { volume: 0.7 });
        }
        const turn = effectsReduced() ? -1 : Math.floor(now / CHASE_MS) % 2;
        bulbs.forEach((el, i) => show(el, i === turn));
        glow.style.opacity = String(effectsReduced() ? 0.8 : 0.65 + 0.35 * pulse(now, 2600));

        for (const g of guests) {
          // Cada vez más lejos y más despacio: mientras lees, no se terminan de ir.
          const left = Math.exp(-now / WALK_MS);
          const gone = g.away * (1 - left);
          const stride = g.step ? (now / g.step) * Math.PI : 0;
          const lively = g.step ? 0.25 + 0.75 * left : 0;
          g.body.style.transform = `translate(${(FAR.x - g.feet.x) * gone}px, ${(FAR.y - g.feet.y) * gone}px) scale(${1 - gone})`;
          const hop = g.step
            ? -Math.abs(Math.sin(stride)) * 7 * lively
            : Math.sin(now / 800) * 1.5 - 1.5;
          g.img.style.transform = `translateY(${hop}px) rotate(${Math.sin(stride) * 1.4 * lively}deg)`;
        }

        let view = between(DOOR, INSIDE, easeInOut(progress(now, 0, WALK_IN_MS)));
        if (step > 0) view = between(view, MONOCLE, easeInOut(progress(since, 0, TO_MONOCLE_MS)));
        if (leftAt !== null) view = between(view, MACHINE, progress(now, leftAt, LEAVE_MS) ** 2);
        if (effectsReduced()) view = step > 0 ? MONOCLE : DOOR;
        stage.look(view);
      },
      leave() {
        if (effectsReduced()) return 0;
        leftAt = clock;
        return LEAVE_MS;
      },
    };
  },
};
