/**
 * The one clock every fake date is read from: Tuesday 24 November 2026, 10:42 IST (the reference's "now", the same
 * instant as `tests/support/home-fixtures.ts`). Never `Date.now()`: a screenshot taken next year shows the same dates.
 */
import type { Faker } from '@faker-js/faker';

export const FAKE_NOW = Date.parse('2026-11-24T10:42:00+05:30');

const MINUTE = 60_000;

const iso = (ms: number): string => new Date(ms).toISOString();

/** An instant up to `days` before the clock (whole minutes, so a printed time is a real one). */
export const pastInstant = (f: Faker, days = 60): string =>
	iso(FAKE_NOW - f.number.int({ min: 1, max: days * 24 * 60 }) * MINUTE);

/** An instant between `minDays` (default: an hour) and `days` after the clock. */
export const futureInstant = (f: Faker, days = 14, minDays = 0): string => {
	const minutes = f.number.int({ min: Math.max(1, minDays * 24) * 60, max: days * 24 * 60 });
	return iso(FAKE_NOW + minutes * MINUTE);
};

/** `hours` after an instant (a lifecycle step: confirmed, then packed, then invoiced ...). */
export const later = (instant: string, hours: number): string =>
	iso(Date.parse(instant) + hours * 60 * MINUTE);

/** The calendar day (`YYYY-MM-DD`) of an instant, in UTC (the wire format of a date-only field). */
export const dayOf = (instant: string): string => instant.slice(0, 10);
