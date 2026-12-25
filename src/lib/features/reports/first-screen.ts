import { seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { businessDay } from '#lib/utils/business-time.ts';
import { reportRead } from './queries';
import { reportParams, type ReportEntry } from './view-models';

/** The report as the URL asks it (picked people are page state: a server render never has them). */
export const reportPlan = <D>(
	entry: ReportEntry,
	ctx: FirstScreenContext<D>,
	picked: Record<string, string | undefined> = {}
): Seed[] => [
	seedQuery(
		reportRead(
			entry.path,
			reportParams(entry, ctx.url.searchParams, picked, businessDay(new Date())),
			ctx.via
		)
	)
];
