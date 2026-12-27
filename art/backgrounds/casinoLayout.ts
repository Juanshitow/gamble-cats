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
/** El huevo gordo (sprites `egg_fat_*`). */
export const FAT_EGG_SIZE = { w: 38, h: 40 } as const;

/** Tragamonedas del fondo (gabinete sin la palanca) y su tira de luces animada. */
export const SLOT_MACHINE = { w: 44, h: 104 } as const;
export const SLOT_LIGHTS_OFFSET = { x: 0, y: 9 } as const;
/** Las máquinas de la vista cenital (guardada): el diseño de antes, más chico. */
export const TOP_SLOT_MACHINE = { w: 36, h: 82 } as const;

/** El nicho con forma de cabeza de gato detrás de Mamá: media anchura y borde superior. */
export const NICHE = { half: 84, top: 58 } as const;
/** Columnas a los lados del nicho (borde izquierdo de cada una). */
export const COLUMNS = { xs: [210, 414], w: 16 } as const;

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

/** Contador del huevo gordo ("7/10"), a la izquierda de la barra: centro del ícono y del texto. */
export const FAT_COUNTER = {
  x: PROGRESS_BAR.x - 13,
  iconY: PROGRESS_BAR.y + 5,
  textY: 279,
} as const;

const FRONT_CUSHION_Y = 232;

/**
 * Medidor de combo (Hito 5): debajo del texto "n/N" de la barra. Barrita de w×h con la llamita
 * en la punta del relleno y el multiplicador a la derecha.
 */
export const COMBO_METER = { x: STAGE_X - 40, y: 294, w: 80, h: 4 } as const;

/** Patita Mecánica (sprite `robo_paw`, 40×40): esquina superior izquierda, junto al cojín. */
export const ROBO_PAW = { x: 248, y: 218, w: 40, h: 40 } as const;

/**
 * Botones de las habilidades (Hito 5), abajo a la izquierda: hasta 3 botones de size×size
 * separados por gap, desde (x, y).
 */
export const ABILITY_BAR = { x: 4, y: SCREEN.height - 28, size: 24, gap: 4, max: 3 } as const;

/**
 * Columna de "últimos gatos" (revelación rápida, 2026-12-15): debajo del botón del Catdex, sobre la
 * pared, hasta `max` entradas de w×h separadas por gap. Termina antes de la baranda (no tapa huevos).
 */
export const CAT_FEED = { x: 4, y: 72, w: 104, h: 26, gap: 2, max: 5 } as const;

/** Mamá, su cojín, la barra, el texto "n/N" y el combo: ningún huevo puede taparlos. */
const FRONT_MOM_ZONE: Rect = { x: STAGE_X - 68, y: 140, w: 136, h: 166 };
/**
 * Abajo de Mamá, un poco más ancho: la palabra "COMBO", el multiplicador, la ficha de "Todo al
 * Rojo" a la derecha de la barra y el contador del huevo gordo a la izquierda.
 */
const FRONT_BAR_ZONE: Rect = { x: STAGE_X - 90, y: 262, w: 180, h: 44 };
/** Los botones de las habilidades (el HUD los taparía y no se podría clickear el huevo). */
const FRONT_ABILITY_ZONE: Rect = {
  x: 0,
  y: ABILITY_BAR.y - 4,
  w: ABILITY_BAR.x + ABILITY_BAR.max * (ABILITY_BAR.size + ABILITY_BAR.gap),
  h: SCREEN.height - ABILITY_BAR.y + 4,
};
/** La Patita Mecánica, a la izquierda del cojín. */
const FRONT_ROBO_ZONE: Rect = {
  x: ROBO_PAW.x - 4,
  y: ROBO_PAW.y,
  w: ROBO_PAW.w + 4,
  h: ROBO_PAW.h + 4,
};

export const FRONT: StageLayout = {
  cushion: { x: STAGE_X, y: FRONT_CUSHION_Y },
  mom: { x: STAGE_X, y: FRONT_CUSHION_Y + CUSHION_SEAT },
  // Una en cada punta: entre ellas y el nicho de Mamá van la salida (`EXIT_DOOR`, a la izquierda) y la
  // puerta de la Sala VIP (`DOOR`, a la derecha).
  slotMachines: [56, 540].map((x) => ({
    x,
    y: RAIL_Y - SLOT_MACHINE.h,
  })),
  // Todo el fieltro, desde la baranda hasta casi el borde de abajo, menos la zona de Mamá.
  eggFloor: {
    x: [20, SCREEN.width - 20],
    y: [RAIL_Y + 22, SCREEN.height - 8],
    blocked: [FRONT_MOM_ZONE, FRONT_BAR_ZONE, FRONT_ROBO_ZONE, FRONT_ABILITY_ZONE],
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

// ---- Mamá: cabeza y accesorios -----------------------------------------------------------------

/**
 * Cuánto baja la cabeza de Mamá en cada frame de sus animaciones (art/sprites/mom.ts). Los
 * accesorios la siguen.
 */
export const MOM_HEAD_DY = {
  idle: [0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
  click: [4, -1, 0],
} as const;

export type MomAccessoryId = 'clover_pin' | 'party_hat' | 'fedora' | 'top_hat' | 'tiara' | 'crown';

/**
 * Accesorios de Mamá (sprite `mom_acc_<id>`, de w×h): su esquina superior izquierda va en (x, y)
 * dentro del cuadro de Mamá (96×96; una y negativa asoma por arriba). La coronilla de Mamá es la
 * fila 12, de x = 38 a 58, y a esa altura sus orejas llegan por dentro a x = 36 y 60.
 */
export const MOM_ACCESSORY_LAYOUT: Readonly<Record<MomAccessoryId, Rect>> = {
  clover_pin: { x: 55, y: 9, w: 13, h: 13 },
  party_hat: { x: 41, y: -5, w: 15, h: 20 },
  fedora: { x: 34, y: 3, w: 28, h: 13 },
  top_hat: { x: 36, y: -5, w: 24, h: 21 },
  tiara: { x: 38, y: 7, w: 20, h: 9 },
  crown: { x: 35, y: -1, w: 26, h: 17 },
};
