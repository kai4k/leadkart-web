/** The date range Home's numbers are read for (`?period=`, the address; this month is the address without it). */
import { CalendarDate } from '@internationalized/date';
import { formatPeriodLong } from '#lib/utils/format.ts';
import { fyOf, quarterOf } from '#lib/utils/period-presets.ts';
import type { HomeSummary } from './schemas.ts';

export type HomePeriod = NonNullable<NonNullable<HomeSummary['period']>['key']>;

export const HOME_PERIODS = [
	'this_month',
	'last_month',
	'this_quarter',
	'this_fy'
] as const satisfies readonly HomePeriod[];

export function readHomePeriod(url: {
	searchParams: { get(name: string): string | null };
}): HomePeriod {
	const raw = url.searchParams.get('period');
	return HOME_PERIODS.find((p) => p === raw) ?? 'this_month';
}

export function periodHref(url: { href: string }, period: HomePeriod): string {
	const next = new URL(url.href);
	if (period === 'this_month') next.searchParams.delete('period');
	else next.searchParams.set('period', period);
	return `${next.pathname}${next.search}`;
}

/** What a card calls its period: Go names it by its first month (`YYYY-MM`). */
export function periodName(month: string, period: HomePeriod = 'this_month'): string {
	if (period !== 'this_quarter' && period !== 'this_fy') return formatPeriodLong(month);
	const [year = 0, m = 1] = month.split('-').map(Number);
	const day = new CalendarDate(year, m, 1);
	return (period === 'this_fy' ? fyOf(day) : quarterOf(day)).label;
}
