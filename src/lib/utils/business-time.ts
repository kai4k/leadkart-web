/**
 * The business clock: LeadKart's companies trade in India, so a day ("today", "expires in 30 days") and a wall time
 * ("remind me at 10:00", "delivered by 6 pm") are India's (`Asia/Kolkata`), whatever zone the browser is in. A laptop
 * set to another zone still picks 10:00 in India. The zone maths is `@internationalized/date`'s (already the date
 * fields' library), never `new Date('YYYY-MM-DDTHH:MM')`, which reads the browser's zone.
 */
import { fromDate, parseDateTime, toCalendarDate, toZoned } from '@internationalized/date';
import { BUSINESS_ZONE } from './business-zone.ts';

export { BUSINESS_ZONE };

/** The calendar day (`YYYY-MM-DD`) in India at `now`. */
export const businessDay = (now: Date): string =>
	toCalendarDate(fromDate(now, BUSINESS_ZONE)).toString();

/** A business day (`YYYY-MM-DD`) at a wall time (`HH:MM`) in India, as the RFC 3339 instant Go stores (UTC). */
export const businessInstant = (day: string, time: string): string =>
	toZoned(parseDateTime(`${day}T${time}`), BUSINESS_ZONE).toAbsoluteString();
