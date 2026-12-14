/**
 * The GST % values an import's rows use that the company has no active rate for (`imports/gst-rates.ts`): Go reads a
 * GST % as it reads rupees (digits, up to two decimals: basis points) and lands a medicine whose rate is not an active
 * one incomplete (`gst_rate_not_active`), so Review warns before anything is sent. A value Go cannot read is Go's
 * `invalid` note, not a missing rate.
 */
import { describe, expect, it } from 'vitest';
import { gstBps, ratesBps, unratedPercents, unratedText } from '#lib/features/imports/gst-rates.ts';

describe('gstBps (Go: bulkimport.ParseRupees)', () => {
	it('reads a percent to two places as basis points', () => {
		expect(gstBps('12')).toBe(1200);
		expect(gstBps(' 5 ')).toBe(500);
		expect(gstBps('2.5')).toBe(250);
		expect(gstBps('0.25')).toBe(25);
		expect(gstBps('0')).toBe(0);
	});

	it('anything Go would not read as a rate is none', () => {
		for (const value of ['', '12%', '12.345', 'twelve', '-5', '1e2', '1,8'])
			expect(gstBps(value), value).toBeUndefined();
	});
});

describe('unratedPercents', () => {
	const active = new Set([0, 500, 1800, 4000]);

	it('names each rate the rows use that no active rate has, once, as first written', () => {
		expect(
			unratedPercents(['12', '18', '12.0', '28', '5', undefined, '', 'x', '28'], active)
		).toEqual(['12', '28']);
	});

	it('none when every rate the rows use is active', () => {
		expect(unratedPercents(['5', '18.00', '0'], active)).toEqual([]);
	});

	it('every rate when the company has none', () => {
		expect(unratedPercents(['5', '18'], new Set())).toEqual(['5', '18']);
	});
});

describe('unratedText', () => {
	it('names the percentages and says what becomes of those medicines', () => {
		expect(unratedText(['12'])).toBe(
			'GST 12%: no active rate, so these medicines land incomplete.'
		);
		expect(unratedText(['12', '28'])).toBe(
			'GST 12% and 28%: no active rate, so these medicines land incomplete.'
		);
	});
});

describe('ratesBps', () => {
	it("the company's rates as the basis points a percent is checked against", () => {
		expect(ratesBps([{ rate_bps: 500 }, { rate_bps: 1800 }, { rate_bps: 500 }])).toEqual(
			new Set([500, 1800])
		);
	});
});
