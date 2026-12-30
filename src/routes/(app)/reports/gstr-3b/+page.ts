import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { REPORTS } from '#lib/features/reports/report-catalogue.ts';
import { reportPlan } from '#lib/features/reports/first-screen.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) =>
	loadFirstScreen(event, (ctx) => [
		...reportPlan(REPORTS['gstr-3b'], ctx, { section: '3.1' }),
		...reportPlan(REPORTS['gstr-3b'], ctx, { section: '3.2' })
	]);
