/**
 * Nombres y rutas de los archivos que genera `npm run art`. Los comparten el generador
 * (tools/build-sprites.ts), el juego (PreloadScene) y la galería, para que nunca se desincronicen.
 * Rutas relativas a `public/assets/generated/` (en el juego: `assets/generated/`).
 */
export const GENERATED_DIR = 'assets/generated/';

/** Atlas: todos los sprites en una sola textura. */
export const ATLAS = { key: 'sprites', image: 'atlas.png', data: 'atlas.json' } as const;

/** Animaciones en el formato de Phaser (`this.load.animation`). */
export const ANIMS = { key: 'anims', data: 'anims.json' } as const;

/** Índice para la galería: qué sprites hay, sus animaciones, fps y duración de cada frame. */
export const MANIFEST = 'manifest.json';

/** Fuente bitmap principal. `size` = alto de su celda; pasarlo tal cual a bitmapText dibuja a 1×. */
export const FONT_SMALL = {
  key: 'gc_small',
  image: 'fonts/gc_small.png',
  data: 'fonts/gc_small.xml',
  size: 12,
} as const;

export const BACKGROUNDS = {
  casino: { key: 'bg_casino', image: 'bg_casino.png' },
  casinoTop: { key: 'bg_casino_top', image: 'bg_casino_top.png' },
  /** La galaxia de la revelación Cósmica (el juego le hace versiones tramadas al cargar). */
  galaxy: { key: 'bg_galaxy', image: 'bg_galaxy.png' },
  /** La Rueda de la Fortuna sobre su pedestal (240×280, art/backgrounds/wheel.ts). */
  wheel: { key: 'bg_wheel', image: 'bg_wheel.png' },
  /** Rayos de luz detrás de la Rueda (360×360). */
  wheelBurst: { key: 'bg_wheel_burst', image: 'bg_wheel_burst.png' },
  /** Cinta del título de la Rueda (300×36). */
  wheelRibbon: { key: 'bg_wheel_ribbon', image: 'bg_wheel_ribbon.png' },
  /** El Árbol Cósmico (art/backgrounds/vipSalon.ts): el tapete, el aro fijo y la tira de la ruleta. */
  vip: { key: 'bg_vip', image: 'bg_vip.png' },
  vipRim: { key: 'bg_vip_rim', image: 'bg_vip_rim.png' },
  vipSpin: { key: 'bg_vip_spin', image: 'bg_vip_spin.png' },
  /** La tarjeta de Rasca y Gana (160×196, art/backgrounds/scratchCard.ts). */
  scratchCard: { key: 'bg_scratch_card', image: 'bg_scratch_card.png' },
  /** La Tragamonedas grande, con los huecos de los rodillos (176×202, art/backgrounds/slotsMachine.ts). */
  slotsMachine: { key: 'bg_slots_machine', image: 'bg_slots_machine.png' },
  /** La mesa de Dados grande (244×178, art/backgrounds/diceTable.ts). */
  diceTable: { key: 'bg_dice_table', image: 'bg_dice_table.png' },
  /** La mesa de Ruleta grande (244×200) y la hoja con la rueda girada (art/backgrounds/rouletteTable.ts). */
  rouletteTable: { key: 'bg_roulette_table', image: 'bg_roulette_table.png' },
  rouletteWheel: { key: 'bg_roulette_wheel', image: 'bg_roulette_wheel.png' },
  /** La mesa de Blackjack grande, en media luna (516×284, art/backgrounds/blackjackTable.ts). */
  blackjackTable: { key: 'bg_blackjack_table', image: 'bg_blackjack_table.png' },
  /** La Sala VIP y media cortina del cambio de pantalla (art/backgrounds/lounge.ts). */
  lounge: { key: 'bg_lounge', image: 'bg_lounge.png' },
  loungeCurtain: { key: 'bg_lounge_curtain', image: 'bg_lounge_curtain.png' },
  /** El Crupier que da el tutorial: una hoja con sus poses y sus caras (art/backgrounds/guideLayout.ts). */
  crupierGuide: { key: 'bg_crupier_guide', image: 'bg_crupier_guide.png' },
  /** El Barón Zarpas, igual (art/backgrounds/baronLayout.ts). */
  baron: { key: 'bg_baron', image: 'bg_baron.png' },
} as const;

