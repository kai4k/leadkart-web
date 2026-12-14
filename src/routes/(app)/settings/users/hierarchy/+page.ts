import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { hierarchyFirstScreen } from '#lib/features/users/first-screen.ts';
import type { PageLoad } from './$types';

/** The hierarchy's top levels come in the server's HTML (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, hierarchyFirstScreen);
