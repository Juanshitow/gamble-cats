import { describe, expect, it } from 'vitest';
import { EGG_SIZE, FRONT, TOP, type Point } from '../../art/backgrounds/casinoLayout';
import { BASE_BASKET_CAPACITY } from '../../src/core/economy';
import { createRng } from '../../src/core/rng';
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
