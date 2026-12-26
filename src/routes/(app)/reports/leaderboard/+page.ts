import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { leaderboardPlan } from '#lib/features/performance/first-screen.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) =>
	loadFirstScreen(event, (ctx) => leaderboardPlan(event.url, ctx));
