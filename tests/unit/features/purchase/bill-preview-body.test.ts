/** What the bill form sends to be totalled, and how Go's answer reads on the sheet. */
import { describe, expect, it } from 'vitest';
import {
	billAmountRows,
	previewLineText,
	toBillPreviewBody
} from '#lib/features/purchase/view-models.ts';
import { PurchaseBillLine } from '#lib/api/generated/index.ts';
import { fake, fakePurchaseBillPreview } from '../../../support/fake/vitest.ts';

const line = {
	grn_id: '00000000-0000-4000-8000-0000000000a1',
	grn_line_no: 2,
	label: 'GRN-1 · Paracip',
	qty: 6,
	rate_rupees: 5,
	trade_discount_pct: 10,
	scheme_discount_rupees: 0,
	cash_discount_pct: 0
};
const form = {
	supplier_id: 's1',
	itc_eligible: false,
	invoice_total_rupees: 0,
	lines: [line],
	charges: [],
	tcs_rupees: 0
};

describe('toBillPreviewBody', () => {
	it('is nothing without a supplier or a line', () => {
		expect(toBillPreviewBody({ ...form, supplier_id: '' })).toBeUndefined();
		expect(toBillPreviewBody({ ...form, lines: [] })).toBeUndefined();
	});

	it("sends the lines as the bill's body does, leaving out what is not typed yet", () => {
		expect(JSON.parse(JSON.stringify(toBillPreviewBody(form)))).toEqual({
			supplier_id: 's1',
			itc_eligible: false,
			lines: [
				{
					grn_id: '00000000-0000-4000-8000-0000000000a1',
					grn_line_no: 2,
					qty: 6,
					rate_paise: 500,
					trade_discount_bps: 1000
				}
			]
		});
	});

	it('sends the printed total, charges and TCS; a charge with no amount goes without one', () => {
		const sent = toBillPreviewBody({
			...form,
			invoice_total_rupees: 40,
			tcs_rupees: 0.03,
			charges: [{ kind: 'freight', label: '', amount_rupees: 0, gst_rate_slab: '1800' }]
		})!;
		expect(sent.invoice_total_paise).toBe(4000);
		expect(sent.tcs_paise).toBe(3);
		expect(JSON.parse(JSON.stringify(sent.charges))).toEqual([
			{ kind: 'freight', gst_rate_bps: 1800 }
		]);
	});
});

describe("Go's amounts on the sheet", () => {
	const answered = () =>
		fake(PurchaseBillLine, {
			grn_id: '00000000-0000-4000-8000-0000000000a1',
			grn_line_no: 2,
			taxable_paise: 2700,
			discount_paise: 300,
			cgst_paise: 243,
			sgst_paise: 243,
			igst_paise: 0
		} as never);

	it('matches a preview line to its row on the receipt and line number', () => {
		const text = previewLineText([answered()], line)!;
		expect(text).toContain('Taxable value, after ₹3.00 discount ₹27.00');
		expect(text).toContain('CGST ₹2.43');
		expect(previewLineText([answered()], { ...line, grn_line_no: 1 })).toBeUndefined();
		expect(previewLineText([answered()], { ...line, grn_id: 'other' })).toBeUndefined();
	});

	it('lists the totals as Go gave them', () => {
		const rows = billAmountRows(
			fakePurchaseBillPreview({
				taxable_paise: 2700,
				discount_paise: 0,
				cgst_paise: 0,
				sgst_paise: 0,
				igst_paise: 486,
				charges_exempt_paise: 0,
				tcs_paise: 3,
				round_off_paise: 11,
				total_paise: 3200
			})
		);
		expect(rows.map((r) => r.label)).toEqual([
			'Taxable value',
			'IGST',
			'TCS',
			'Round off',
			'Bill total'
		]);
	});
});
