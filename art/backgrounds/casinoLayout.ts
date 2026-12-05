/**
 * Posiciones de los escenarios del casino (640×360). Las usan los dibujos de fondo
 * (art/backgrounds/) y las escenas del juego, para que siempre coincidan.
 *
 * La interfaz ya no ocupa columnas fijas: la tienda y el Catdex son menús que se despliegan
 * desde botones en los bordes, así que el escenario usa todo el ancho y Mamá va al centro.
 */
export const SCREEN = { width: 640, height: 360 } as const;

/** Centro horizontal del escenario. */
export const STAGE_X = SCREEN.width / 2;

/** Tamaños de Mamá, su cojín y los huevos (docs/ARTE_Y_SONIDO.md §2). */
export const MOM_SIZE = 96;
export const CUSHION_SIZE = { w: 116, h: 30 } as const;
/** Fila del cojín (desde su borde superior) donde se apoya Mamá. */
export const CUSHION_SEAT = 11;
export const EGG_SIZE = { w: 24, h: 30 } as const;

/** Tragamonedas del fondo (gabinete sin la palanca) y su tira de luces animada. */
export const SLOT_MACHINE = { w: 36, h: 82 } as const;
export const SLOT_LIGHTS_OFFSET = { x: 4, y: 3 } as const;

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Dónde pueden caer los huevos. Las coordenadas son del punto de apoyo del huevo (borde inferior
 * al centro), y el huevo entero (EGG_SIZE) nunca puede tapar una zona de `blocked`.
 */
export interface EggFloor {
  x: readonly [min: number, max: number];
  y: readonly [min: number, max: number];
  /** Si está, el punto de apoyo además tiene que caer dentro de esta elipse (mesa ovalada). */
  ellipse?: { cx: number; cy: number; rx: number; ry: number };
  blocked: readonly Rect[];
}

/** Todo lo que una vista del escenario necesita para colocar las cosas. */
export interface StageLayout {
  /** Mamá: centro x y la línea donde se apoya (su borde inferior). */
  mom: Point;
  /** Cojín: centro x y borde superior. */
  cushion: Point;
  slotMachines: readonly Point[];
  /** Zona del piso donde caen los huevos (cada uno en un lugar al azar). */
  eggFloor: EggFloor;
}

/**
 * Barra de progreso de Mamá: marco de w×h; el relleno va adentro, a `inset` px de cada borde.
 * `x`/`y` = esquina superior izquierda en la vista frontal (centrada bajo el cojín).
 */
export const PROGRESS_BAR = { w: 128, h: 12, inset: 3, x: STAGE_X - 64, y: 266 } as const;
export const PROGRESS_FILL = {
  w: PROGRESS_BAR.w - 2 * PROGRESS_BAR.inset,
  h: PROGRESS_BAR.h - 2 * PROGRESS_BAR.inset,
} as const;

// ---- Vista frontal (por defecto) -------------------------------------------------------------

/** Baranda dorada de la mesa: de aquí hacia abajo es fieltro. */
export const RAIL_Y = 236;
export const RAIL_H = 7;

const FRONT_CUSHION_Y = 232;

/** Mamá, su cojín, la barra y el texto "n/N": ningún huevo puede taparlos. */
const FRONT_MOM_ZONE: Rect = { x: STAGE_X - 68, y: 140, w: 136, h: 156 };

export const FRONT: StageLayout = {
  cushion: { x: STAGE_X, y: FRONT_CUSHION_Y },
  mom: { x: STAGE_X, y: FRONT_CUSHION_Y + CUSHION_SEAT },
  // Simétricas alrededor de Mamá, con un hueco para ella y su cojín.
  slotMachines: [26, 72, 118, 164, 210, 390, 436, 482, 528, 574].map((x) => ({
    x,
    y: RAIL_Y - SLOT_MACHINE.h,
  })),
  // Todo el fieltro, desde la baranda hasta casi el borde de abajo, menos la zona de Mamá.
  eggFloor: {
    x: [20, SCREEN.width - 20],
    y: [RAIL_Y + 22, SCREEN.height - 8],
    blocked: [FRONT_MOM_ZONE],
  },
};

// ---- Vista cenital (desde arriba, inclinada) ---------------------------------------------------

/** Mesa ovalada vista desde arriba: elipse exterior (con la baranda) e interior (el fieltro). */
export const TOP_TABLE = {
  outer: { cx: STAGE_X, cy: 214, rx: 314, ry: 140 },
  // Centro un poco más arriba: la baranda lejana se ve más delgada que la cercana (perspectiva).
  inner: { cx: STAGE_X, cy: 211, rx: 298, ry: 128 },
  /** Alto del costado de la mesa que se ve abajo. */
  side: 6,
} as const;

/** Anillo alrededor de Mamá donde aparecen los huevos. */
export const TOP_EGG_RING = { cx: STAGE_X, cy: 236, rx: 168, ry: 70 } as const;

const TOP_CUSHION_Y = 214;

export const TOP: StageLayout = {
  cushion: { x: STAGE_X, y: TOP_CUSHION_Y },
  mom: { x: STAGE_X, y: TOP_CUSHION_Y + CUSHION_SEAT },
  slotMachines: Array.from({ length: 14 }, (_, i) => ({ x: 4 + i * 46, y: 26 })),
  // El fieltro de la mesa ovalada (un poco hacia adentro de la baranda), menos Mamá y su cojín.
  eggFloor: {
    x: [40, SCREEN.width - 40],
    y: [110, 330],
    ellipse: { ...TOP_TABLE.inner, rx: TOP_TABLE.inner.rx - 18, ry: TOP_TABLE.inner.ry - 6 },
    blocked: [{ x: STAGE_X - 60, y: 110, w: 120, h: 140 }],
  },
};
