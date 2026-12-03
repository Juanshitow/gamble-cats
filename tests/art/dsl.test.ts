import { describe, expect, it } from 'vitest';
import {
  art,
  blobStarts,
  defineSprite,
  ellipse,
  findOrphans,
  halfShape,
  mirror,
  outline,
  overlay,
  polygon,
  recolor,
  recolorMask,
  shade,
  shift,
  stroke,
  symmetric,
  validateSprite,
} from '../../art/sprites/dsl';

describe('art`...`', () => {
  it('quita la sangría y las líneas vacías', () => {
    const rows = art`
      .k.
      kck
    `;
    expect(rows).toEqual(['.k.', 'kck']);
  });
});

describe('transformaciones', () => {
  const base = ['ab.', '.cd'];

  it('mirror invierte cada fila', () => {
    expect(mirror(base)).toEqual(['.ba', 'dc.']);
  });

  it('symmetric arma el dibujo completo desde la mitad izquierda', () => {
    expect(symmetric(['ab'])).toEqual(['abba']);
    expect(symmetric(['ab'], true)).toEqual(['aba']);
  });

  it('shift mueve el contenido y rellena con transparente', () => {
    expect(shift(base, 1, 0)).toEqual(['.ab', '..c']);
    expect(shift(base, 0, 1)).toEqual(['...', 'ab.']);
  });

  it('overlay: "." deja ver, "_" borra y lo que se sale se recorta', () => {
    expect(overlay(['aaa', 'aaa'], ['.x', '_.'], 1, 0)).toEqual(['aax', 'a.a']);
    expect(overlay(['aa'], ['xyz'], 1, 0)).toEqual(['ax']);
  });

  it('recolor respeta la región', () => {
    expect(recolor(['aaaa'], { a: 'b' }, { x: 1, y: 0, w: 2, h: 1 })).toEqual(['abba']);
  });

  it('recolorMask solo cambia los caracteres del mapa (nunca pinta lo transparente)', () => {
    expect(recolorMask(['.aa.'], ['####'], 0, 0, { a: 'b' })).toEqual(['.bb.']);
  });

  it('outline rodea con vecinos en cruz (sin esquinas) y no tapa el relleno', () => {
    const rows = outline(['...', '.c.', '...']);
    expect(rows).toEqual(['.k.', 'kck', '.k.']);
  });

  it('shade sombrea el borde exterior de la silueta', () => {
    expect(shade(['.aaa.'], { side: 'right', depth: 2, from: 'a', to: 'b' })).toEqual(['.abb.']);
    expect(shade(['a', 'a', '.'], { side: 'bottom', depth: 1, from: 'a', to: 'b' })).toEqual([
      'a',
      'b',
      '.',
    ]);
  });

  it('halfShape arma media silueta desde donde empieza cada fila', () => {
    expect(halfShape(3, [null, 1, 0], 'c')).toEqual(['...', '.cc', 'ccc']);
  });
});

describe('validateSprite', () => {
  const sprite = (frame: string[], legend = {}) =>
    defineSprite({
      id: 'test_sprite',
      group: 'test',
      size: [3, 2],
      legend,
      animations: { idle: { fps: 4, loop: true, frames: [frame] } },
    });

  it('acepta un sprite correcto', () => {
    expect(validateSprite(sprite(['.k.', 'kck']))).toEqual([]);
  });

  it('detecta filas de largo incorrecto con su ubicación', () => {
    const errors = validateSprite(sprite(['.k.', 'kc']));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('idle › frame 0 › fila 1');
  });

  it('detecta caracteres fuera de la leyenda', () => {
    expect(validateSprite(sprite(['.k.', 'kZk']))[0]).toContain('"Z" no está en la leyenda');
  });

  it('detecta colores fuera de la paleta', () => {
    const errors = validateSprite(sprite(['.k.', 'kZk'], { Z: 'magenta' as never }));
    expect(errors.some((e) => e.includes('no está en la paleta'))).toBe(true);
  });

  it('detecta un alto incorrecto', () => {
    expect(validateSprite(sprite(['.k.']))[0]).toContain('tiene 1 filas, se esperaban 2');
  });
});

describe('findOrphans', () => {
  it('encuentra píxeles sin vecinos opacos (ni en diagonal)', () => {
    const legend = defineSprite({
      id: 'x',
      group: 'x',
      size: [1, 1],
      animations: { a: { fps: 1, loop: false, frames: [['.']] } },
    }).legend;
    expect(findOrphans(['k...', '....', '..kk'], legend)).toEqual([{ x: 0, y: 0 }]);
    expect(findOrphans(['k.', '.k'], legend)).toEqual([]);
  });
});

describe('formas', () => {
  it('ellipse rellena un óvalo simétrico', () => {
    const rows = ellipse(6, 4, 3, 2, 3, 2, 'c');
    expect(rows).toHaveLength(4);
    for (const row of rows) expect(row).toBe([...row].reverse().join(''));
    expect(rows[1]).toBe('cccccc');
  });

  it('polygon rellena un triángulo', () => {
    expect(
      polygon(
        4,
        2,
        [
          [0, 0],
          [4, 0],
          [0, 2],
        ],
        'c',
      ),
    ).toEqual(['ccc.', 'c...']);
  });

  it('stroke traza una línea gruesa entre puntos', () => {
    const rows = stroke(
      5,
      3,
      [
        [0.5, 1.5],
        [4.5, 1.5],
      ],
      0.6,
      'c',
    );
    expect(rows).toEqual(['.....', 'ccccc', '.....']);
  });

  it('blobStarts da una silueta que se angosta arriba y abajo', () => {
    const starts = blobStarts(10, 12, 1, 10, 2, 2);
    expect(starts[0]).toBeNull();
    expect(starts[11]).toBeNull();
    const mid = starts[5] ?? 99;
    expect(starts[1]).toBeGreaterThan(mid);
    expect(starts[10]).toBeGreaterThan(mid);
    expect(mid).toBe(1);
  });
});
