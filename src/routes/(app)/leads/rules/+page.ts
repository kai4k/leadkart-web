import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { distributionFirstScreen } from '#lib/features/leads/first-screen.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => loadFirstScreen(event, distributionFirstScreen);
