import { describe, expect, it } from 'vitest';
import { measureText, wrappedLines } from '../art/fonts/dsl';
import gcSmall from '../art/fonts/gc_small';
import { ALL_SPRITES } from '../art/index';
import { BARON } from '../src/data/cats/secret';
import { CATS, catsOfRarity } from '../src/data/cats';
import { RARITIES, RARITY_IDS } from '../src/data/rarities';
import { VARIANTS } from '../src/data/variants';
import { ABILITIES } from '../src/data/abilities';
import { MOM_ACCESSORIES } from '../src/data/momAccessories';
import { UPGRADES } from '../src/data/upgrades';
import { CARD_DESC } from '../src/data/reveal';
import { BUY_MODES } from '../src/core/upgrades';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { CHIP_PRIZES, WHEEL_SLICES } from '../src/data/events';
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

  it('los textos de Ajustes y las pestañas del Catdex entran en su lugar (es y en)', () => {
    for (const lang of ['es', 'en'] as const) {
      const width = (key: string): number => measureText(gcSmall, tKey(key, undefined, lang));
      // Botones de media fila (75 px) y los de las ventanas (108 px), con aire a los lados.
      for (const key of ['settings.saveCopy', 'settings.loadCopy'])
        expect(width(key), `${lang} ${key}`).toBeLessThanOrEqual(67);
      for (const key of ['copy.confirmNo', 'copy.confirmYes', 'erase.yes', 'erase.sureNo'])
        expect(width(key), `${lang} ${key}`).toBeLessThanOrEqual(98);
      const tabs = ['tabCats', 'tabOdds', 'tabAchievements', 'tabStats'];
      const row = tabs.reduce((sum, key) => sum + width(`catdex.${key}`) + 12, -12);
      expect(row, `${lang}: pestañas`).toBeLessThanOrEqual(220);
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

  it('la descripción de cada gato entra en la tarjeta sin pisar el dinero (es y en)', () => {
    for (const lang of ['es', 'en'] as const) {
      for (const cat of CATS) {
        const desc = tKey(cat.descKey, undefined, lang);
        const lines = wrappedLines(gcSmall, desc, CARD_DESC.width);
        expect(lines, `${lang} ${cat.id}: "${desc}"`).toBeLessThanOrEqual(CARD_DESC.maxLines);
      }
    }
  });

  it('el gato secreto tiene sus textos, su dibujo y su ícono', () => {
    const sprites = new Map(ALL_SPRITES.map((s) => [s.id, s]));
    expect(sprites.get(BARON.sprite)?.animations.idle).toBeDefined();
    expect(sprites.has(`${BARON.sprite}_icon`)).toBe(true);
    for (const lang of ['es', 'en'] as const)
      for (const key of [BARON.nameKey, BARON.descKey]) expect(allKeys(lang)).toContain(key);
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

describe('Tienda (Hito 5)', () => {
  const has = (key: string, lang: 'es' | 'en') => allKeys(lang).includes(key);

  it('cada mejora tiene nombre, descripción y texto de su efecto en ambos idiomas', () => {
    for (const lang of ['es', 'en'] as const) {
      for (const u of UPGRADES) {
        expect(has(`upgrade.${u.id}.name`, lang), `${lang} ${u.id}`).toBe(true);
        expect(has(`upgrade.${u.id}.desc`, lang), `${lang} ${u.id}`).toBe(true);
        expect(has(`shop.stat.${u.effect}`, lang), `${lang} ${u.effect}`).toBe(true);
      }
    }
  });

  it('cada habilidad tiene nombre y descripción en ambos idiomas', () => {
    for (const lang of ['es', 'en'] as const) {
      for (const a of ABILITIES) {
        expect(has(`ability.${a.id}.name`, lang), `${lang} ${a.id}`).toBe(true);
        expect(has(`ability.${a.id}.desc`, lang), `${lang} ${a.id}`).toBe(true);
      }
    }
  });

  it('los modos de compra x1 / x10 / MAX tienen su texto', () => {
    for (const mode of BUY_MODES) expect(tKey(`shop.mode.${mode}`)).not.toBe(`shop.mode.${mode}`);
  });

  it('cada accesorio de Mamá tiene su nombre', () => {
    for (const a of MOM_ACCESSORIES) {
      expect(tKey(`momAccessory.${a.id}`)).not.toBe(`momAccessory.${a.id}`);
    }
  });

  it('cada logro tiene nombre y descripción en ambos idiomas (Hito 6)', () => {
    for (const lang of ['es', 'en'] as const) {
      for (const a of ACHIEVEMENTS) {
        expect(has(`achievement.${a.id}.name`, lang), `${lang} ${a.id}`).toBe(true);
        expect(has(`achievement.${a.id}.desc`, lang), `${lang} ${a.id}`).toBe(true);
      }
    }
  });

  it('cada premio de la Ficha y de la Rueda tiene nombre e ícono', () => {
    const sprites = new Set(ALL_SPRITES.map((s) => s.id));
    for (const p of [...CHIP_PRIZES, ...WHEEL_SLICES]) {
      for (const lang of ['es', 'en'] as const) {
        expect(has(`reward.${p.id}`, lang), `${lang} ${p.id}`).toBe(true);
      }
      expect(sprites.has(p.icon), p.icon).toBe(true);
    }
  });
});
