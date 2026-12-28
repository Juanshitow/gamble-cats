/**
 * Separar ilustraciones en capas (tools/build-intro.ts): alinear una variante con la imagen principal, recortar lo que
 * cambió entre las dos y emparejar los colores para que la unión no se note.
 */
export interface Picture {
  width: number;
  height: number;
  /** RGBA, fila por fila. */
  data: Uint8Array;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Un pedazo recortado y dónde va en la escena. */
export interface Layer extends Rect {
  image: Picture;
}

export type Point = readonly [x: number, y: number];
export type Quad = readonly [tl: Point, tr: Point, br: Point, bl: Point];

/** El color de las sombras: casi negro, tirando a morado. */
const SHADOW = [16, 6, 22] as const;

export function blank(width: number, height: number): Picture {
  return { width, height, data: new Uint8Array(width * height * 4) };
}

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

/** El color en un punto que puede caer entre píxeles: mezcla los cuatro vecinos. */
function sample(p: Picture, x: number, y: number, channel: number): number {
  const [cx, cy] = [clamp(x, 0, p.width - 1.001), clamp(y, 0, p.height - 1.001)];
  const [x0, y0] = [Math.floor(cx), Math.floor(cy)];
  const [u, v] = [cx - x0, cy - y0];
  const i = (y0 * p.width + x0) * 4 + channel;
  const at = (j: number): number => p.data[j] ?? 0;
  const top = at(i) * (1 - u) + at(i + 4) * u;
  const bottom = at(i + p.width * 4) * (1 - u) + at(i + p.width * 4 + 4) * u;
  return top * (1 - v) + bottom * v;
}

/**
 * La variante, corrida y escalada para calzar justo sobre `base`: el generador suele moverla unos píxeles. `ignore`
 * marca lo que cambió a propósito, que no sirve para comparar.
 */
export function alignTo(base: Picture, variant: Picture, ignore: readonly Rect[] = []): Picture {
  const { width: W, height: H } = base;
  const points: Point[] = [];
  for (let y = 24; y < H - 24; y += 13)
    for (let x = 24; x < W - 24; x += 13)
      if (!ignore.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h))
        points.push([x, y]);
  const cost = (s: number, tx: number, ty: number, step: number): number => {
    let sum = 0;
    let n = 0;
    for (let k = 0; k < points.length; k += step) {
      const [x, y] = points[k] as Point;
      const [sx, sy] = [(x - W / 2) * s + W / 2 + tx, (y - H / 2) * s + H / 2 + ty];
      const i = (y * W + x) * 4;
      sum += Math.min(80, Math.abs(sample(variant, sx, sy, 0) - (base.data[i] ?? 0)));
      sum += Math.min(80, Math.abs(sample(variant, sx, sy, 1) - (base.data[i + 1] ?? 0)));
      n++;
    }
    return sum / n;
  };
  let [best, s, tx, ty] = [cost(1, 0, 0, 1), 1, 0, 0];
  for (const [ds, dt] of [
    [0.004, 4],
    [0.002, 2],
    [0.001, 1],
    [0.0005, 0.5],
    [0.0002, 0.2],
  ] as const) {
    for (let improved = true; improved;) {
      improved = false;
      for (const [a, b, c] of [
        [ds, 0, 0],
        [-ds, 0, 0],
        [0, dt, 0],
        [0, -dt, 0],
        [0, 0, dt],
        [0, 0, -dt],
      ] as const) {
        const next = cost(s + a, tx + b, ty + c, 1);
        if (next >= best - 1e-6) continue;
        [best, s, tx, ty] = [next, s + a, tx + b, ty + c];
        improved = true;
      }
    }
  }
  console.log(
    `    calce: escala ${s.toFixed(4)}, corrida ${tx.toFixed(1)}, ${ty.toFixed(1)} · diferencia ${best.toFixed(1)}`,
  );
  const out = blank(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [sx, sy] = [(x - W / 2) * s + W / 2 + tx, (y - H / 2) * s + H / 2 + ty];
      const i = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) out.data[i + c] = Math.round(sample(variant, sx, sy, c));
      out.data[i + 3] = 255;
    }
  return out;
}

