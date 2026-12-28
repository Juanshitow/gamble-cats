import type { StoryPageDef } from '../intro/page';

export const door: StoryPageDef<'door'> = {
  settle: [0, 0, 0],
  build: () => ({ update: () => undefined, leave: () => 0 }),
};
