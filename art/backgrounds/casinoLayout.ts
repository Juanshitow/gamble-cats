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

/** Todo lo que una vista del escenario necesita para colocar las cosas. */
export interface StageLayout {
  /** Mamá: centro x y la línea donde se apoya (su borde inferior). */
  mom: Point;
  /** Cojín: centro x y borde superior. */
  cushion: Point;
  slotMachines: readonly Point[];
  /** Dónde se ven los huevos en la vitrina (borde inferior al centro de cada huevo). */
  eggSpots: readonly Point[];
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

export const FRONT: StageLayout = {
  cushion: { x: STAGE_X, y: FRONT_CUSHION_Y },
  mom: { x: STAGE_X, y: FRONT_CUSHION_Y + CUSHION_SEAT },
  // Simétricas alrededor de Mamá, con un hueco para ella y su cojín.
  slotMachines: [26, 72, 118, 164, 210, 390, 436, 482, 528, 574].map((x) => ({
    x,
    y: RAIL_Y - SLOT_MACHINE.h,
  })),
  // Dos filas en el fieltro, delante del cojín.
  eggSpots: [
    { x: 236, y: 304 },
    { x: 404, y: 304 },
    { x: 268, y: 336 },
    { x: 300, y: 336 },
    { x: 340, y: 336 },
    { x: 372, y: 336 },
  ],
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

/** Ángulos (grados; 0 = derecha, 90 = abajo) de los huevos de muestra; arriba los tapa Mamá. */
const TOP_EGG_ANGLES = [324, 0, 36, 72, 108, 144, 180, 216];

export const TOP: StageLayout = {
  cushion: { x: STAGE_X, y: TOP_CUSHION_Y },
  mom: { x: STAGE_X, y: TOP_CUSHION_Y + CUSHION_SEAT },
  slotMachines: Array.from({ length: 14 }, (_, i) => ({ x: 4 + i * 46, y: 26 })),
  eggSpots: TOP_EGG_ANGLES.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: Math.round(TOP_EGG_RING.cx + Math.cos(rad) * TOP_EGG_RING.rx),
      y: Math.round(TOP_EGG_RING.cy + Math.sin(rad) * TOP_EGG_RING.ry),
    };
  }),
};
