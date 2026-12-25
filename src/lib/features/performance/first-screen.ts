import { seedQuery, type FirstScreenContext, type Seed } from '#lib/api/first-screen.ts';
import { addMonths, calendarAt } from '#lib/utils/business-calendar.ts';
import { activityGridRead } from './queries';
import { quarterPeriod } from './view-models';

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
