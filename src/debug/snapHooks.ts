/**
 * Ganchos para `npm run snap` (Playwright).
 * Las escenas avisan cuándo están listas y publican puntos clickeables con nombre
 * (en coordenadas del juego, 640×360), para que el script de capturas pueda interactuar.
 * No afectan al juego: es solo un objeto en `window.__gc`.
 */
export interface SnapHooks {
  ready: boolean;
  scene: string;
  points: Record<string, { x: number; y: number }>;
}

declare global {
  interface Window {
    __gc?: SnapHooks;
  }
}

function hooks(): SnapHooks {
  window.__gc ??= { ready: false, scene: '', points: {} };
  return window.__gc;
}

export function registerSnapPoint(name: string, x: number, y: number): void {
  hooks().points[name] = { x, y };
}

export function markSceneReady(sceneKey: string): void {
  const h = hooks();
  h.scene = sceneKey;
  h.ready = true;
}
