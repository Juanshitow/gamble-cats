import type { StoryPageDef } from '../intro/page';

export const trick: StoryPageDef<'trick'> = {
  settle: [0, 0, 0],
  build: () => ({ update: () => undefined, leave: () => 0 }),
};
