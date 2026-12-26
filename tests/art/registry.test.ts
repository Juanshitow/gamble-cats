import { describe, expect, it } from 'vitest';
import { FONT_SMALL } from '../../art/assetKeys';
import { measureText, validateFont } from '../../art/fonts/dsl';
import gcSmall from '../../art/fonts/gc_small';
import { FRONT, SLOT_MACHINE } from '../../art/backgrounds/casinoLayout';
import {
  DOOR,
  DOOR_LAMPS,
  BLACKJACK_STATION,
  SCRATCH_STATION,
  DICE_STATION,
  ROULETTE_STATION,
  SLOTS_STATION,
  STATION_COVERS,
  STATION_SPOTS,
} from '../../art/backgrounds/loungeLayout';
import { ALL_BACKGROUNDS, ALL_FONTS, ALL_SPRITES } from '../../art/index';
import { PixelCanvas } from '../../art/sprites/canvas';
import { validateSprite } from '../../art/sprites/dsl';
import { CASINO_SYMBOLS, LOUNGE_STATIONS, TABLES } from '../../src/data/minigames';

// Valida TODO el arte registrado: si alguien rompe un sprite, CI lo detecta aunque nadie
// haya corrido `npm run art`.
describe('arte registrado', () => {
  it.each(ALL_SPRITES.map((s) => [s.id, s] as const))('%s es válido', (_id, sprite) => {
    expect(validateSprite(sprite)).toEqual([]);
  });

  it('no hay ids repetidos', () => {
    const ids = ALL_SPRITES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('respeta los tamaños de docs/ARTE_Y_SONIDO.md §2', () => {
    for (const s of ALL_SPRITES) {
      if (s.group === 'gatos') expect(s.size, s.id).toEqual([48, 48]);
      if (s.group === 'íconos del Catdex') {
        expect(s.size, s.id).toEqual([24, 24]);
        expect(s.silhouette, s.id).toBe(true);
      }
      if (s.group === 'huevos')
        expect(s.size, s.id).toEqual(s.id.startsWith('egg_fat_') ? [38, 40] : [24, 30]);
    }
    expect(ALL_SPRITES.find((s) => s.id === 'mom')?.size).toEqual([96, 96]);
  });

  it('cada mesa del casino tiene su mueble y cada símbolo su dibujo', () => {
    const byId = new Map(ALL_SPRITES.map((s) => [s.id, s]));
    const layouts = {
      scratch: SCRATCH_STATION,
      slots: SLOTS_STATION,
      dice: DICE_STATION,
      roulette: ROULETTE_STATION,
      blackjack: BLACKJACK_STATION,
    };
    for (const { id } of TABLES) {
      const station = byId.get(`station_${id}`);
      expect(station?.size, id).toEqual([layouts[id].w, layouts[id].h]);
      expect(Object.keys(station?.animations ?? {}).sort(), id).toEqual(['closed', 'open']);
    }
    for (const symbol of CASINO_SYMBOLS) expect(byId.has(`sym_${symbol}`), symbol).toBe(true);
  });

  it('la baraja tiene las 52 cartas, el dorso y los cuadros para darla vuelta', () => {
    const card = ALL_SPRITES.find((s) => s.id === 'card');
    const states = Object.keys(card?.animations ?? {});
    for (let i = 0; i < 52; i++) expect(states, `c${i}`).toContain(`c${i}`);
    for (const state of ['back', 'f0', 'f1', 'f2']) expect(states).toContain(state);
    expect(states).toHaveLength(56);
  });

  it('cada lugar de la Sala VIP tiene su tela, su luz en la puerta y entra sin tapar a otro', () => {
    const byId = new Map(ALL_SPRITES.map((s) => [s.id, s]));
    expect(DOOR_LAMPS).toHaveLength(LOUNGE_STATIONS.length);
    let right = 0;
    for (const id of LOUNGE_STATIONS) {
      const { w, h } = STATION_COVERS[id];
      expect(byId.get(`cover_${id}`)?.size, id).toEqual([w, h]);
      expect(STATION_SPOTS[id].x - w / 2, id).toBeGreaterThanOrEqual(right);
      right = STATION_SPOTS[id].x + w / 2;
    }
    expect(right).toBeLessThanOrEqual(640);
  });

  it('la puerta de la Sala VIP no tapa ninguna tragamonedas', () => {
    for (const m of FRONT.slotMachines) {
      const apart = m.x + SLOT_MACHINE.w <= DOOR.x || m.x >= DOOR.x + DOOR.w;
      expect(apart, `máquina en x=${m.x}`).toBe(true);
    }
  });

  it('cada gato tiene su ícono del Catdex', () => {
    const ids = new Set(ALL_SPRITES.map((s) => s.id));
    for (const s of ALL_SPRITES.filter((x) => x.group === 'gatos')) {
      expect(ids.has(`${s.id}_icon`), s.id).toBe(true);
    }
  });

  it.each(ALL_BACKGROUNDS.filter((b) => !b.transparent).map((b) => [b.id, b] as const))(
    'el fondo %s se dibuja sin huecos',
    (_id, bg) => {
      const canvas = new PixelCanvas(bg.size[0], bg.size[1]);
      bg.draw(canvas);
      let holes = 0;
      canvas.forEach((_x, _y, color) => {
        if (color === null) holes++;
      });
      expect(holes).toBe(0);
    },
  );
});

describe('fuente gc_small', () => {
  it('es válida', () => {
    for (const font of ALL_FONTS) expect(validateFont(font)).toEqual([]);
  });

  it('tiene todo el ASCII imprimible y el español completo', () => {
    const required = [
      ...Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)),
      ...'áéíóúüñÁÉÍÓÚÜÑ¡¿—·×…→',
    ];
    const missing = required.filter((ch) => !(ch in gcSmall.glyphs));
    expect(missing).toEqual([]);
  });

  it('los dígitos miden lo mismo (los contadores no "bailan")', () => {
    const widths = new Set([...'0123456789'].map((d) => gcSmall.glyphs[d]?.[0]?.length));
    expect(widths.size).toBe(1);
  });

  it('el tamaño que usa el juego coincide con la celda de la fuente', () => {
    expect(FONT_SMALL.size).toBe(gcSmall.cellHeight);
  });

  it('mide textos (ancho + espaciado, sin espacio final)', () => {
    expect(measureText(gcSmall, 'A')).toBe(5);
    expect(measureText(gcSmall, 'AA')).toBe(11);
    expect(measureText(gcSmall, 'A A')).toBe(5 + 1 + gcSmall.spaceWidth + 5);
  });
});