/** Recorta un rectángulo; `alpha` dice cuánto se ve de cada píxel (0 a 1), en coordenadas de la escena. */
export function cut(from: Picture, r: Rect, alpha?: (x: number, y: number) => number): Layer {
  const image = blank(r.w, r.h);
  for (let y = 0; y < r.h; y++)
    for (let x = 0; x < r.w; x++) {
      const [i, j] = [((r.y + y) * from.width + r.x + x) * 4, (y * r.w + x) * 4];
      const a = alpha ? clamp(alpha(r.x + x, r.y + y), 0, 1) : 1;
      image.data.set(from.data.subarray(i, i + 3), j);
      image.data[j + 3] = Math.round((from.data[i + 3] ?? 0) * a);
    }
  return { ...r, image };
}

/**
 * Un parche de la variante para poner sobre la base: el borde se esfuma en `soft` píxeles, y los colores se corrigen con
 * lo que se diferencian justo en ese borde, donde las dos deberían ser iguales.
 */
export function patch(base: Picture, variant: Picture, r: Rect, soft: number): Layer {
  const edge = (x: number, y: number): number =>
    Math.min(x - r.x, r.x + r.w - 1 - x, y - r.y, r.y + r.h - 1 - y);
  const shift = [0, 0, 0];
  let n = 0;
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      if (edge(x, y) > soft) continue;
      const i = (y * base.width + x) * 4;
      const d = [0, 1, 2].map((c) => (base.data[i + c] ?? 0) - (variant.data[i + c] ?? 0));
      if (d.some((v) => Math.abs(v) > 40)) continue;
      d.forEach((v, c) => (shift[c] = (shift[c] ?? 0) + v));
      n++;
    }
  const layer = cut(variant, r, (x, y) => (edge(x, y) + 0.5) / soft);
  for (let i = 0; i < layer.image.data.length; i += 4)
    for (let c = 0; c < 3; c++)
      layer.image.data[i + c] = clamp(
        (layer.image.data[i + c] ?? 0) + (shift[c] ?? 0) / Math.max(1, n),
        0,
        255,
      );
  return layer;
}

function spread(mask: Uint8Array, w: number, r: number, want: 0 | 1): Uint8Array {
  // Dos pasadas (filas y columnas): alcanza para agrandar o achicar unos pocos píxeles.
  const pass = (from: Uint8Array, step: number): Uint8Array => {
    const out = from.slice();
    for (let i = 0; i < from.length; i++) {
      if (from[i] === want) continue;
      for (let d = 1; d <= r; d++)
        if (from[i - d * step] === want || from[i + d * step] === want) {
          out[i] = want;
          break;
        }
    }
    return out;
  };
  return pass(pass(mask, 1), w);
}

/**
 * Lo que está en `withIt` y no en `without` (p. ej. tus patitas), con el fondo transparente. Se queda con los pedazos de
 * más de `minSize` píxeles y les tapa los huecos. `sure` es la diferencia que seguro es la pieza; entre `threshold` y
 * `sure` (el contorno) solo cuenta lo que está pegado a ella, para no llevarse pedacitos del fondo. Donde la pieza y el
 * fondo se parecen (un traje negro en lo oscuro) hace falta ayuda: `shape` es su silueta marcada a mano.
 */
