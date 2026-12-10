import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { mySessionsFirstScreen } from '#lib/features/auth/first-screen.ts';
import type { PageLoad } from './$types';

/** The caller's sessions, read on the server (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, mySessionsFirstScreen);
