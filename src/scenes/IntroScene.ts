/** La intro (docs/GDD.md §12b): en una partida nueva sale sola, antes del casino; desde Ajustes se vuelve a ver. */
import { INTRO_PAGES } from '../data/story';
import { getSession } from '../session';
import { blackjack } from './intro/blackjack';
import { chips } from './intro/chips';
import { contract } from './intro/contract';
import { hall } from './intro/hall';
import { lever } from './intro/lever';
import { locked } from './intro/locked';
import { shadow } from './intro/shadow';
import { street } from './intro/street';
import { StoryScene } from './StoryScene';

export class IntroScene extends StoryScene<typeof INTRO_PAGES> {
  constructor() {
    super('Intro', 'intro', INTRO_PAGES, {
      street,
      hall,
      lever,
      chips,
      shadow,
      blackjack,
      contract,
      locked,
    });
  }

  protected onWatched(): void {
    getSession().core.finishIntro();
  }
}
