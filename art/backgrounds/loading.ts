/**
 * Lo que se ve mientras el juego carga (640×360): el casino a oscuras, con solo su letrero prendido y Mamá dormida en su
 * almohadón. Todo está en el mismo lugar que en el escenario, así al terminar parece que se encienden las luces: Mamá abre
 * los ojos y ya estás adentro. El relleno de la barra y los ojos van aparte, del tamaño de la pantalla y transparentes, para
 * que la página (index.html) solo tenga que ponerlos uno encima del otro.
 */
import type { PaletteName } from '../palette.ts';
import { defineBackground, type PixelCanvas } from '../sprites/canvas.ts';
import { frameRows, type SpriteDef } from '../sprites/dsl.ts';
import { mamaCat, momCushion } from '../sprites/mom.ts';
import { uiBar, uiBarFill } from '../sprites/ui.ts';
import { drawNiche, drawSign } from './casino.ts';
import {
  CUSHION_SIZE,
  FRONT,
  MOM_SIZE,
  PROGRESS_BAR,
  RAIL_H,
  RAIL_Y,
  SCREEN,
  STAGE_X,
} from './casinoLayout.ts';
import { nicheField } from './deco.ts';

const MOM_AT = { x: FRONT.mom.x - MOM_SIZE / 2, y: FRONT.mom.y - MOM_SIZE } as const;
/** Dónde tiene los ojos, dentro de su dibujo, y el cuadro en que los cierra. */
const EYES = { y0: 26, y1: 46, x1: 80 } as const;
const ASLEEP = 9;

/** A oscuras casi todo es violeta: el pelo claro se adivina, y el neón le dibuja el borde. */
const SHADOW: Partial<Record<PaletteName, PaletteName>> = {
  white: 'night_3',
  cream: 'night_3',
  fur_cream: 'night_3',
  fur_cream_1: 'night_2',
  fur_cream_0: 'night_2',
  fur_orange_2: 'night_2',
  fur_orange_1: 'night_2',
  fur_orange_0: 'night_1',
  fur_black_1: 'night_2',
  fur_black: 'night_1',
  gold_4: 'gold_2',
  gold_3: 'gold_1',
  gold_2: 'gold_0',
  gold_1: 'gold_0',
  velvet_3: 'velvet_1',
  velvet_2: 'velvet_0',
  velvet_1: 'velvet_0',
  velvet_0: 'night_1',
  line_warm: 'ink',
  pink: 'plum_3',
  plum_3: 'plum_2',
  rare_mythic: 'plum_3',
  rare_special: 'teal_2',
  teal_2: 'teal_1',
};

type Paint = (x: number, y: number, color: PaletteName) => void;

function eachPixel(def: SpriteDef, frame: number, paint: Paint): void {
  const shot = Object.values(def.animations)[0]?.frames[frame];
  if (!shot) throw new Error(`${def.id}: no tiene el frame ${frame}`);
  frameRows(shot).forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const color = def.legend[ch];
      if (color) paint(x, y, color);
    }),
  );
}

/** Los ojos son lo que cambia entre tenerlos abiertos y cerrados. */
function eyePixels(): Map<string, PaletteName> {
  const closed = new Map<string, PaletteName>();
  eachPixel(mamaCat, ASLEEP, (x, y, color) => closed.set(`${x},${y}`, color));
  const eyes = new Map<string, PaletteName>();
  eachPixel(mamaCat, 0, (x, y, color) => {
    if (x < EYES.x1 && y >= EYES.y0 && y < EYES.y1 && closed.get(`${x},${y}`) !== color)
      eyes.set(`${x},${y}`, color);
  });
  return eyes;
}

function drawShadows(c: PixelCanvas): void {
  const dark: (dx: number, dy: number) => Paint = (dx, dy) => (x, y, color) =>
    c.set(x + dx, y + dy, SHADOW[color] ?? color);
  const cushion = FRONT.cushion;
  eachPixel(momCushion, 0, dark(cushion.x - CUSHION_SIZE.w / 2, cushion.y));
  eachPixel(mamaCat, ASLEEP, dark(MOM_AT.x, MOM_AT.y));
}

export const loadingBackground = defineBackground({
  id: 'bg_loading',
  size: [SCREEN.width, SCREEN.height],
  draw(c) {
    c.fill('ink');
    drawNiche(c);
    drawSign(c);
    // La mesa apenas se ve: el canto de la baranda, y el rosa del letrero sobre el paño.
    const field = nicheField();
    for (let x = 0; x < SCREEN.width; x++) {
      const far = Math.abs(x - STAGE_X);
      c.vline(x, RAIL_Y, SCREEN.height - RAIL_Y, 'ink');
      const lit = field(x, RAIL_Y - 1) > 0;
      if (far < 190) c.set(x, RAIL_Y + 1, lit ? 'plum_3' : far < 130 ? 'plum_1' : 'night_1');
      if (far < 120) c.set(x, RAIL_Y + 2, 'night_1');
    }
    c.ellipse(STAGE_X, RAIL_Y + RAIL_H + 24, 150, 22, 'night_1');
    drawShadows(c);
    eachPixel(uiBar, 0, (x, y, color) => c.set(PROGRESS_BAR.x + x, PROGRESS_BAR.y + y, color));
  },
});

export const loadingFill = defineBackground({
  id: 'bg_loading_fill',
  size: [SCREEN.width, SCREEN.height],
  transparent: true,
  draw(c) {
    const { x: x0, y: y0, inset } = PROGRESS_BAR;
    eachPixel(uiBarFill, 0, (x, y, color) => c.set(x0 + inset + x, y0 + inset + y, color));
  },
});

export const loadingEyes = defineBackground({
  id: 'bg_loading_eyes',
  size: [SCREEN.width, SCREEN.height],
  transparent: true,
  draw(c) {
    for (const [at, color] of eyePixels()) {
      const [x = 0, y = 0] = at.split(',').map(Number);
      c.set(MOM_AT.x + x, MOM_AT.y + y, color);
    }
  },
});
