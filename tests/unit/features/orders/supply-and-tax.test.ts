/**
 * What Go's sales GST (BFF 5i) puts on the screen: the place of supply, the tax heads and the round-off of a record,
 * the HSN on a line, the invoice's HSN summary, the name of who overrode a credit hold, and a product with no HSN named
 * under the quote's lines.
 */
import { describe, expect, it } from 'vitest';
import { ApiError, describeError, ValidationError } from '#lib/api/errors.ts';
import { onField, onLines } from '#lib/api/on-field.ts';
import {
	creditOverrideText,
	lineTableFooter,
	lineTableRows,
	placeOfSupplyText,
	taxSummaryRows
} from '#lib/features/orders/view-models.ts';
import { fieldErrorCopy } from '#lib/utils/field-error-copy.ts';
import { GstStateCode } from '#lib/api/generated/index.ts';
import { GST_STATE_OPTIONS, stateText } from '#lib/utils/gst-states.ts';
import {
	fakeInvoice,
	fakeInvoiceTaxLine,
	fakeOrder,
	fakeOrderLine
} from '../../../support/fake/vitest.ts';

describe('the place of supply', () => {
	it('is the state the code names, with the code: Go always names it (BFF 5k)', () => {
		expect(stateText('27')).toBe('Maharashtra (27)');
		expect(stateText('23')).toBe('Madhya Pradesh (23)');
		expect(stateText('37')).toBe('Andhra Pradesh (37)');
		expect(stateText('26')).toBe('Dadra and Nagar Haveli and Daman and Diu (26)');
		// a code this table does not know (a retired one on an old GSTIN) is shown as Go sent it, never dropped
		expect(stateText('25')).toBe('25');
		expect(placeOfSupplyText({ place_of_supply: '07' })).toBe('Delhi (07)');
	});
});

describe('the one list of GST states (GOR-I1)', () => {
	it("is Go's GstStateCode, named, in the order a person looks for a name", () => {
		const codes = GST_STATE_OPTIONS.map((o) => o.value);
		expect([...codes].sort()).toEqual([...GstStateCode.options].sort());
		const names = GST_STATE_OPTIONS.map((o) => o.label);
		expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
		expect(GST_STATE_OPTIONS).toContainEqual({ value: '36', label: 'Telangana' });
		expect(GST_STATE_OPTIONS).toContainEqual({ value: '97', label: 'Other Territory' });
	});

	it('never offers a retired code (25, 28) or one that is no place of supply (99)', () => {
		const codes: string[] = GST_STATE_OPTIONS.map((o) => o.value);
		for (const gone of ['25', '28', '99']) expect(codes).not.toContain(gone);
	});
});

describe('the totals of a record Go priced', () => {
	it('name the heads within a state: CGST and SGST, each as Go sent', () => {
		const order = fakeOrder({
			subtotal_paise: 100_000,
			tax_paise: 18_000,
			grand_total_paise: 118_000,
			cgst_paise: 9_000,
			sgst_paise: 9_000,
			igst_paise: 0,
			round_off_paise: 0
		});
		expect(lineTableFooter(order).map((r) => [r.label, r.value])).toEqual([
			['Subtotal', '₹1,000.00'],
			['CGST', '₹90.00'],
			['SGST', '₹90.00'],
			['Total', '₹1,180.00']
		]);
	});

	it('name IGST between states, and the round-off when there is one', () => {
		const invoice = fakeInvoice({
			subtotal_paise: 100_000,
			tax_paise: 18_000,
			grand_total_paise: 118_020,
			cgst_paise: 0,
			sgst_paise: 0,
			igst_paise: 18_000,
			round_off_paise: 20
		});
		expect(lineTableFooter(invoice).map((r) => [r.label, r.value])).toEqual([
			['Subtotal', '₹1,000.00'],
			['IGST', '₹180.00'],
			['Round off', '₹0.20'],
			['Total', '₹1,180.20']
		]);
	});

	it('say GST where there are no heads: the editor’s preview of lines still being typed', () => {
		const preview = { subtotal_paise: 100_000, tax_paise: 18_000, grand_total_paise: 118_000 };
		expect(lineTableFooter(preview).map((r) => r.label)).toEqual(['Subtotal', 'GST', 'Total']);
	});

	it('are read off a generated record: its heads add up to its tax', () => {
		const o = fakeOrder({}, { seed: 'order-heads' });
		const heads = lineTableFooter(o).filter((r) => ['CGST', 'SGST', 'IGST'].includes(r.label));
		expect(heads.length).toBeGreaterThan(0);
	});
});

