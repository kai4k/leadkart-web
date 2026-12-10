import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { myActivityFirstScreen } from '#lib/features/audit/first-screen.ts';
import type { PageLoad } from './$types';

/** The caller's own activity, its first page read on the server (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, myActivityFirstScreen);
