/**
 * Ganchos para `npm run snap` (Playwright).
 * Las escenas avisan cuándo están listas y publican puntos clickeables con nombre
 * (en coordenadas del juego, 640×360), para que el script de capturas pueda interactuar.
 * En desarrollo también hay acciones de depuración (p. ej. cargar una partida de muestra).
 * No afectan al juego: es solo un objeto en `window.__gc`.
 */

/** Algunas aceptan un número: `intro 5` abre la quinta página. */
export type DebugAction = (arg?: number) => void;

export interface SnapHooks {
  ready: boolean;
  scene: string;
  points: Record<string, { x: number; y: number }>;
  /** Solo en `npm run dev`/`snap` (import.meta.env.DEV); vacío en producción. */
  actions: Record<string, DebugAction>;
  /** Sonidos que quedaron cargados (para que `npm run snap` avise si falta alguno). */
  audio: string[];
  /**
   * Reloj del juego en ms. Sin GPU el juego puede ir más lento que el reloj real, así que las
   * tiras de fotogramas se sacan según este tiempo y no según el de Playwright.
   */
  clock: () => number;
  /**
   * Gatos revelados hasta ahora y si el último sacó tarjeta (revelación rápida: los repetidos no).
   * Así `npm run snap` sabe si tiene que cobrar una tarjeta después de abrir un huevo.
   */
  reveals: { count: number; card: boolean };
  /** Lo que les queda a los buffs, sumado (ms): así se comprueba que la pausa los congela. */
  buffMs: () => number;
  /** Qué canción suena (docs/ARTE_Y_SONIDO.md §7.2). */
  music: () => string;
  /** Se pidió otra canción y todavía no entró. */
  musicArriving: () => boolean;
}

declare global {
  interface Window {
    __gc?: SnapHooks;
  }
}

function hooks(): SnapHooks {
  window.__gc ??= {
    ready: false,
    scene: '',
    points: {},
    actions: {},
    audio: [],
    clock: () => performance.now(),
    reveals: { count: 0, card: false },
    buffMs: () => 0,
    music: () => '',
    musicArriving: () => false,
  };
  return window.__gc;
}

export function registerSnapPoint(name: string, x: number, y: number): void {
  hooks().points[name] = { x: Math.round(x), y: Math.round(y) };
}

export function removeSnapPoint(name: string): void {
  delete hooks().points[name];
}

/** Quita todos los puntos cuyo nombre empieza con `prefix` (p. ej. al reconstruir una escena). */
export function removeSnapPoints(prefix: string): void {
  for (const name of Object.keys(hooks().points)) {
    if (name.startsWith(prefix)) delete hooks().points[name];
  }
}

export function markSceneReady(sceneKey: string): void {
  const h = hooks();
  h.scene = sceneKey;
  h.ready = true;
}

export function reportLoadedAudio(key: string): void {
  hooks().audio.push(key);
}

export function provideMusic(read: { playing: () => string; arriving: () => boolean }): void {
  hooks().music = read.playing;
  hooks().musicArriving = read.arriving;
}

export function provideBuffMs(read: () => number): void {
  hooks().buffMs = read;
}

export function noteReveal(card: boolean): void {
  const r = hooks().reveals;
  r.count++;
  r.card = card;
}

export function setSnapClock(clock: () => number): void {
  hooks().clock = clock;
}

/** Las acciones de depuración registradas (vacío en producción). Las usa la barra de desarrollo. */
export function debugActions(): Readonly<Record<string, DebugAction>> {
  return hooks().actions;
}

/** Acción de depuración. Solo se registra en desarrollo: en producción no hace nada. */
export function registerDebugAction(name: string, fn: DebugAction): void {
  if (import.meta.env.DEV) hooks().actions[name] = fn;
}
