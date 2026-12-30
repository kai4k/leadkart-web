import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { loadFirstScreen } from '#lib/api/first-screen.ts';
import { REPORTS } from '#lib/features/reports/report-catalogue.ts';
import { reportPlan } from '#lib/features/reports/first-screen.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = (event) => {
	const { section } = event.params;
	// every section has its own path, the summary too: the section links tell them apart
	if (!section)
		redirect(
			307,
			resolve('/(app)/reports/gstr-1/[[section=gstr1section]]', { section: 'summary' }) +
				event.url.search
		);
	return loadFirstScreen(event, (ctx) => reportPlan(REPORTS['gstr-1'], ctx, { section }));
};
