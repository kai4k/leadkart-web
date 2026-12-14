import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { teamFirstScreen } from '#lib/features/users/first-screen.ts';
import type { PageLoad } from './$types';

/** The company's members list comes in the server's HTML (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, teamFirstScreen);
