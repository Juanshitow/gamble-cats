import { describe, expect, it } from 'vitest';
import {
  ABILITY_BAR,
  CAT_FEED,
  COMBO_METER,
  EGG_SIZE,
  FAT_COUNTER,
  FAT_EGG_SIZE,
  FRONT,
  RAIL_Y,
  ROBO_PAW,
  TOP,
  type Point,
  type Rect,
} from '../../art/backgrounds/casinoLayout';
import { BASE_BASKET_CAPACITY } from '../../src/core/economy';
import { createRng } from '../../src/core/rng';
import { ABILITIES } from '../../src/data/abilities';
import { MIN_EGG_GAP, eggSpacing, isOnFloor, pickEggSpot } from '../../src/scenes/eggFloor';

function fill(seed: number, count: number, floor = FRONT.eggFloor): Point[] {
  const rng = createRng(seed);
  const spots: Point[] = [];
  for (let i = 0; i < count; i++) spots.push(pickEggSpot(rng, spots, floor));
  return spots;
}

describe('dónde caen los huevos', () => {
  it('nunca tapan a Mamá ni la barra, ni con la canasta llena', () => {
    for (const p of fill(1, BASE_BASKET_CAPACITY)) {
      expect(isOnFloor(p, FRONT.eggFloor), `${p.x},${p.y}`).toBe(true);
      for (const zone of FRONT.eggFloor.blocked) {
        const left = p.x - EGG_SIZE.w / 2;
        const top = p.y - EGG_SIZE.h;
        const separate =
          left >= zone.x + zone.w ||
          left + EGG_SIZE.w <= zone.x ||
          top >= zone.y + zone.h ||
          top + EGG_SIZE.h <= zone.y;
        expect(separate, `${p.x},${p.y}`).toBe(true);
      }
    }
  });

  it('el huevo gordo, que es más grande, tampoco los tapa', () => {
    const rng = createRng(2);
    const { w, h } = FAT_EGG_SIZE;
    for (let i = 0; i < 200; i++) {
      const p = pickEggSpot(rng, [], FRONT.eggFloor, FAT_EGG_SIZE);
      for (const z of FRONT.eggFloor.blocked) {
        const separate =
          p.x - w / 2 >= z.x + z.w || p.x + w / 2 <= z.x || p.y - h >= z.y + z.h || p.y <= z.y;
        expect(separate, `${p.x},${p.y}`).toBe(true);
      }
    }
  });

  it('tampoco tapan el combo, la Patita Mecánica ni los botones de habilidades (Hito 5)', () => {
    const inside = (r: Rect): boolean =>
      FRONT.eggFloor.blocked.some(
        (z) => r.x >= z.x && r.y >= z.y && r.x + r.w <= z.x + z.w && r.y + r.h <= z.y + z.h,
      );
    // El combo con su palabra a la izquierda y el multiplicador a la derecha (unos 30 px cada uno).
    expect(inside({ ...COMBO_METER, x: COMBO_METER.x - 32, w: COMBO_METER.w + 64 })).toBe(true);
    // El contador del huevo gordo: ícono arriba, "7/10" abajo.
    expect(inside({ x: FAT_COUNTER.x - 12, y: FAT_COUNTER.iconY - 7, w: 24, h: 24 })).toBe(true);
    expect(inside(ROBO_PAW)).toBe(true);
    const n = ABILITIES.length;
    const w = n * ABILITY_BAR.size + (n - 1) * ABILITY_BAR.gap;
    expect(inside({ x: ABILITY_BAR.x, y: ABILITY_BAR.y, w, h: ABILITY_BAR.size })).toBe(true);
    expect(n).toBeLessThanOrEqual(ABILITY_BAR.max);
  });

  it('la columna de últimos gatos queda sobre la pared, arriba de la baranda (no tapa huevos)', () => {
    const bottom = CAT_FEED.y + CAT_FEED.max * (CAT_FEED.h + CAT_FEED.gap) - CAT_FEED.gap;
    expect(bottom).toBeLessThanOrEqual(RAIL_Y);
    // Y debajo del botón del Catdex (DRAWER_BUTTON = 22 px desde y 44, en src/ui/catdex.ts).
    expect(CAT_FEED.y).toBeGreaterThanOrEqual(44 + 22);
  });

  it('caen en lugares distintos cada vez (al azar)', () => {
    expect(fill(1, 6)).not.toEqual(fill(2, 6));
  });

  it('con pocos huevos, quedan separados entre sí', () => {
    const spots = fill(7, 12);
    spots.forEach((p, i) => {
      expect(eggSpacing(p, spots.slice(0, i)), `huevo ${i}`).toBeGreaterThanOrEqual(MIN_EGG_GAP);
    });
  });

  it('se reparten por todo el fieltro, no solo cerca de Mamá', () => {
    const xs = fill(3, 40).map((p) => p.x);
    expect(Math.min(...xs)).toBeLessThan(120);
    expect(Math.max(...xs)).toBeGreaterThan(520);
  });

  it('en la vista cenital caen dentro de la mesa ovalada', () => {
    for (const p of fill(5, 30, TOP.eggFloor)) expect(isOnFloor(p, TOP.eggFloor)).toBe(true);
  });
});
