import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { stockCountsFirstScreen } from '#lib/features/stock-counts/first-screen.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => loadFirstScreen(event, stockCountsFirstScreen);
