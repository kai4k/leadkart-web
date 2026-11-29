/**
 * The business day and the business wall clock are India's (Asia/Kolkata), whatever zone the browser is in: a laptop
 * set to California that picks "28 Nov, 10:00" for a reminder means 10:00 in India, and its "today" is India's today.
 * The zone is set BEFORE any Date is created (Node reads TZ lazily), so every case below runs in a browser zone that
 * is not India's.
 */
process.env.TZ = 'America/Los_Angeles';

import { afterAll, describe, expect, it } from 'vitest';
import { BUSINESS_ZONE, businessDay, businessInstant } from '#lib/utils/business-time.ts';
import { reminderDueAt } from '#lib/features/leads/view-models.ts';
import { packBody } from '#lib/features/orders/view-models.ts';
import { batchStatus } from '#lib/features/inventory/view-models.ts';
import { fakeBatch } from '../../support/fake/vitest.ts';

const original = process.env.TZ;
afterAll(() => {
	process.env.TZ = original;
});

describe('the business zone', () => {
	it('is India', () => {
		expect(BUSINESS_ZONE).toBe('Asia/Kolkata');
	});

	it('the business day is the calendar day in India', () => {
		expect(businessDay(new Date('2026-11-25T20:00:00Z'))).toBe('2026-11-26'); // 01:30 IST
		expect(businessDay(new Date('2026-11-26T17:00:00Z'))).toBe('2026-11-26'); // 22:30 IST
		expect(businessDay(new Date('2026-12-31T18:30:00Z'))).toBe('2027-01-01'); // midnight IST, new year
	});

	it('a business day and wall time is that instant in India', () => {
		expect(businessInstant('2026-11-28', '10:00')).toBe('2026-11-28T04:30:00.000Z');
		expect(businessInstant('2026-11-28', '00:00')).toBe('2026-11-27T18:30:00.000Z');
		expect(businessInstant('2099-01-10', '18:00')).toBe('2099-01-10T12:30:00.000Z');
	});
});

describe('every caller uses it', () => {
	it('a lead reminder is due at the picked time in India', () => {
		expect(reminderDueAt('2026-11-28', '09:30')).toBe('2026-11-28T04:00:00.000Z');
	});

	it('an order is expected at 6 pm in India on the picked day', () => {
		expect(
			packBody({
				carrier_name: 'DTDC',
				box_count: 1,
				weight_kg: 1,
				expected_delivery_date: '2099-01-10'
			}).expected_delivery_at
		).toBe('2099-01-10T12:30:00.000Z');
	});

	it('Stock counts expiry days from the business day', () => {
		// 2026-11-25 20:00 UTC is already the 26th in India; the batch's last day is the 26th, so it is "today", not
		// "tomorrow" as California's calendar would have it
		const batch = fakeBatch({
			past_printed_expiry: false,
			sellable: true,
			quantity_quarantined: 0,
			last_sellable_day: '2026-11-26'
		}) as Parameters<typeof batchStatus>[0];
		expect(batchStatus(batch, new Date('2026-11-25T20:00:00Z')).label).toBe('Sell today');
	});
});
