/**
 * The one place values are turned into display text: money, GST rates, dates, relative times.
 * Pure leaf: no feature imports, safe from components, view-models and services alike.
 *
 * Money and rates come from Go as integers (`*_paise`, GST basis points) and are formatted from the
 * integer, never through a float. Date-only values (`YYYY-MM-DD`) are calendar dates and are read as
 * LOCAL dates so they never shift a day; timestamps are RFC 3339 instants shown in local time.
 * A missing or invalid value is an em dash, never "undefined", "NaN" or "Invalid Date".
 */
import { BUSINESS_ZONE } from './business-zone.ts';
import { paiseToRupees } from './money.ts';

/**
 * The business number and date locale: India-first (the tenant locale preference is stored but
 * not applied anywhere yet). Amounts are shown AND read in it, whatever the interface language is.
 */
export const BUSINESS_LOCALE = 'en-IN';
const LOCALE = BUSINESS_LOCALE;
const EMPTY = '—';

const grouped = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const dateFmt = new Intl.DateTimeFormat(LOCALE, {
	day: 'numeric',
	month: 'short',
	year: 'numeric'
});
const dateTimeFmt = new Intl.DateTimeFormat(LOCALE, {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	hour: 'numeric',
	minute: '2-digit'
});
const relativeFmt = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });

/** Quotient and remainder of an integer, exact for any safe integer. */
function divmod(n: number, by: number): [number, number] {
	const rest = n % by;
	return [(n - rest) / by, rest];
}

/** Go's sum for an advance of any amount (`AdvanceRequiredPaise`, `any_amount`): one paisa, never a sum to print. */
export const ANY_ADVANCE_PAISE = 1;

/** Integer paise (Go `*_paise`) to "₹12,345.00"; lakh/crore grouping, always two decimals. */
export function formatMoney(paise: number | null | undefined): string {
	if (paise == null || !Number.isSafeInteger(paise)) return EMPTY;
	const [rupees, fraction] = divmod(Math.abs(paise), 100);
	const sign = paise < 0 ? '-' : '';
	return `${sign}₹${grouped.format(rupees)}.${String(fraction).padStart(2, '0')}`;
}

/**
 * Integer paise to whole rupees, "₹42,300", for a glance (a list on Home). The paise are rounded away, so a row
 * that is paid or invoiced from shows `formatMoney`, which never rounds.
 */
export function formatMoneyWhole(paise: number | null | undefined): string {
	if (paise == null || !Number.isSafeInteger(paise)) return EMPTY;
	const sign = paise < 0 ? '-' : '';
	return `${sign}₹${grouped.format(Math.round(paiseToRupees(Math.abs(paise))))}`;
}

/** Go GST basis points (1200) to "12%", "12.5%", "5.25%". */
export function formatBps(bps: number | null | undefined): string {
	if (bps == null || !Number.isSafeInteger(bps)) return EMPTY;
	const [whole, hundredths] = divmod(Math.abs(bps), 100);
	const digits =
		hundredths % 10 === 0 ? String(hundredths / 10) : String(hundredths).padStart(2, '0');
	const fraction = hundredths === 0 ? '' : `.${digits}`;
	return `${bps < 0 ? '-' : ''}${grouped.format(whole)}${fraction}%`;
}

/** `YYYY-MM-DD` as a local calendar date; null when the shape or the calendar day is wrong. */
function parseDateOnly(value: string): Date | null {
	if (value[4] !== '-' || value[7] !== '-') return null;
	const year = Number(value.slice(0, 4));
	const month = Number(value.slice(5, 7));
	const day = Number(value.slice(8, 10));
	const date = new Date(2000, 0, 1);
	date.setFullYear(year, month - 1, day);
	const real =
		date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
	return real ? date : null;
}

