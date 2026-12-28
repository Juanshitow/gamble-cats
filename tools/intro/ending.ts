/** Las seis páginas del final. Casi todas parten de una de la intro: lo que no cambió no se guarda otra vez. */
import type { Page } from 'playwright';
import type { Borrowed, Scene } from './kit.ts';

type EndingPage = 'last_hand' | 'trick' | 'silence' | 'door' | 'dawn' | 'together';

/** Lo que cada página toma de la intro. */
export const ENDING_BORROWS: Readonly<Partial<Record<EndingPage, Borrowed>>> = {
  last_hand: {
    table: 'blackjack-table',
    back1: 'blackjack-back1',
    back2: 'blackjack-back2',
    dealer_blink: 'blackjack-dealer_blink',
    dealer_down: 'blackjack-dealer_down',
    baron_blink: 'blackjack-baron_blink',
    baron_grin: 'blackjack-baron_grin',
    paw_left: 'street-paw_left',
    paw_right: 'street-paw_right',
  },
};

const nothing = (): Promise<Scene> => Promise.resolve({});

export const ENDING_SCENES: Readonly<Record<EndingPage, (page: Page) => Promise<Scene>>> = {
  last_hand: nothing,
  trick: nothing,
  silence: nothing,
  door: nothing,
  dawn: nothing,
  together: nothing,
};
