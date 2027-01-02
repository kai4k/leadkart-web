import { describe, expect, it } from 'vitest';
import { openingReturnFormSchema } from '#lib/features/payments/schemas.ts';
import { toOpeningReturnBody } from '#lib/features/payments/view-models.ts';

const line = {
	product_id: '00000000-0000-4000-8000-000000000001',
	batch_id: '00000000-0000-4000-8000-000000000002',
	label: 'Paracip · batch A1',
	qty: 2,
	condition: 'saleable' as const,
	supply: 'billed' as 'billed' | 'free',
	unit_value_rupees: 12.5,
	gst_rate: '1200'
};
const check = (over: Partial<typeof line>) =>
	openingReturnFormSchema.safeParse({ reason: 'Unsold', lines: [{ ...line, ...over }] });

describe('a return against an opening bill', () => {
	it('takes the retired rates an old bill charged', () => {
		expect(check({}).success).toBe(true);
		expect(check({ gst_rate: '2800' }).success).toBe(true);
		expect(check({ gst_rate: '300' }).success).toBe(false);
	});

	it('needs a value for billed packs, and none for free ones', () => {
		expect(check({ unit_value_rupees: 0 }).success).toBe(false);
		expect(check({ supply: 'free', unit_value_rupees: 0 }).success).toBe(true);
	});

	it('sends free packs with no value, whatever was typed before they were marked free', () => {
		const body = toOpeningReturnBody({
			reason: 'Unsold',
			lines: [line, { ...line, supply: 'free' }]
		});
		expect(body.lines.map((l) => [l.free, l.unit_taxable_paise, l.gst_rate_bps])).toEqual([
			[undefined, 1250, 1200],
			[true, undefined, 1200]
		]);
	});
});
