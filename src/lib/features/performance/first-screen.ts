import { seedList, seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { addMonths, calendarAt } from '#lib/utils/business-calendar.ts';
import { activityGridRead, growthRead, leaderboardRead, scorecardsRead } from './queries';
import { growthParams, leaderboardParams, periodParams, today } from './analytics-views';
import { quarterPeriod } from './view-models';

export const performancePlan = <D>(url: URL, ctx: FirstScreenContext<D>): Seed[] => [
	seedQuery(scorecardsRead(periodParams(url.searchParams, today()), ctx.via))
];
export const leaderboardPlan = <D>(url: URL, ctx: FirstScreenContext<D>): Seed[] => [
	seedList(leaderboardRead(leaderboardParams(url.searchParams, today()), ctx.via))
];
export const growthPlan = <D>(url: URL, ctx: FirstScreenContext<D>): Seed[] => [
	seedQuery(growthRead(growthParams(url.searchParams, today()), ctx.via))
];

/** A view's grid; "Set targets" also reads the month before, which "Copy last month" takes from. */
export const activityPlan = <D>(
	view: 'month' | 'quarter' | 'set',
	ctx: FirstScreenContext<D>
): Seed[] => {
	const month = calendarAt(new Date()).thisMonth;
	const periods =
		view === 'set'
			? [month, addMonths(month, -1)]
			: [view === 'quarter' ? quarterPeriod(month) : month];
	return periods.map((period) => seedQuery(activityGridRead(period, ctx.via)));
};