export function difference(
  withIt: Picture,
  without: Picture,
  r: Rect,
  {
    threshold = 60,
    sure = 140,
    minSize = 4000,
    shape,
  }: { threshold?: number; sure?: number; minSize?: number; shape?: Shape } = {},
): Layer {
  const n = r.w * r.h;
  const maybe = new Uint8Array(n);
  let mask: Uint8Array = new Uint8Array(n);
  for (let y = 0; y < r.h; y++)
    for (let x = 0; x < r.w; x++) {
      const i = ((r.y + y) * withIt.width + r.x + x) * 4;
      let d = 0;
      for (let c = 0; c < 3; c++)
        d += Math.abs((withIt.data[i + c] ?? 0) - (without.data[i + c] ?? 0));
      if (d > threshold) maybe[y * r.w + x] = 1;
      if (d > sure) mask[y * r.w + x] = 1;
      if (!shape) continue;
      const inside = shape(r.x + x, r.y + y);
      if (inside < -4) maybe[y * r.w + x] = mask[y * r.w + x] = 0;
      if (inside > 0) mask[y * r.w + x] = 1;
    }
  mask = spread(spread(mask, r.w, 3, 1), r.w, 3, 0);
  // Cada mancha se recorre entera: las chicas se borran, y los huecos que no tocan el borde se rellenan.
  const flood = (value: 0 | 1, use: (blob: number[], touchesEdge: boolean) => void): void => {
    const seen = new Uint8Array(n);
    for (let start = 0; start < n; start++) {
      if (seen[start] || mask[start] !== value) continue;
      const blob = [start];
      let touches = false;
      seen[start] = 1;
      for (let k = 0; k < blob.length; k++) {
        const p = blob[k] as number;
        const [x, y] = [p % r.w, Math.floor(p / r.w)];
        if (x === 0 || y === 0 || x === r.w - 1 || y === r.h - 1) touches = true;
        for (const [q, ok] of [
          [p - 1, x > 0],
          [p + 1, x < r.w - 1],
          [p - r.w, y > 0],
          [p + r.w, y < r.h - 1],
        ] as const)
          if (ok && !seen[q] && mask[q] === value) {
            seen[q] = 1;
            blob.push(q);
          }
      }
      use(blob, touches);
    }
  };
  flood(1, (blob) => {
    if (blob.length < minSize) for (const p of blob) mask[p] = 0;
  });
  flood(0, (blob, touches) => {
    if (!touches) for (const p of blob) mask[p] = 1;
  });
  const around = spread(mask, r.w, 5, 1);
  for (let p = 0; p < n; p++) if (around[p] && maybe[p]) mask[p] = 1;
  const soft = (x: number, y: number): number => {
    let sum = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const [cx, cy] = [clamp(x - r.x + i, 0, r.w - 1), clamp(y - r.y + j, 0, r.h - 1)];
        sum += mask[cy * r.w + cx] ?? 0;
      }
    return sum / 9;
  };
  return cut(withIt, r, soft);
}

/** Cuánto está un punto adentro de una silueta, en píxeles (negativo = afuera). */
export type Shape = (x: number, y: number) => number;

/** Una silueta a partir de su contorno. */
export function silhouette(points: readonly Point[]): Shape {
  return (x, y) => {
    let inside = false;
    let near = Infinity;
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length] as Point;
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
      const [dx, dy] = [bx - ax, by - ay];
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / Math.max(1, dx * dx + dy * dy), 0, 1);
      near = Math.min(near, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    });
    return inside ? near : -near;
  };
}

/** Cuánto está un punto adentro de una forma de cuatro lados (en píxeles; negativo = afuera). */
export function insideQuad(q: Quad, x: number, y: number): number {
  let inside = Infinity;
  q.forEach(([ax, ay], i) => {
    const [bx, by] = q[(i + 1) % 4] as Point;
    const length = Math.hypot(bx - ax, by - ay);
    inside = Math.min(inside, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / length);
  });
  return inside;
}

/** Borra lo que hay dentro de `area` estirando los colores de los costados de cada fila. */
export function erase(from: Picture, r: Rect, area: (x: number, y: number) => boolean): Picture {
  const out = { ...from, data: from.data.slice() };
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      if (!area(x, y)) continue;
      let [a, b] = [x, x];
      while (a > r.x && area(a, y)) a--;
      while (b < r.x + r.w && area(b, y)) b++;
      const u = (x - a) / (b - a);
      for (let c = 0; c < 3; c++)
        out.data[(y * from.width + x) * 4 + c] = Math.round(
          sample(from, a, y, c) * (1 - u) + sample(from, b, y, c) * u,
        );
    }
  return out;
}

/**
 * Pinta `ink` (transparente donde no hay nada) dentro de un cuadrilátero, como si estuviera impreso en una carta
 * inclinada. `where` limita dónde: así no pinta encima de una patita.
 */
