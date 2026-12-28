import type { StoryPageDef } from '../intro/page';

export const silence: StoryPageDef<'silence'> = {
  settle: [0, 0, 0],
  build: () => ({ update: () => undefined, leave: () => 0 }),
};
