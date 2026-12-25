import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { activityPlan } from '#lib/features/performance/first-screen.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) =>
	loadFirstScreen(event, (ctx) =>
		activityPlan(event.params.view === 'quarter' ? 'quarter' : 'month', ctx)
	);
