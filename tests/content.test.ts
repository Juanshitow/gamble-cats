import { describe, expect, it } from 'vitest';
import gcSmall from '../art/fonts/gc_small';
import { ALL_SPRITES } from '../art/index';
import { CATS, catsOfRarity } from '../src/data/cats';
import { RARITIES, RARITY_IDS } from '../src/data/rarities';
import { VARIANTS } from '../src/data/variants';
import { allKeys, allTexts, t, tKey } from '../src/i18n';

// Contenido data-driven (regla de arquitectura #2): todo lo que está en src/data/ tiene que tener
// sus textos en ambos idiomas y su arte en el atlas.

describe('i18n', () => {
  it('español e inglés tienen exactamente las mismas claves', () => {
    expect(allKeys('en').sort()).toEqual(allKeys('es').sort());
  });

  it('ningún texto vacío', () => {
    for (const lang of ['es', 'en'] as const) {
      for (const text of allTexts(lang)) expect(text.trim(), lang).not.toBe('');
    }
  });

  it('la fuente pixel tiene todos los caracteres que usan los textos', () => {
    for (const lang of ['es', 'en'] as const) {
      for (const text of allTexts(lang)) {
        const missing = [...text].filter((ch) => ch !== ' ' && !gcSmall.glyphs[ch]);
        expect(missing, `${lang}: "${text}"`).toEqual([]);
      }
    }
  });

  it('interpola variables y avisa con la clave si falta', () => {
    expect(t('hud.momLevel', { level: 3 }, 'es')).toBe('Mamá Nv. 3');
    expect(t('hud.momLevel', { level: 3 }, 'en')).toBe('Mom Lv. 3');
    expect(tKey('no.existe')).toBe('no.existe');
  });
});

describe('gatos', () => {
  it('los 29 gatos del GDD §4 (24 iniciales + 5 del dueño), con ids únicos', () => {
    expect(CATS).toHaveLength(29);
    expect(new Set(CATS.map((c) => c.id)).size).toBe(29);
  });

  it('cada rareza tiene al menos un gato', () => {
    for (const id of RARITY_IDS) expect(catsOfRarity(id).length, id).toBeGreaterThan(0);
  });

  it('cada gato tiene nombre y descripción en ambos idiomas', () => {
    const es = new Set(allKeys('es'));
    const en = new Set(allKeys('en'));
    for (const cat of CATS) {
      for (const key of [cat.nameKey, cat.descKey]) {
        expect(es.has(key), key).toBe(true);
        expect(en.has(key), key).toBe(true);
      }
    }
  });

  it('todos los gatos tienen su sprite (idle) y su ícono en el atlas', () => {
    const sprites = new Map(ALL_SPRITES.map((s) => [s.id, s]));
    for (const cat of CATS) {
      expect(cat.sprite, `${cat.id} sin dibujo`).not.toBeNull();
      if (!cat.sprite) continue;
      expect(sprites.get(cat.sprite)?.animations.idle, cat.sprite).toBeDefined();
      expect(sprites.has(`${cat.sprite}_icon`), `${cat.sprite}_icon`).toBe(true);
    }
  });
});

describe('rarezas', () => {
  it('cada rareza tiene su huevo en el atlas y sus textos', () => {
    const ids = new Set(ALL_SPRITES.map((s) => s.id));
    for (const r of RARITIES) {
      expect(ids.has(`egg_${r.id}`), `egg_${r.id}`).toBe(true);
      expect(tKey(`rarity.${r.id}`)).not.toBe(`rarity.${r.id}`);
      expect(tKey(`rarityShout.${r.id}`)).not.toBe(`rarityShout.${r.id}`);
    }
  });

  it('los toques siguen el GDD §2.2 (1, 1, 1, 2, 2, 3, 3)', () => {
    expect(RARITIES.map((r) => r.taps)).toEqual([1, 1, 1, 2, 2, 3, 3]);
  });
});

describe('variantes', () => {
  it('cada variante tiene su sello del Catdex (con silueta) y sus textos', () => {
    const sprites = new Map(ALL_SPRITES.map((s) => [s.id, s]));
    for (const v of VARIANTS) {
      expect(sprites.get(`stamp_${v.id}`)?.silhouette, `stamp_${v.id}`).toBe(true);
      expect(tKey(`variant.${v.id}`)).not.toBe(`variant.${v.id}`);
    }
  });
});
