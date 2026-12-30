import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { pilotsFirstScreen } from '#lib/features/operator/supply/operator-supply-screens.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => loadFirstScreen(event, pilotsFirstScreen);
