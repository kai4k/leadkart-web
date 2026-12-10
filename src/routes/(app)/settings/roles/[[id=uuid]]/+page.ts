import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { rolesFirstScreen } from '#lib/features/roles/first-screen.ts';
import type { PageLoad } from './$types';

/** The roles list comes in the server's HTML (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, rolesFirstScreen);
