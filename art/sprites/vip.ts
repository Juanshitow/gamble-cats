/**
 * Renacer (Hito 7, docs/GDD.md §7): la ficha roja del renacer (distinta de la Ficha Dorada de los eventos) y el ícono del
 * botón Renacer. Los íconos del Árbol Cósmico están en `vipIcons.ts` y sus fichas, en `vipTree.ts`.
 */
import { art, defineSprite, type SpriteDef } from './dsl.ts';
import { finishIcon, OBJ, spinFrames } from './objectKit.ts';

const ICON = 16;
const CHIP = 12;

// ---- Ficha del renacer: roja con muescas crema y un gato, gira sobre su eje (8 frames) ----------
const luckyChipFront = art`
  ............
  ....rCCr....
  ...trrrrR...
  ..CtrrrrRC..
  .trrCrrCrRR.
  .CrrCCCCrRd.
  .CrrCCCCrRd.
  .trrrCCrRRR.
  ..CrrrrRRd..
  ...rrRRRR...
  ....RddR....
  ............
`;

/** `spin` gira (la cascada del renacer); el frame 0 es la ficha de frente (contador del HUD). */
export const luckyChip = defineSprite({
  id: 'lucky_chip',
  group: 'renacer',
  size: [CHIP, CHIP],
  legend: OBJ,
  animations: {
    spin: {
      fps: 12,
      loop: true,
      frames: spinFrames(luckyChipFront, 10, [10, 8, 6, 3, 1, 3, 6, 8], (y) =>
        y === 5 || y === 6 ? 'd' : 'R',
      ).map((rows) => finishIcon(rows)),
    },
  },
});

// ---- Botón Renacer: flecha circular dorada alrededor de un gato (otra vida) --------------------
const rebirthIcon = finishIcon(art`
  ................
  .........l......
  .....llyyyy.....
  ...lyyyyyyyY....
  ..lyyY...yyY....
  ..lyY....YY.....
  .lyY.....U...YY.
  .lyY.C....C..YU.
  .yyY.CC..CC..YU.
  .yyY.CCCCCd..YU.
  .yyY.CKCCKd..YU.
  ..yyY.Cddd..YU..
  ..yyYY.....YYU..
  ...yYYYYYYYYU...
  .....YYUUUU.....
  ................
`);

export const iconRebirth = defineSprite({
  id: 'icon_rebirth',
  group: 'renacer',
  size: [ICON, ICON],
  legend: OBJ,
  animations: { default: { fps: 1, loop: false, frames: [rebirthIcon] } },
});

export const VIP_SPRITES: readonly SpriteDef[] = [luckyChip, iconRebirth];