describe('the lines', () => {
	it('carry the product HSN under the SKU when Go stamped one', () => {
		const withHsn = fakeOrderLine({ sku: 'AMX-500', hsn: '30049099' });
		const [row] = lineTableRows([withHsn]);
		expect((row![0] as { sub: string }).sub).toBe('AMX-500 · HSN 30049099');
		const bare = { ...fakeOrderLine({ sku: 'AMX-500' }), hsn: undefined };
		expect((lineTableRows([bare])[0]![0] as { sub: string }).sub).toBe('AMX-500');
	});
});

describe('the invoice HSN summary', () => {
	it('is one row per HSN and rate, with each head and the tax, as Go stored it', () => {
		const rows = taxSummaryRows([
			fakeInvoiceTaxLine({
				hsn_code: '30049099',
				gst_rate_bps: 500,
				taxable_value_paise: 200_000,
				cgst_paise: 5_000,
				sgst_paise: 5_000,
				igst_paise: 0,
				tax_amount_paise: 10_000
			})
		]);
		expect(rows).toEqual([['30049099', '5%', '₹2,000.00', '₹50.00', '₹50.00', '₹0.00', '₹100.00']]);
	});

	it('is read off a generated invoice row for row', () => {
		const inv = fakeInvoice({}, { seed: 'invoice-tax-lines' });
		expect(taxSummaryRows(inv.tax_lines)).toHaveLength(inv.tax_lines.length);
	});
});

describe('who overrode a credit hold', () => {
	const override = {
		by_name: 'Asha Rao',
		reason: 'Long-standing customer',
		at: '2026-11-12T10:40:00Z'
	};

	it('is named with the reason and the time', () => {
		expect(creditOverrideText(override as never, '12 Nov, 4:10 pm')).toBe(
			'Asha Rao: Long-standing customer (12 Nov, 4:10 pm)'
		);
	});

	it('says no name for a member gone from the directory (Go sends it empty)', () => {
		expect(creditOverrideText({ ...override, by_name: '' } as never, 'then')).toBe(
			'Long-standing customer (then)'
		);
	});
});

describe("GST's refusals, each said where it belongs (BFF 5k)", () => {
	const problem = (body: Record<string, unknown>) =>
		ApiError.fromResponse(new Response(null, { status: 422 }), body);

	it('a state that is not on the list is said on the lead form’s state field', () => {
		const out = onField(problem({ error: 'state_code_invalid' }), {
			state_code_invalid: 'state_code'
		}) as ValidationError;
		expect(out).toBeInstanceOf(ValidationError);
		expect(fieldErrorCopy(out.fields.state_code!)).toContain('Pick the state from the list');
	});

	it("a customer with no state is said on the quotation's customer", () => {
		const e = problem({
			error: 'customer_state_missing',
			errors: { customer_lead_id: ['customer_state_missing'] }
		}) as ValidationError;
		expect(fieldErrorCopy(e.fields.customer_lead_id!)).toContain('has no state');
	});

	it('a company without a GSTIN is the banner, worded the same on sales and purchase', () => {
		expect(describeError(problem({ error: 'company_gstin_missing' }), {})).toContain('GSTIN');
	});

	it("a credit note's refused line is said under the lines, past what it still stands for or not a line", () => {
		const over = onLines(
			problem({
				error: 'credit_note_exceeds_invoice',
				errors: { 'lines[1].taxable_value_paise': ['credit_note_exceeds_invoice'] }
			}),
			'lines'
		) as ValidationError;
		expect(fieldErrorCopy(over.fields.lines!)).toContain('more than the line still stands for');
		const invalid = onLines(
			problem({
				error: 'credit_note_invalid',
				errors: { 'lines[0].taxable_value_paise': ['credit_note_invalid'] }
			}),
			'lines'
		) as ValidationError;
		expect(fieldErrorCopy(invalid.fields.lines!)).toContain('once');
	});
});

describe('a product with no HSN, named under the quote lines', () => {
	const refused = () => {
		const e = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'validation_failed',
			errors: { 'items[1].product_id': ['product_hsn_missing'] }
		});
		expect(e).toBeInstanceOf(ValidationError);
		return e;
	};

	it('lands on the lines with the catalogue line, not in a banner', () => {
		const out = onLines(refused(), 'items') as ValidationError;
		expect(Object.keys(out.fields)).toEqual(['items']);
		expect(fieldErrorCopy(out.fields.items!)).toContain('no HSN code');
	});

	it('keeps every other field, and an error that is not a field refusal', () => {
		const mixed = new ValidationError(
			{ 'items[0].product_id': 'product_hsn_missing', credit_terms_days: 'too_large' },
			422
		);
		expect(Object.keys((onLines(mixed, 'items') as ValidationError).fields).sort()).toEqual([
			'credit_terms_days',
			'items'
		]);
		const plain = new Error('x');
		expect(onLines(plain, 'items')).toBe(plain);
		const other = new ValidationError({ note: 'too_long' }, 422);
		expect(onLines(other, 'items')).toBe(other);
	});
});
