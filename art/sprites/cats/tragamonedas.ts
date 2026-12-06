/**
 * Tragamonedas (Épico): su cuerpo es una máquina tragamonedas de terciopelo y oro con orejas de
 * gato; los ojos son dos rodillos que giran hasta caer en 7; la cola es la palanca y abajo tiene la
 * bandeja con monedas. "Tira de su cola para jugar."
 */
import {
  art,
  blank,
  compose,
  defineSprite,
  hold,
  mirror,
  outline,
  overlay,
  recolor,
  shade,
  stroke,
  type Rows,
} from '../dsl.ts';

// ---- Símbolos de los rodillos (7×7) -----------------------------------------------------------
const SEVEN = art`
  ttttttt
  tRRRRtR
  ....tR.
  ...tR..
  ..tR...
  ..tR...
  ..tR...
`;
const CHERRY = art`
  ....hG.
  ...h.h.
  ..h..h.
  .h...h.
  ttt.ttt
  ltt.ltt
  .RR..RR
`.map((r) => r.slice(0, 7));
const BELL = art`
  ...y...
  ..yyy..
  .ylyyY.
  .yyyyY.
  .yyyyY.
  yyyyyyY
  ...U...
`;

/** Tira vertical del rodillo: los símbolos uno debajo del otro, con 2 px de aire. */
const STRIP: Rows = [SEVEN, CHERRY, BELL, SEVEN].flatMap((s) => ['.......', ...s, '.......']);
const SYMBOL_STEP = 9;
const REEL = { w: 9, h: 11 } as const;

/** Lo que se ve del rodillo con la tira corrida `offset` px (fondo blanco, sombra arriba y abajo). */
function reel(offset: number): Rows {
  let r: Rows = Array.from({ length: REEL.h }, (_, y) => {
    const src = STRIP[(y - 2 + offset + STRIP.length) % STRIP.length] ?? '.......';
    return 'w' + src.replace(/\./g, 'w') + 'w';
  });
  r = recolor(r, { w: 'q' }, { x: 0, y: 0, w: REEL.w, h: 1 });
  r = recolor(r, { w: 'q' }, { x: 0, y: REEL.h - 1, w: REEL.w, h: 1 });
  return r;
}

// ---- El gabinete -------------------------------------------------------------------------------
const ear = outline(art`
  .........
  ..r......
  ..rr.....
  .rrtr....
  .rpptr...
  .rppprr..
  rrrrrrrr.
  .........
`);

function cabinet(lightsOn: boolean, left: number, right: number): Rows {
  let c = blank(32, 38);
  // Cuerpo de terciopelo con remate dorado.
  for (let y = 0; y < 38; y++) {
    const inset = y < 2 ? 2 - y : 0;
    c = overlay(c, ['.'.repeat(inset) + 'r'.repeat(32 - inset * 2)], inset, y);
  }
  c = shade(c, { side: 'right', depth: 2, from: 'r', to: 'R' });
  c = shade(c, { side: 'left', depth: 1, from: 'r', to: 't' });
  // Marquesina con luces.
  c = overlay(c, ['y'.repeat(30)], 1, 2);
  for (let x = 2; x < 30; x += 2) {
    const on = (x / 2) % 2 === (lightsOn ? 0 : 1);
    c = overlay(c, [on ? 'l' : 'Y'], x, 3);
  }
  c = overlay(c, ['y'.repeat(30)], 1, 4);
  // Ventana de los rodillos: marco oscuro y dos rodillos (los ojos).
  c = overlay(
    c,
    Array.from({ length: REEL.h + 2 }, () => 'k'.repeat(24)),
    4,
    7,
  );
  c = overlay(c, reel(left), 5, 8);
  c = overlay(c, reel(right), 18, 8);
  c = overlay(c, ['YYYYYYYYYYYYYYYYYYYYYYYYYY'], 3, 6);
  c = overlay(c, ['YYYYYYYYYYYYYYYYYYYYYYYYYY'], 3, 7 + REEL.h + 2);
  // Nariz, boquita ":3" y mejillas.
  c = overlay(
    c,
    art`
      ..pppp..
      ...pp...
      .k.kk.k.
      ..k..k..
    `,
    12,
    23,
  );
  c = overlay(c, ['ppp'], 4, 24);
  c = overlay(c, ['ppp'], 25, 24);
  // Bandeja de monedas.
  c = overlay(
    c,
    art`
      YYYYYYYYYYYYYYYYYYYY
      ykkkkkkkkkkkkkkkkkkY
      ykkyykkkkkyyykkkyykY
      yklyYkkkklyyyYkklyYY
      YYYYYYYYYYYYYYYYYYYY
    `,
    6,
    30,
  );
  return outline(c);
}

