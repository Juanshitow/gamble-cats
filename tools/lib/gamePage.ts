/**
 * El juego abierto en el navegador de Playwright, para sacarle fotos: cómo esperar a que esté listo, dónde clickear y qué
 * acciones de depuración tiene (`src/debug/snapHooks.ts`). Lo usan `npm run snap` y `npm run promo`.
 */
import type { Page } from 'playwright';

/**
 * SwiftShader: WebGL por software, para que funcione sin GPU (CI, máquinas virtuales). La placa simulada es para el juego; la
 * página se compone sin ella, o se atora con las capas de la intro.
 */
export const BROWSER_ARGS = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-gpu-compositing',
];

export const GAME = { width: 640, height: 360 };

export interface SnapHooks {
  ready: boolean;
  scene: string;
  points: Record<string, { x: number; y: number }>;
  actions: Record<string, () => void>;
  audio: string[];
  clock: () => number;
  reveals: { count: number; card: boolean };
  buffMs: () => number;
  music: () => string;
  musicArriving: () => boolean;
}

export async function waitForScene(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as { __gc?: SnapHooks }).__gc?.ready === true,
    undefined,
    { timeout: 15_000 },
  );
  // Deja pasar unos frames para que lo creado en create() ya esté dibujado.
  await page.waitForTimeout(300);
}

/** Convierte coordenadas del juego (640×360) a coordenadas de la página, según el escalado. */
export async function pagePoint(page: Page, pointName: string): Promise<{ x: number; y: number }> {
  const target = await page.evaluate((name) => {
    const hooks = (window as unknown as { __gc?: SnapHooks }).__gc;
    const point = hooks?.points[name];
    const canvas = document.querySelector('canvas');
    if (!point || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + (point.x * rect.width) / canvas.width,
      y: rect.top + (point.y * rect.height) / canvas.height,
    };
  }, pointName);
  if (!target) throw new Error(`No existe el punto de snap "${pointName}"`);
  return target;
}

export async function clickGamePoint(page: Page, pointName: string): Promise<void> {
  const { x, y } = await pagePoint(page, pointName);
  await page.mouse.click(x, y);
}

/**
 * Un click para apurar el texto de `pointName`, solo si todavía se está escribiendo (no existe su `_ready`): si ya
 * terminó, ese click pasaría al siguiente. Mira y clickea dentro de la página, en el mismo instante; desde afuera, en
 * un computador lento, el texto puede terminar entre una cosa y la otra.
 */
export async function hurryText(page: Page, pointName: string): Promise<void> {
  await page.evaluate((name) => {
    const { points } = (window as unknown as { __gc: SnapHooks }).__gc;
    const point = points[name];
    const canvas = document.querySelector('canvas');
    if (!point || !canvas || `${name}_ready` in points) return;
    const rect = canvas.getBoundingClientRect();
    const at = {
      clientX: rect.left + (point.x * rect.width) / canvas.width,
      clientY: rect.top + (point.y * rect.height) / canvas.height,
      bubbles: true,
    };
    canvas.dispatchEvent(new MouseEvent('mousedown', { ...at, buttons: 1 }));
    canvas.dispatchEvent(new MouseEvent('mouseup', at));
  }, pointName);
}

/** Espera a que un punto exista (terminó una transición) o a que deje de existir. */
export async function waitForPoint(page: Page, name: string, exists = true): Promise<void> {
  await page.waitForFunction(
    ([point, want]) =>
      (point as string) in ((window as unknown as { __gc?: SnapHooks }).__gc?.points ?? {}) ===
      want,
    [name, exists],
  );
}

/** Qué canción suena, cuando ya entró la que se pidió. */
export async function settledMusic(page: Page): Promise<string> {
  await page.waitForFunction(
    () => !(window as unknown as { __gc: SnapHooks }).__gc.musicArriving(),
    undefined,
    { timeout: 10_000 },
  );
  return page.evaluate(() => (window as unknown as { __gc: SnapHooks }).__gc.music());
}

/** Ejecuta una acción de depuración del juego (solo existen en desarrollo). */
export async function act(page: Page, name: string): Promise<void> {
  await page.evaluate(
    (n) =>
      (window as unknown as { __gc: { actions: Record<string, () => void> } }).__gc.actions[n]?.(),
    name,
  );
}

/** Espera a estar adentro de la Sala VIP (con el telón ya abierto) o de vuelta en el escenario. */
export function waitForLounge(page: Page, inside = true): Promise<void> {
  return waitForPoint(page, 'lounge_ui_back', inside);
}

export async function enterLounge(page: Page): Promise<void> {
  await clickGamePoint(page, 'lounge_door');
  await waitForLounge(page);
  await page.waitForTimeout(300);
}
