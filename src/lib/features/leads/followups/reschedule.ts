/**
 * The reschedule dialog's quick picks (W3 lists 4, Task 4): a time as a day and a wall time on the business clock
 * (India, `business-time.ts`), so a laptop set to another zone still lands "Tomorrow 10:00" at ten in India.
 */
import { fromDate, toCalendarDate, type CalendarDate } from '@internationalized/date';
import { BUSINESS_ZONE } from '#lib/utils/business-time.ts';
import { REMINDER_TIMES } from '../view-models';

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
const HALF_HOUR_MIN = 30;

const tomorrowPick = (today: CalendarDate): QuickPick => ({
	id: 'tomorrow',
	label: `Tomorrow ${TEN}`,
	date: today.add({ days: 1 }).toString(),
	time: TEN
});

/** The form's opening pick: tomorrow at ten on the business clock. */
export const tomorrowOf = (now: Date): QuickPick =>
	tomorrowPick(toCalendarDate(fromDate(now, BUSINESS_ZONE)));

/**
 * The picks. The time field offers the half hours of a working day (`REMINDER_TIMES`), so "In 1 hour" is rounded up to
 * the next half hour and is left out where that is no slot (the evening, the night).
 */
export function quickPicks(now: Date): QuickPick[] {
	const later = fromDate(new Date(now.getTime() + HOUR_MS), BUSINESS_ZONE);
	const today = toCalendarDate(fromDate(now, BUSINESS_ZONE));
	// the weekday of a calendar date, read off its own fields (0 = Sunday), not off an instant in some zone
	const weekday = new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay();
	const toMonday = (1 - weekday + 7) % 7 || 7;
	const pad = (n: number) => String(n).padStart(2, '0');
	const roundedUp = Math.ceil((later.hour * 60 + later.minute) / HALF_HOUR_MIN) * HALF_HOUR_MIN;
	const hourTime = `${pad(Math.floor(roundedUp / 60))}:${pad(roundedUp % 60)}`;
	const hour: QuickPick[] =
		roundedUp < 24 * 60 && REMINDER_TIMES.some((t) => t.value === hourTime)
			? [{ id: 'hour', label: 'In 1 hour', date: toCalendarDate(later).toString(), time: hourTime }]
			: [];
	return [
		...hour,
		tomorrowPick(today),
		{
			id: 'monday',
			label: `Next Monday ${TEN}`,
			date: today.add({ days: toMonday }).toString(),
			time: TEN
		}
	];
}
