import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { REPORTS } from '#lib/features/reports/report-catalogue.ts';
import { reportPlan } from '#lib/features/reports/first-screen.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) =>
	loadFirstScreen(event, (ctx) => reportPlan(REPORTS[ctx.params.report], ctx));