/**
 * Las páginas de la intro (art/backgrounds/intro*.ts) y su marco. Van aparte de `BACKGROUNDS` porque se cargan recién
 * al abrirla: solo hacen falta la primera vez que se juega.
 */
export const INTRO_FRAME_SHEET = { key: 'bg_intro_frame', image: 'bg_intro_frame.png' } as const;

/**
 * Efectos de sonido que genera `npm run sfx` (tools/sfx-presets.ts). El juego los baja todos juntos y comprimidos
 * (`SFX_PACK`); los `sfx/<id>.wav` son el respaldo. Cada uno queda cargado con su id como clave. Añadir uno = añadirlo aquí y su preset.
 */
export const SFX_IDS = [
  'click_pop',
  'bar_full',
  'egg_drop',
  'egg_bounce',
  'egg_crack_1',
  'egg_crack_2',
  'egg_crack_3',
  'reveal_common',
  'reveal_uncommon',
  'reveal_special',
  'reveal_epic',
  'reveal_legendary',
  'reveal_mythic',
  'reveal_cosmic',
  'reveal_new',
  'heartbeat',
  'variant_shine',
  'coin',
  'coins_many',
  'level_up',
  'crit',
  'combo_up',
  'buy',
  'cant_afford',
  'ability_use',
  'ability_ready',
  'chip_appear',
  'chip_collect',
  'wheel_tick',
  'wheel_win',
  'achievement',
  'purr',
  'applause',
  'baron_chuckle',
  'quill',
  'candle_out',
  'lock_close',
  'light_on',
  'dealer_arrive',
  'rebirth',
  'chip_drop',
  'scratch',
  'symbol_pop',
  'table_lose',
  'curtain',
  'slots_lever',
  'slots_spin',
  'reel_stop',
  'slots_jackpot',
  'dice_roll',
  'dice_land',
  'dice_step',
  'dice_risk',
  'roulette_throw',
  'roulette_roll',
  'roulette_bounce',
  'roulette_land',
  'card_deal',
  'card_flip',
  'card_shuffle',
  'dealer_party',
  'dealer_angry',
  'table_thump',
  'guide_talk',
  'lock_break',
  'baron_enter',
  'rain',
  'neon_buzz',
  'birds',
] as const;
export type SfxId = (typeof SFX_IDS)[number];

/** Índice de los sonidos para la galería (id, descripción, duración). */
export const SFX_MANIFEST = 'sfx/manifest.json';

/** Todos los sonidos comprimidos en un solo archivo (src/audio/sfxPack.ts). */
export const SFX_PACK = 'sfx/pack.bin';

export function sfxFile(id: SfxId): string {
  return `sfx/${id}.wav`;
}

/** Nombre del archivo de una canción (sale de `npm run music`). */
export const musicFile = (id: string): string => `music/${id}.ogg`;

/** Tamaño de las esquinas del panel 9-slice `ui_panel` (ARTE_Y_SONIDO.md §2). */
export const PANEL_CORNER = 6;

/** Margen del aura `egg_aura` alrededor del huevo: el aura mide (24 + 2m) × (30 + 2m). */
export const EGG_AURA_MARGIN = 6;

/** Nombre de un frame dentro del atlas. */
export function frameName(spriteId: string, anim: string, index: number): string {
  return `${spriteId}/${anim}/${index}`;
}

/** Clave de una animación en Phaser. */
export function animKey(spriteId: string, anim: string): string {
  return `${spriteId}/${anim}`;
}

export function silhouetteName(spriteId: string): string {
  return `${spriteId}/silhouette`;
}
