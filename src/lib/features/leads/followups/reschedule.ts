/**
 * The reschedule dialog's quick picks (W3 lists 4, Task 4): a time as a day and a wall time on the business clock
 * (India, `business-time.ts`), so a laptop set to another zone still lands "Tomorrow 10:00" at ten in India.
 */
import { fromDate, toCalendarDate } from '@internationalized/date';
import { BUSINESS_ZONE } from '#lib/utils/business-time.ts';

export interface QuickPick {
	id: 'hour' | 'tomorrow' | 'monday';
	label: string;
	/** `YYYY-MM-DD` */
	date: string;
	/** `HH:MM` */
	time: string;
}

const HOUR_MS = 3_600_000;
const TEN = '10:00';

export function quickPicks(now: Date): QuickPick[] {
	const later = fromDate(new Date(now.getTime() + HOUR_MS), BUSINESS_ZONE);
	const today = toCalendarDate(fromDate(now, BUSINESS_ZONE));
	// the weekday of a calendar date, read off its own fields (0 = Sunday), not off an instant in some zone
	const weekday = new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay();
	const toMonday = (1 - weekday + 7) % 7 || 7;
	const pad = (n: number) => String(n).padStart(2, '0');
	return [
		{
			id: 'hour',
			label: 'In 1 hour',
			date: toCalendarDate(later).toString(),
			time: `${pad(later.hour)}:${pad(later.minute)}`
		},
		{
			id: 'tomorrow',
			label: `Tomorrow ${TEN}`,
			date: today.add({ days: 1 }).toString(),
			time: TEN
		},
		{
			id: 'monday',
			label: `Next Monday ${TEN}`,
			date: today.add({ days: toMonday }).toString(),
			time: TEN
		}
	];
}
