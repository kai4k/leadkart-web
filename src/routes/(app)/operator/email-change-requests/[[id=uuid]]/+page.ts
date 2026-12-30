import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { staffEmailChangesFirstScreen } from '#lib/features/operator/people/operator-people-screens.ts';
import type { PageLoad } from './$types';

/** The staff email-change queue's first screen, read on the server (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, staffEmailChangesFirstScreen);