export function print(
  onto: Layer,
  ink: Picture,
  q: Quad,
  where: (x: number, y: number) => boolean = () => true,
): void {
  // Proyección del cuadrado unidad al cuadrilátero, y su inversa para saber qué punto del dibujo toca.
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const [dx1, dx2, dx3] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [dy1, dy2, dy3] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const h = (dx1 * dy3 - dx3 * dy1) / det;
  const [a, b, c] = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0];
  const [d, e, f] = [y1 - y0 + g * y1, y3 - y0 + h * y3, y0];
  const inverse = [
    [e - f * h, c * h - b, b * f - c * e],
    [f * g - d, a - c * g, c * d - a * f],
    [d * h - e * g, b * g - a * h, a * e - b * d],
  ] as const;
  const { image } = onto;
  for (let j = 0; j < image.height; j++)
    for (let i = 0; i < image.width; i++) {
      const [px, py] = [onto.x + i + 0.5, onto.y + j + 0.5];
      const [u, v, w] = inverse.map((m) => m[0] * px + m[1] * py + m[2]) as [
        number,
        number,
        number,
      ];
      const [s, t] = [u / w, v / w];
      if (s <= 0 || s >= 1 || t <= 0 || t >= 1 || !where(px, py)) continue;
      // Varias muestras por píxel: el dibujo es más grande que la carta y si no, sale dentado.
      const [sx, sy] = [s * ink.width - 0.5, t * ink.height - 0.5];
      const alpha = sample(ink, sx, sy, 3) / 255;
      const k = (j * image.width + i) * 4;
      for (let n = 0; n < 3; n++)
        image.data[k + n] = Math.round(
          (image.data[k + n] ?? 0) * (1 - alpha) + sample(ink, sx, sy, n) * alpha,
        );
    }
}

/** El rectángulo más chico que contiene lo visible de una capa. */
export function trim(layer: Layer): Layer {
  const { image } = layer;
  let [x0, y0, x1, y1] = [image.width, image.height, -1, -1];
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++)
      if ((image.data[(y * image.width + x) * 4 + 3] ?? 0) > 2) {
        [x0, y0] = [Math.min(x0, x), Math.min(y0, y)];
        [x1, y1] = [Math.max(x1, x), Math.max(y1, y)];
      }
  const box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  const inner = cut(image, box);
  return { ...inner, x: layer.x + x0, y: layer.y + y0 };
}

/** Le pinta una sombra suave por detrás, corrida `down` píxeles: así el navegador no la calcula en cada cuadro. */
export function withShadow(layer: Layer, down: number, blur: number, strength: number): Layer {
  const pad = blur * 2 + down;
  const [w, h] = [layer.w + pad * 2, layer.h + pad * 2];
  let shade = new Float32Array(w * h);
  for (let y = 0; y < layer.h; y++)
    for (let x = 0; x < layer.w; x++)
      shade[(y + pad + down) * w + x + pad] =
        (layer.image.data[(y * layer.w + x) * 4 + 3] ?? 0) / 255;
  // Dos promedios seguidos, por filas y por columnas: casi un desenfoque gaussiano.
  for (const step of [1, w, 1, w]) {
    const next = new Float32Array(shade.length);
    for (let i = 0; i < shade.length; i++) {
      let sum = 0;
      for (let d = -blur; d <= blur; d++) sum += shade[i + d * step] ?? 0;
      next[i] = sum / (blur * 2 + 1);
    }
    shade = next;
  }
  const image = blank(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const [sx, sy] = [x - pad, y - pad];
      const inside = sx >= 0 && sy >= 0 && sx < layer.w && sy < layer.h;
      const j = (sy * layer.w + sx) * 4;
      const a = inside ? (layer.image.data[j + 3] ?? 0) / 255 : 0;
      const under = (shade[y * w + x] ?? 0) * strength * (1 - a);
      const alpha = a + under;
      if (alpha <= 0) continue;
      SHADOW.forEach((dark, c) => {
        const own = a > 0 ? (layer.image.data[j + c] ?? 0) : 0;
        image.data[i + c] = Math.round((own * a + dark * under) / alpha);
      });
      image.data[i + 3] = Math.round(alpha * 255);
    }
  return { x: layer.x - pad, y: layer.y - pad, w, h, image };
}

/**
 * Las lamparitas de un cartel, apagadas: dos capas con una de cada dos, para que se prendan por turnos. Las encuentra
 * solas: son las manchas casi blancas de entre `size` píxeles dentro de cada zona, ordenadas alrededor de su centro.
 */
