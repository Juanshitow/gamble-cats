/**
 * El final (docs/GDD.md §12b): llega con toda la deuda pagada, cuando el jugador toca la salida. Se vuelve a ver desde ahí o
 * desde Ajustes. Al terminar, la partida sigue donde estaba.
 */
import { ENDING_PAGES } from '../data/story';
import { getSession } from '../session';
import { playedText } from '../ui/catdexStats';
import { dawn } from './ending/dawn';
import { door } from './ending/door';
import { lastHand } from './ending/lastHand';
import { silence } from './ending/silence';
import { together } from './ending/together';
import { trick } from './ending/trick';
import { StoryScene } from './StoryScene';

export class EndingScene extends StoryScene<typeof ENDING_PAGES> {
  constructor() {
    super('Ending', 'ending', ENDING_PAGES, {
      last_hand: lastHand,
      trick,
      silence,
      door,
      dawn,
      together,
    });
  }

  /** Los números de tu partida, para la última página. */
  protected override vars(): Record<string, string> {
    const session = getSession();
    const { stats } = session.core.state;
    return {
      time: playedText(stats.playedMs),
      eggs: session.number(stats.eggsOpened),
      clicks: session.number(stats.momClicks),
    };
  }

  protected onWatched(): void {
    getSession().core.finishEnding();
  }
}
