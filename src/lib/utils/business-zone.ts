/**
 * The business zone: LeadKart's companies trade in India, so a day and a wall time are India's (`business-time.ts`
 * has the zone maths). Its own leaf, so a formatter that only names the zone does not load the date library.
 */
export const BUSINESS_ZONE = 'Asia/Kolkata';

const hourFmt = new Intl.DateTimeFormat('en-IN', {
	hour: 'numeric',
	hourCycle: 'h23',
	timeZone: BUSINESS_ZONE
});

/** The hour (0-23) in India at an instant: what the server, which knows no viewer's zone, greets by. */
export const businessHour = (at: Date): number => Number(hourFmt.format(at));