export function bulbs(
  from: Picture,
  zones: readonly Rect[],
  size: readonly [min: number, max: number],
): [Layer, Layer] {
  const off = [blank(from.width, from.height), blank(from.width, from.height)] as const;
  for (const r of zones) {
    const lit = (x: number, y: number): boolean => {
      const i = (y * from.width + x) * 4;
      const [red = 0, green = 0, blue = 0] = from.data.subarray(i, i + 3);
      return red > 238 && green > 214 && blue > 120;
    };
    const seen = new Set<number>();
    const found: { x: number; y: number; r: number }[] = [];
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) {
        if (seen.has(y * from.width + x) || !lit(x, y)) continue;
        const blob: Point[] = [[x, y]];
        seen.add(y * from.width + x);
        for (let k = 0; k < blob.length; k++) {
          const [bx, by] = blob[k] as Point;
          for (const [nx, ny] of [
            [bx - 1, by],
            [bx + 1, by],
            [bx, by - 1],
            [bx, by + 1],
          ] as const) {
            const key = ny * from.width + nx;
            const inside = nx >= r.x && ny >= r.y && nx < r.x + r.w && ny < r.y + r.h;
            if (!inside || seen.has(key) || !lit(nx, ny)) continue;
            seen.add(key);
            blob.push([nx, ny]);
          }
        }
        if (blob.length < size[0] || blob.length > size[1]) continue;
        // Redondas: un reflejo en el metal es más largo que alto.
        const long = (axis: 0 | 1): number => {
          const at = blob.map((p) => p[axis]);
          return Math.max(...at) - Math.min(...at) + 1;
        };
        if (Math.max(long(0), long(1)) > Math.min(long(0), long(1)) * 1.6) continue;
        const mean = (axis: 0 | 1): number => blob.reduce((s, p) => s + p[axis], 0) / blob.length;
        found.push({ x: mean(0), y: mean(1), r: Math.sqrt(blob.length / Math.PI) });
      }
    const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
    const around = (b: { x: number; y: number }): number => Math.atan2(b.y - cy, b.x - cx);
    found.sort((a, b) => around(a) - around(b));
    console.log(`    lamparitas: ${found.length}`);
    found.forEach((b, k) => {
      const reach = b.r * 1.35 + 1.5;
      const { data } = off[k % 2 === 0 ? 0 : 1];
      for (let y = Math.floor(b.y - reach); y <= b.y + reach; y++)
        for (let x = Math.floor(b.x - reach); x <= b.x + reach; x++) {
          const a = clamp(reach - Math.hypot(x - b.x, y - b.y), 0, 1);
          const i = (y * from.width + x) * 4;
          if (a * 255 <= (data[i + 3] ?? 0)) continue;
          [0.66, 0.42, 0.34].forEach((dim, c) => {
            data[i + c] = Math.round((from.data[i + c] ?? 0) * dim);
          });
          data[i + 3] = Math.round(a * 255);
        }
    });
  }
  const whole = { x: 0, y: 0, w: from.width, h: from.height };
  return [trim(cut(off[0], whole)), trim(cut(off[1], whole))];
}

/** La imagen corrida para arriba y para abajo `reach` píxeles y promediada: se ve pasar a toda velocidad. */
export function smear(from: Picture, reach: number): Picture {
  const out = blank(from.width, from.height);
  for (let x = 0; x < from.width; x++)
    for (let y = 0; y < from.height; y++) {
      const sum = [0, 0, 0, 0];
      for (let d = -reach; d <= reach; d += 2) {
        const i = (clamp(y + d, 0, from.height - 1) * from.width + x) * 4;
        const a = from.data[i + 3] ?? 0;
        for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (from.data[i + c] ?? 0) * a;
        sum[3] = (sum[3] ?? 0) + a;
      }
      const alpha = sum[3] ?? 0;
      const j = (y * from.width + x) * 4;
      if (alpha === 0) continue;
      for (let c = 0; c < 3; c++) out.data[j + c] = Math.round((sum[c] ?? 0) / alpha);
      out.data[j + 3] = Math.round(alpha / (reach + 1));
    }
  return out;
}
