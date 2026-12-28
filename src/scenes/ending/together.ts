import type { StoryPageDef } from '../intro/page';

export const together: StoryPageDef<'together'> = {
  settle: [0, 0, 0],
  build: () => ({ update: () => undefined, leave: () => 0 }),
};
