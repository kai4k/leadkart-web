/**
 * The GST rates section's view-models: a row says the percent, the name, who confirmed it and when, and whether it is
 * in use; the add form offers the four GST 2.0 slabs only; a list read at policy version 0 with no rate is a company
 * whose rates Go is still seeding.
 */
import { describe, expect, it } from 'vitest';
import {
	GST_SLAB_OPTIONS,
	gstRateBody,
	gstRateRow,
	gstRateRows,
	gstRatesEmpty,
	gstRatesSettingUp,
	gstRatesStaleMs,
	gstToggleCopy
} from '#lib/features/company-settings/view-models-gst-rates.ts';
import { gstRateFormSchema } from '#lib/features/company-settings/schemas.ts';
import { fake, fakeGstRate } from '../../../support/fake/vitest.ts';
import { ListCompanyGstRatesResponse } from '../../../../src/lib/api/generated/openapi-zod.ts';

describe('gstRateRow', () => {
	it('leads with the percent; who confirmed it and when below', () => {
		const row = gstRateRow(
			fakeGstRate({
				rate_bps: 1800,
				label: 'GST 18%',
				confirmed_by: 'Anita Rao',
				confirmed_on: '2026-09-22',
				active: true
			})
		);
		expect(row).toMatchObject({
			title: '18%',
			name: 'GST 18%',
			percent: '18%',
			label: 'GST 18%',
			sub: 'Confirmed by Anita Rao on 22 Sept 2026',
			active: true
		});
	});

	it('a name that says more than the percent is shown beside it', () => {
		expect(gstRateRow(fakeGstRate({ rate_bps: 500, label: 'Medicines 5%' })).title).toBe(
			'5% · Medicines 5%'
		);
		expect(gstRateRow(fakeGstRate({ rate_bps: 0, label: '0%' })).title).toBe('0%');
	});
});

describe('gstRateRows', () => {
	it('in rate order, the rate in use first within a rate', () => {
		const rows = gstRateRows([
			fakeGstRate({ rate_bps: 1800, label: 'B', active: true }),
			fakeGstRate({ rate_bps: 500, label: 'Old', active: false }),
			fakeGstRate({ rate_bps: 500, label: 'New', active: true }),
			fakeGstRate({ rate_bps: 0, label: 'Nil', active: true })
		]);
		expect(rows.map((r) => r.label)).toEqual(['Nil', 'New', 'Old', 'B']);
	});
});

describe('gstRatesSettingUp', () => {
	const list = (policy_version: number, items: ReturnType<typeof fakeGstRate>[]) =>
		fake(ListCompanyGstRatesResponse, { policy_version, items });

	it('version 0 with no rate: Go has not seeded the company yet', () => {
		expect(gstRatesSettingUp(list(0, []))).toBe(true);
	});

	it('a company that has had a rate never reads as setting up, even with none active', () => {
		expect(gstRatesSettingUp(list(4, []))).toBe(false);
		expect(gstRatesSettingUp(list(0, [fakeGstRate()]))).toBe(false);
	});
});

describe('the add form', () => {
	it('offers the four GST 2.0 slabs, as percents', () => {
		expect(GST_SLAB_OPTIONS).toEqual([
			{ value: '0', label: '0%' },
			{ value: '500', label: '5%' },
			{ value: '1800', label: '18%' },
			{ value: '4000', label: '40%' }
		]);
	});

	it('refuses a retired rate and an empty name before anything is sent', () => {
		const out = gstRateFormSchema.safeParse({
			rate_bps: '1200',
			label: ' ',
			confirmed_by: 'Anita Rao',
			confirmed_on: '2026-12-01',
			reason: 'New list'
		});
		expect(out.success).toBe(false);
		const paths = out.error?.issues.map((i) => i.path[0]);
		expect(paths).toEqual(expect.arrayContaining(['rate_bps', 'label']));
	});

	it('sends the slab in basis points and the rest as typed (trimmed)', () => {
		const form = gstRateFormSchema.parse({
			rate_bps: '4000',
			label: ' GST 40% ',
			confirmed_by: 'Anita Rao',
			confirmed_on: '2026-12-01',
			reason: 'Luxury goods'
		});
		expect(gstRateBody(form)).toEqual({
			rate_bps: 4000,
			label: 'GST 40%',
			confirmed_by: 'Anita Rao',
			confirmed_on: '2026-12-01',
			reason: 'Luxury goods'
		});
	});
});

describe('gstToggleCopy', () => {
	it('deactivating says products keep the rate they carry', () => {
		const copy = gstToggleCopy({ label: 'GST 18%', percent: '18%', active: true });
		expect(copy.title).toBe('Deactivate GST 18% (18%)?');
		expect(copy.description).toMatch(/keep it/);
		expect(copy.confirmLabel).toBe('Deactivate');
	});

	it('reactivating offers the rate to products again', () => {
		expect(gstToggleCopy({ label: 'GST 5%', percent: '5%', active: false }).confirmLabel).toBe(
			'Reactivate'
		);
	});
});

describe('gstRatesEmpty', () => {
	const list = (policy_version: number) =>
		fake(ListCompanyGstRatesResponse, { policy_version, items: [] });

	it('while Go seeds the rates: being set up, refresh in a moment, for everyone', () => {
		for (const manage of [true, false]) {
			const copy = gstRatesEmpty(list(0), manage);
			expect(copy.settingUp).toBe(true);
			expect(copy.title).toBe('Your GST rates are being set up');
			expect(copy.description).toMatch(/Refresh in a moment/);
		}
	});

	it('no rate after the seed: who adds one', () => {
		expect(gstRatesEmpty(list(3), true)).toMatchObject({
			settingUp: false,
			title: 'No GST rate yet',
			description: 'Add the rates your products are sold at.'
		});
		expect(gstRatesEmpty(list(3), false).description).toMatch(/An administrator adds/);
	});
});

describe('gstRatesStaleMs', () => {
	const list = (policy_version: number, items: ReturnType<typeof fakeGstRate>[]) =>
		fake(ListCompanyGstRatesResponse, { policy_version, items });

	it('a "still being set up" answer is never kept: the next look reads again', () => {
		expect(gstRatesStaleMs(list(0, []), 600_000)).toBe(0);
	});

	it('a seeded list is kept as long as its reader keeps rates', () => {
		expect(gstRatesStaleMs(list(1, [fakeGstRate()]), 600_000)).toBe(600_000);
		expect(gstRatesStaleMs(undefined, 600_000)).toBe(600_000);
	});
});
