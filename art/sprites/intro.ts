/** Lo chiquito que se mueve en las páginas de la intro. Lo grande está en cada página (art/backgrounds/intro*.ts). */
import { art, defineSprite, type SpriteDef } from './dsl.ts';

const LEGEND = { b: 'pastel_blue', w: 'white', g: 'grey_1', n: 'night_3' } as const;

/** Una gota, inclinada por el viento: de cerca y de lejos. */
const introRain: SpriteDef = defineSprite({
  id: 'intro_rain',
  group: 'intro',
  size: [4, 12],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    near: {
      fps: 1,
      loop: false,
      frames: [
        art`
          ...n
          ...n
          ...g
          ..g.
          ..b.
          ..b.
          .b..
          .b..
          .b..
          .w..
          w...
          w...
        `,
      ],
    },
    far: {
      fps: 1,
      loop: false,
      frames: [
        art`
          ....
          ....
          ....
          ....
          ..n.
          ..n.
          ..n.
          .n..
          .g..
          .g..
          ....
          ....
        `,
      ],
    },
  },
});

/** La gota al pegar en el piso: una coronita y un aro que se abre. */
const introSplash: SpriteDef = defineSprite({
  id: 'intro_splash',
  group: 'intro',
  size: [11, 6],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    default: {
      fps: 14,
      loop: false,
      frames: [
        art`
          ...........
          ...........
          ...........
          .....w.....
          ....wbw....
          ...........
        `,
        art`
          ...........
          ...w...w...
          .....w.....
          ....b.b....
          ...b...b...
          ....bbb....
        `,
        art`
          ..b.....b..
          ...........
          ...........
          ...bb.bb...
          .b.......b.
          ...bbbbb...
        `,
        art`
          ...........
          ...........
          ...........
          ..gg...gg..
          g.........g
          ..gg...gg..
        `,
      ],
    },
  },
});

export const INTRO_SPRITES: readonly SpriteDef[] = [introRain, introSplash];