/** An API date-only value or RFC 3339 timestamp; null for empty or unparseable input. */
export function parseApiDate(value: string | null | undefined): Date | null {
	if (!value) return null;
	if (value.length === 10) return parseDateOnly(value);
	if (!value.includes('T')) return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

/** "18 Nov 2026". */
export function formatDate(value: string | null | undefined): string {
	const date = parseApiDate(value);
	return date ? dateFmt.format(date) : EMPTY;
}

/** "18 Nov 2026, 11:30 pm". */
export function formatDateTime(value: string | null | undefined): string {
	const date = parseApiDate(value);
	return date ? dateTimeFmt.format(date) : EMPTY;
}

/**
 * The calendar year of `now` in UTC, for text the SERVER renders (the footer's copyright year).
 * `getFullYear()` reads the machine's zone: a UTC server and an IST browser disagree for 5.5 hours
 * every 1 January, and hydration then keeps the server's wrong year. UTC reads the same on both.
 * Timestamps (`formatDate`, `formatDateTime`, `relativeTime`) use the viewer's zone and so belong
 * only in client-rendered output (query results, after hydration), never in a server render.
 */
export function currentYear(now: Date = new Date()): number {
	return now.getUTCFullYear();
}

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86_400;

/**
 * "just now" / "5 minutes ago" / "in 3 hours" / "yesterday"; the absolute date beyond 30 days.
 * `now` is a parameter so callers and tests control the clock.
 */
export function relativeTime(value: string | null | undefined, now: Date = new Date()): string {
	const date = parseApiDate(value);
	if (!date) return EMPTY;
	const diffMs = date.getTime() - now.getTime();
	const seconds = Math.abs(diffMs) / 1000;
	if (seconds < 45) return 'just now';
	const sign = diffMs >= 0 ? 1 : -1;
	if (seconds < HOUR) return relativeFmt.format(sign * Math.round(seconds / MINUTE), 'minute');
	if (seconds < DAY) return relativeFmt.format(sign * Math.round(seconds / HOUR), 'hour');
	if (seconds < 30 * DAY) return relativeFmt.format(sign * Math.round(seconds / DAY), 'day');
	return dateFmt.format(date);
}

const CRORE = 100_00_00_000; // paise in one crore (₹1,00,00,000)
const LAKH = 1_00_00_000; // paise in one lakh (₹1,00,000)
const THOUSAND = 100_000; // paise in one thousand rupees

/** One decimal, dropped when it is zero ("6.2", "24"); half rounds away from zero so 0.25 is "0.3". */
function trimmed(value: number): string {
	const tenths = Math.round(value * 10) / 10;
	return Number.isInteger(tenths) ? String(tenths) : tenths.toFixed(1);
}

/**
 * Integer paise as a short Indian amount for a tile or a bar: "₹18.4L", "₹6.2Cr", "₹93K", "₹950". Whole
 * rupees below a thousand; lakh and crore above, the way owners say them. Lossy by design (one decimal): the
 * exact amount stays `formatMoney`, and a row that is acted on shows that one. A value that rounds up to the next
 * unit is said in it: ₹99,950 is "₹1L", never "₹100K"; ₹999.60 is "₹1K", never "₹1,000".
 */
export function formatMoneyShort(paise: number | null | undefined): string {
	if (paise == null || !Number.isSafeInteger(paise)) return EMPTY;
	const sign = paise < 0 ? '-' : '';
	const abs = Math.abs(paise);
	if (abs >= CRORE) return `${sign}₹${trimmed(abs / CRORE)}Cr`;
	const lakhs = trimmed(abs / LAKH);
	if (abs >= LAKH) return Number(lakhs) >= 100 ? `${sign}₹1Cr` : `${sign}₹${lakhs}L`;
	const thousands = Math.round(abs / THOUSAND);
	if (abs >= THOUSAND) return thousands >= 100 ? `${sign}₹1L` : `${sign}₹${thousands}K`;
	const rupees = Math.round(paiseToRupees(abs));
	return rupees >= 1000 ? `${sign}₹1K` : `${sign}₹${grouped.format(rupees)}`;
}

/** One cached formatter per calendar shape, in the business locale (never built per row or per render). */
const longDateFmt = new Intl.DateTimeFormat(LOCALE, {
	weekday: 'long',
	day: 'numeric',
	month: 'long',
	year: 'numeric',
	timeZone: BUSINESS_ZONE
});
const monthShortFmt = new Intl.DateTimeFormat(LOCALE, { month: 'short' });
const monthLongFmt = new Intl.DateTimeFormat(LOCALE, { month: 'long' });
const dayMonthFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });
const weekdayShortFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' });

/** "Tuesday, 24 November 2026": the business day (India's, `business-time.ts`) of an instant, whatever this zone. */
export const formatLongDate = (date: Date): string => longDateFmt.format(date);
/** "Nov". */
export const formatMonthShort = (date: Date): string => monthShortFmt.format(date);
/** "November". */
export const formatMonthLong = (date: Date): string => monthLongFmt.format(date);
/**
 * A calendar month as the API speaks it (`2026-11`) to its long name, "November"; anything else is shown as given. The
 * month is a calendar month, never an instant, so no zone can move it.
 */
export function formatPeriodLong(period: string): string {
	const [year, month] = period.split('-').map(Number);
	if (!year || !month) return period;
	return formatMonthLong(new Date(year, month - 1, 1));
}

/**
 * How much of `whole` is `part`, in whole percent rounded down (99.6 % is not the target met; 112 reads 112, never
 * capped); `null` without a positive whole.
 */
export function percentOf(part: number, whole: number | null | undefined): number | null {
	return whole == null || whole <= 0 ? null : Math.floor((part * 100) / whole);
}
/** "24 Nov". */
export const formatDayMonth = (date: Date): string => dayMonthFmt.format(date);
/** "Tue". */
export const formatWeekdayShort = (date: Date): string => weekdayShortFmt.format(date);

const clockFmt = new Intl.DateTimeFormat(LOCALE, {
	hour: '2-digit',
	minute: '2-digit',
	hour12: false
});

/** The time of day of an RFC 3339 instant in local time, 24-hour: "11:30". An em dash when it is not one. */
export function formatClock(value: string | null | undefined): string {
	const date = parseApiDate(value);
	return date ? clockFmt.format(date) : EMPTY;
}

/** A whole count, grouped as the business writes it: "2,400", "1,20,000". */
export function formatCount(n: number): string {
	return grouped.format(n);
}

/** A count with its noun, singular or plural: "1 lead", "3 leads" (English only for now; a locale makes it ICU). */
export function plural(n: number, one: string, many: string): string {
	return `${n} ${n === 1 ? one : many}`;
}
