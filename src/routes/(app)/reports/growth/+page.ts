import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { growthPlan } from '#lib/features/performance/first-screen.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) =>
	loadFirstScreen(event, (ctx) => growthPlan(event.url, ctx));
