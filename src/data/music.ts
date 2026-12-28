/**
 * La música (docs/ARTE_Y_SONIDO.md §7.2): qué canciones hay, a qué velocidad van y cuándo suena cada una. Las notas están en
 * tools/music/ y los archivos salen de `npm run music`; los dos lados usan estas medidas, así los empalmes caen justo.
 */
import type { StoryPageId } from './story.ts';

export interface MusicTrack {
  bpm: number;
  /** Compases de cuatro pulsos que dura una vuelta. Lo que el archivo trae de más es la cola del último acorde. */
  bars: number;
  /** Segundos de entrada, antes del primer compás. */
  leadIn: number;
}

const BEATS = 4;
const LOUNGE_BPM = 116;

export const MUSIC = {
  /** El salón: la de siempre. */
  lounge: { bpm: LOUNGE_BPM, bars: 32, leadIn: 0 },
  /** El Frenesí: una persecución justo al doble de velocidad. Entra con un redoble de un compás del salón. */
  chase: { bpm: LOUNGE_BPM * 2, bars: 32, leadIn: (BEATS * 60) / LOUNGE_BPM },
  /** El Barón: despacio y en puntas de pie. */
  baron: { bpm: 84, bars: 16, leadIn: 0 },
  /** La mañana del final: el tema del salón, en tono mayor. */
  dawn: { bpm: 92, bars: 16, leadIn: 0 },
} as const satisfies Record<string, MusicTrack>;
export type MusicId = keyof typeof MUSIC;
export const MUSIC_IDS = Object.keys(MUSIC) as MusicId[];

export const barSeconds = (id: MusicId): number => (BEATS * 60) / MUSIC[id].bpm;
/** Lo que dura una vuelta: a los tantos segundos empieza la siguiente. */
export const loopSeconds = (id: MusicId): number => barSeconds(id) * MUSIC[id].bars;

/** Los buffs que cambian la música: mientras quede uno, suena la persecución. */
export const FRENZY_SOURCES: readonly string[] = ['frenzy', 'click_frenzy', 'happy_hour'];

/** Qué suena en la historia. `muffled`: se oye desde afuera, con la puerta cerrada. `null`: silencio. */
export type MusicCue = { track: MusicId; muffled?: boolean } | null;

/** Desde qué página y paso cambia la música. Lo que no está sigue con lo que venía sonando. */
export const STORY_MUSIC: Partial<Record<StoryPageId, Partial<Record<number, MusicCue>>>> = {
  street: { 0: { track: 'lounge', muffled: true } },
  hall: { 0: { track: 'lounge' } },
  // Una sombra cubre la mesa.
  shadow: { 0: { track: 'baron' } },
  last_hand: { 0: { track: 'baron' } },
  // «¡BASTA!»: la música se corta en seco, y nadie dice nada hasta que se abre la puerta.
  trick: { 1: null },
  door: { 1: { track: 'dawn' } },
};
