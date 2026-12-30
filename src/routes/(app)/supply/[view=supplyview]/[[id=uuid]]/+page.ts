import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { supplyFirstScreen } from '#lib/features/operator/supply/operator-supply-screens.ts';
import type { PageLoad } from './$types';

/** The open view's first page comes in the server's HTML (`first-screen.ts`). */
export const load: PageLoad = (event) => loadFirstScreen(event, supplyFirstScreen);
