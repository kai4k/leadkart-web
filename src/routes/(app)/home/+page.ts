import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { homeFirstScreen } from '#lib/features/home/first-screen.ts';
import type { PageLoad } from './$types';

/** Home's first screen comes in the server's HTML: the summary and the cards the web reads (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, homeFirstScreen);
