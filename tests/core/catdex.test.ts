import { describe, expect, it } from 'vitest';
import {
  catdexProgress,
  catdexSections,
  oddsTable,
  secretCats,
  variantOdds,
} from '../../src/core/catdex';
import { createGame } from '../../src/core/game';
import { DEFAULT_ROLL_OPTIONS, rarityChances } from '../../src/core/rarity';
import { createRng } from '../../src/core/rng';
import { createInitialState } from '../../src/core/state';
import { CATS, catsOfRarity } from '../../src/data/cats';
import { RARITY_IDS } from '../../src/data/rarities';

describe('Catdex (GDD §7.1)', () => {
  it('partida nueva: nada descubierto, todos los gatos agrupados por rareza', () => {
    const state = createInitialState();
    const sections = catdexSections(state);
    expect(sections.map((s) => s.rarity)).toEqual([...RARITY_IDS]);
    expect(sections.flatMap((s) => s.cards).length).toBe(CATS.length);
    expect(sections.every((s) => s.discovered === 0)).toBe(true);
    expect(catdexProgress(state)).toEqual({ discovered: 0, total: CATS.length });
  });

  it('muestra lo descubierto, el inventario actual y los sellos de variante', () => {
    const state = createInitialState();
    state.catdex = {
      michi_pan: { seenGolden: true, seenHolo: false },
      luna: { seenGolden: false, seenHolo: true },
      gato_que_ya_no_existe: { seenGolden: false, seenHolo: false },
    };
    state.cats = { michi_pan: 3 };
    const cards = catdexSections(state).flatMap((s) => s.cards);
    const pan = cards.find((c) => c.cat.id === 'michi_pan');
    const luna = cards.find((c) => c.cat.id === 'luna');
    expect(pan).toMatchObject({ discovered: true, owned: 3, seen: { golden: true, holo: false } });
    // Descubierto pero sin copias (p. ej. después de renacer): sigue descubierto.
    expect(luna).toMatchObject({ discovered: true, owned: 0, seen: { golden: false, holo: true } });
    expect(catdexProgress(state).discovered).toBe(2);
  });

  it('el Barón aparece al ver el final, y no cuenta para los descubiertos', () => {
    const state = createInitialState();
    expect(secretCats(state)).toEqual([]);
    state.endingSeen = true;
    expect(secretCats(state).map((c) => c.id)).toEqual(['baron']);
    expect(catdexProgress(state)).toEqual({ discovered: 0, total: CATS.length });
    expect(CATS.some((c) => c.id === 'baron')).toBe(false);
  });

  it('al abrir un gato nuevo, el Catdex lo cuenta', () => {
    const game = createGame(createInitialState(), createRng(7));
    while (game.state.eggs.length === 0) game.clickMom();
    const egg = game.state.eggs[0];
    if (!egg) throw new Error('no cayó ningún huevo');
    while (game.tapEgg(egg.id) && game.state.eggs.some((e) => e.id === egg.id));
    expect(catdexProgress(game.state).discovered).toBe(1);
  });

  it('la tabla usa las mismas opciones de tirada que el huevo y suma 100%', () => {
    const game = createGame(createInitialState(), createRng(1));
    expect(game.rollOptions()).toEqual(DEFAULT_ROLL_OPTIONS);
    const rows = oddsTable(game.rollOptions());
    const chances = rarityChances(game.rollOptions());
    for (const row of rows) {
      expect(row.chance).toBe(chances[row.rarity]);
      expect(row.cats).toBe(catsOfRarity(row.rarity).length);
      expect(row.perCat * row.cats).toBeCloseTo(row.chance, 12);
    }
    expect(rows.reduce((t, r) => t + r.chance, 0)).toBeCloseTo(1, 12);
  });

  it('el Cósmico aparece bloqueado hasta tener el Telescopio', () => {
    const locked = oddsTable(DEFAULT_ROLL_OPTIONS).find((r) => r.rarity === 'cosmic');
    expect(locked).toMatchObject({ chance: 0, locked: true });
    const open = oddsTable({ luckLevel: 0, cosmicUnlocked: true, goldenMult: 1 }).find(
      (r) => r.rarity === 'cosmic',
    );
    expect(open?.locked).toBe(false);
    expect(open?.chance).toBeGreaterThan(0);
  });

  it('variantes: dorado 1/64 ×5 y holo 1/1024 ×50', () => {
    expect(variantOdds(DEFAULT_ROLL_OPTIONS)).toEqual([
      { id: 'golden', chance: 1 / 64, moneyMult: 5 },
      { id: 'holo', chance: 1 / 1024, moneyMult: 50 },
    ]);
  });
});

describe('Toque de Midas en la tabla', () => {
  it('la probabilidad de dorado que se muestra sube con la mejora', () => {
    const game = createGame(createInitialState(), createRng(1));
    game.state.upgrades.midas_touch = 2;
    const golden = variantOdds(game.rollOptions()).find((v) => v.id === 'golden');
    expect(golden?.chance).toBeCloseTo((1 / 64) * 1.15 ** 2, 12);
  });
});