describe('arte de la Tienda (Hito 5)', () => {
  it('cada mejora y habilidad tiene su ícono de 16×16', async () => {
    const { UPGRADES } = await import('../../src/data/upgrades');
    const { ABILITIES } = await import('../../src/data/abilities');
    const byId = new Map(ALL_SPRITES.map((s) => [s.id, s]));
    for (const u of UPGRADES) expect(byId.get(`upgrade_${u.id}`)?.size, u.id).toEqual([16, 16]);
    for (const a of ABILITIES) expect(byId.get(`ability_${a.id}`)?.size, a.id).toEqual([16, 16]);
  });

  it('cada accesorio de Mamá tiene su sprite, del tamaño de su lugar en el layout', async () => {
    const { MOM_ACCESSORIES } = await import('../../src/data/momAccessories');
    const { MOM_ACCESSORY_LAYOUT } = await import('../../art/backgrounds/casinoLayout');
    const byId = new Map(ALL_SPRITES.map((s) => [s.id, s]));
    for (const a of MOM_ACCESSORIES) {
      const { w, h } = MOM_ACCESSORY_LAYOUT[a.id];
      expect(byId.get(`mom_acc_${a.id}`)?.size, a.id).toEqual([w, h]);
    }
  });

  it('la cabeza de Mamá baja lo mismo en el dibujo y en MOM_HEAD_DY', async () => {
    const { MOM_HEAD_DY } = await import('../../art/backgrounds/casinoLayout');
    const mom = ALL_SPRITES.find((s) => s.id === 'mom');
    expect(mom?.animations.idle?.frames).toHaveLength(MOM_HEAD_DY.idle.length);
    expect(mom?.animations.click?.frames).toHaveLength(MOM_HEAD_DY.click.length);
  });
});