/** La palanca es la cola: sube por la derecha y termina en una bola roja. */
function lever(pulled: boolean): Rows {
  const tip: [number, number] = pulled ? [45, 22] : [44.5, 12];
  let l = stroke(48, 48, [[40, 34], [44, 30], tip], 1.2, 'Y');
  l = overlay(l, art`yy`, Math.round(tip[0]) - 1, Math.round(tip[1]) + 3);
  l = overlay(
    l,
    art`
      .tt.
      tltR
      ttRR
      .RR.
    `,
    Math.round(tip[0]) - 2,
    Math.round(tip[1]) - 3,
  );
  return outline(l);
}

function frame(left: number, right: number, lightsOn: boolean, pulled = false): Rows {
  return compose(48, 48, [
    { rows: lever(pulled), x: 0, y: 0 },
    { rows: ear, x: 7, y: 3 },
    { rows: mirror(ear), x: 32, y: 3 },
    { rows: cabinet(lightsOn, left, right), x: 8, y: 9 },
  ]);
}

// Posiciones de la tira: 0 = 7 centrado; cada símbolo está SYMBOL_STEP más abajo.
const AT_SEVEN = 0;

export const tragamonedas = defineSprite({
  id: 'cat_tragamonedas',
  group: 'gatos',
  size: [48, 48],
  allowOrphans: true,
  animations: {
    // Tira de la palanca-cola, los rodillos giran y caen en 7-7; las luces parpadean.
    idle: {
      fps: 8,
      loop: true,
      frames: [
        hold(frame(AT_SEVEN, AT_SEVEN, true), 900),
        hold(frame(AT_SEVEN, AT_SEVEN, false), 400),
        hold(frame(AT_SEVEN + 4, AT_SEVEN + 6, true, true), 90),
        hold(frame(SYMBOL_STEP + 3, SYMBOL_STEP + 7, false, true), 90),
        hold(frame(SYMBOL_STEP * 2 + 2, SYMBOL_STEP * 2 + 5, true), 90),
        hold(frame(SYMBOL_STEP * 3 - 1, SYMBOL_STEP * 2 + 8, false), 90),
        hold(frame(AT_SEVEN, SYMBOL_STEP * 3 - 2, true), 120),
        hold(frame(AT_SEVEN, AT_SEVEN, false), 300),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24): la máquina con dos 7 -------------------------------------------
const iconRows = (() => {
  let c = blank(18, 20);
  for (let y = 0; y < 20; y++) c = overlay(c, ['r'.repeat(18)], 0, y);
  c = shade(c, { side: 'right', depth: 1, from: 'r', to: 'R' });
  c = overlay(c, ['yYyYyYyYyYyYyYyYyY'], 0, 1);
  c = overlay(
    c,
    art`
      kkkkkkkkkkkkkk
      kwwwwwkkwwwwwk
      kttttwkkttttwk
      kwwwtwkkwwwtwk
      kwwtwwkkwwtwwk
      kwwtwwkkwwtwwk
      kkkkkkkkkkkkkk
    `,
    2,
    4,
  );
  c = overlay(c, ['pp'], 8, 13);
  c = overlay(c, ['kYYYYYYYYYYk'], 3, 16);
  const iconEar = art`
    .r..
    .rr.
    rpr.
    rrrr
  `;
  return compose(24, 24, [
    { rows: outline(iconEar), x: 2, y: 0 },
    { rows: outline(mirror(iconEar)), x: 15, y: 0 },
    { rows: outline(c), x: 3, y: 3 },
  ]);
})();

export const tragamonedasIcon = defineSprite({
  id: 'cat_tragamonedas_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
