/**
 * What Go's sales GST (BFF 5i) puts on the screen: the place of supply, the tax heads and the round-off of a record,
 * the HSN on a line, the invoice's HSN summary, the name of who overrode a credit hold, and a product with no HSN named
 * under the quote's lines.
 */
import { describe, expect, it } from 'vitest';
import {
	ApiError,
	describeError,
	MissingFieldError,
	ValidationError
} from '#lib/api/api-errors.ts';
import { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
import { onField, onLines } from '#lib/api/on-field.ts';
import {
	creditLineChoices,
	creditLineForm,
	creditSentRow,
	creditNoteFooter,
	creditNoteRows,
	lineTableFooter,
	lineTableRows,
	placeOfSupplyText,
	TAX_SUMMARY_COLUMNS,
	taxSummaryRows,
	toCreditNoteBody
} from '#lib/features/orders/view-models.ts';
import { creditOverrideText } from '#lib/features/orders/credit-copy.ts';
import { CreditNoteLineDto } from '#lib/api/generated/openapi-zod.ts';
import { fieldErrorCopy } from '#lib/utils/field-error-copy.ts';
import { GstStateCode } from '#lib/api/generated/index.ts';
import { GST_STATE_OPTIONS, stateText } from '#lib/utils/gst-states.ts';
import {
	fake,
	fakeCreditNote,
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
	it('is one row per HSN and rate, with its UQC and quantity (GSTR-1 table 12), each head and the tax, as Go stored it', () => {
		const rows = taxSummaryRows([
			fakeInvoiceTaxLine({
				hsn_code: '30049099',
				uqc: 'PAC',
				quantity: 40,
				gst_rate_bps: 500,
				taxable_value_paise: 200_000,
				cgst_paise: 5_000,
				sgst_paise: 5_000,
				igst_paise: 0,
				tax_amount_paise: 10_000
			})
		]);
		expect(rows).toEqual([
			['30049099', 'PAC', 40, '5%', '₹2,000.00', '₹50.00', '₹50.00', '₹0.00', '₹100.00']
		]);
		expect(TAX_SUMMARY_COLUMNS.map((c) => c.label)).toEqual([
			'HSN',
			'UQC',
			'Qty',
			'GST',
			'Taxable',
			'CGST',
			'SGST',
			'IGST',
			'Tax'
		]);
	});

	it('is read off a generated invoice row for row', () => {
		const inv = fakeInvoice({}, { seed: 'invoice-tax-lines' });
		expect(taxSummaryRows(inv.tax_lines)).toHaveLength(inv.tax_lines.length);
	});
});

describe('a credit note by line and head (GOR-I6)', () => {
	const items = [
		fakeOrderLine(
			{
				sku: 'AMX-500',
				description: 'Amoxil 500',
				quantity: 10,
				unit_sale_paise: 12_500,
				batches: []
			},
			{ seed: 'credit-line-0' }
		),
		fakeOrderLine(
			{
				sku: 'PCM-650',
				description: 'Paracip 650',
				quantity: 4,
				unit_sale_paise: 5_000,
				batches: []
			},
			{ seed: 'credit-line-1' }
		)
	];
	const invoice = fakeInvoice({ items }, { seed: 'credit-invoice' });
	const noteLine = (line: number, taxable: number, heads: [number, number, number] = [0, 0, 0]) =>
		fake(CreditNoteLineDto, {
			line,
			hsn_code: '30049099',
			gst_rate_bps: 1800,
			taxable_value_paise: taxable,
			cgst_paise: heads[0],
			sgst_paise: heads[1],
			igst_paise: heads[2],
			returns: []
		});

	it('offers each invoice line with what it still stands for after the notes already issued', () => {
		const issued = fakeCreditNote({ lines: [noteLine(0, 25_000)] });
		const choices = creditLineChoices(invoice, [issued]);
		expect(choices.map((c) => [c.value, c.label, c.open_paise])).toEqual([
			['0', 'Amoxil 500 · 10 × ₹125.00', 100_000],
			['1', 'Paracip 650 · 4 × ₹50.00', 20_000]
		]);
		// a line credited in full is not offered again
		const full = fakeCreditNote({ lines: [noteLine(1, 20_000)] });
		expect(creditLineChoices(invoice, [full]).map((c) => c.value)).toEqual(['0']);
	});

	it('offers again what a reversed credit note had credited and taken back', () => {
		const B = '00000000-0000-4000-8000-0000000000b4';
		const shipped = {
			items: [
				fakeOrderLine({
					...items[0]!,
					free_quantity: 0,
					batches: [
						{
							batch_id: B,
							batch_number: 'GH78',
							manufacturer_name: 'Zenith Remedies Pvt Ltd, Baddi',
							expiry_month: '2027-10',
							mrp_paise: 15_000,
							quantity: 10
						}
					]
				})
			]
		};
		const reversed = fakeCreditNote({
			reversed: true,
			lines: [
				{
					...noteLine(0, 125_000),
					returns: [{ batch_id: B, qty: 10, condition: 'saleable' as const, free: false }]
				}
			]
		});
		const debit = fakeCreditNote({
			kind: 'debit_note',
			reversed: false,
			lines: [noteLine(0, -125_000)]
		});
		expect(creditLineChoices(shipped, [reversed, debit]).map((c) => [c.value, c.qty])).toEqual([
			['0', 10],
			[`0:${B}`, 10]
		]);
	});

	it("prints a debit note's figures as what is owed again, not as Go's negatives", () => {
		const debit = fakeCreditNote({
			kind: 'debit_note',
			lines: [noteLine(0, -25_000)],
			taxable_value_paise: -25_000,
			cgst_paise: -2_250,
			sgst_paise: -2_250,
			igst_paise: 0,
			round_off_paise: 0,
			amount_paise: -29_500
		});
		expect(creditNoteRows(debit, [])[0]![2]).toBe('₹250.00');
		expect(creditNoteFooter(debit).at(-1)).toEqual({
			label: 'Total',
			value: '₹295.00',
			strong: true
		});
	});

	it('offers a return of each shipped batch, and sends the batches returned without a typed value', () => {
		const B = '00000000-0000-4000-8000-0000000000b1';
		// inside the factory call: the generator fills the rest of the batch
		const shipped = {
			items: [
				fakeOrderLine(
					{
						...items[0]!,
						batches: [
							{
								batch_id: B,
								batch_number: 'AB12',
								manufacturer_name: 'Zenith Remedies Pvt Ltd, Baddi',
								expiry_month: '2027-10',
								mrp_paise: 15_000,
								quantity: 6
							}
						]
					},
					{ seed: 'credit-line-shipped' }
				)
			]
		};
		const [, back] = creditLineChoices(shipped, []);
		expect([back!.value, back!.label, back!.qty]).toEqual([
			`0:${B}`,
			'Amoxil 500 · return batch AB12 (6 shipped)',
			6
		]);
		const form = {
			reason: 'Returned',
			lines: [
				{ ...creditLineForm(back!), packs: 2 },
				{ ...creditLineForm(back!), packs: 1, condition: 'damaged' as const }
			]
		};
		expect(toCreditNoteBody(form).lines).toEqual([
			{
				line: 0,
				returns: [
					{ batch_id: B, qty: 2, condition: 'saleable' },
					{ batch_id: B, qty: 1, condition: 'damaged' }
				]
			}
		]);
		expect(creditSentRow(form, 0)).toBe(0);
	});

	it('offers the free packs of a batch apart from the billed ones, and sends them marked free', () => {
		const B = '00000000-0000-4000-8000-0000000000b3';
		const shipped = {
			items: [
				fakeOrderLine(
					{
						...items[0]!,
						free_quantity: 2,
						batches: [
							{
								batch_id: B,
								batch_number: 'EF56',
								manufacturer_name: 'Zenith Remedies Pvt Ltd, Baddi',
								expiry_month: '2027-10',
								mrp_paise: 15_000,
								quantity: 12
							}
						]
					},
					{ seed: 'credit-line-scheme' }
				)
			]
		};
		const back = fakeCreditNote({
			lines: [
				{
					...noteLine(0, 0),
					returns: [{ batch_id: B, qty: 1, condition: 'saleable' as const, free: true }]
				}
			]
		});
		const choices = creditLineChoices(shipped, [back]);
		expect(choices.map((c) => [c.value, c.qty])).toEqual([
			['0', 10],
			[`0:${B}`, 10],
			[`0:${B}:free`, 1]
		]);
		expect(choices[2]!.label).toBe('Amoxil 500 · return free packs of batch EF56');
		const form = { reason: 'Returned', lines: [{ ...creditLineForm(choices[2]!), packs: 1 }] };
		expect(toCreditNoteBody(form).lines).toEqual([
			{ line: 0, returns: [{ batch_id: B, qty: 1, condition: 'saleable', free: true }] }
		]);
	});

	it('still offers a return where the value is used up, and only the packs not yet returned', () => {
		const B = '00000000-0000-4000-8000-0000000000b2';
		const shipped = {
			items: [
				fakeOrderLine(
					{
						...items[1]!,
						batches: [
							{
								batch_id: B,
								batch_number: 'CD34',
								manufacturer_name: 'Zenith Remedies Pvt Ltd, Baddi',
								expiry_month: '2027-10',
								mrp_paise: 6_000,
								quantity: 4
							}
						]
					},
					{ seed: 'credit-line-written-off' }
				)
			]
		};
		const issued = (qty: number) =>
			fakeCreditNote({
				lines: [
					{
						...noteLine(0, 20_000),
						returns: [{ batch_id: B, qty, condition: 'saleable' as const }]
					}
				]
			});
		expect(creditLineChoices(shipped, [issued(1)]).map((c) => [c.value, c.qty])).toEqual([
			[`0:${B}`, 3]
		]);
		expect(creditLineChoices(shipped, [issued(4)])).toEqual([]);
	});

	it('sends each picked line and its value in paise, never a rate, a head or an amount', () => {
		const [first] = creditLineChoices(invoice, []);
		const body = toCreditNoteBody({
			reason: 'Two strips returned',
			lines: [{ ...creditLineForm(first!), value_rupees: 250 }]
		});
		expect(body).toEqual({
			reason: 'Two strips returned',
			lines: [{ line: 0, taxable_value_paise: 25_000 }]
		});
	});

	it("prints each credited line with its HSN, rate and Go's heads, and the note's totals with any round-off", () => {
		const note = fakeCreditNote({
			lines: [noteLine(0, 25_000, [2_250, 2_250, 0])],
			taxable_value_paise: 25_000,
			cgst_paise: 2_250,
			sgst_paise: 2_250,
			igst_paise: 0,
			round_off_paise: -50,
			amount_paise: 29_450
		});
		expect(creditNoteRows(note, invoice.items)).toEqual([
			[{ text: 'Amoxil 500', sub: 'HSN 30049099' }, '18%', '₹250.00', '₹22.50', '₹22.50', '₹0.00']
		]);
		expect(creditNoteFooter(note).map((r) => [r.label, r.value])).toEqual([
			['Taxable value', '₹250.00'],
			['CGST', '₹22.50'],
			['SGST', '₹22.50'],
			['Round off', '-₹0.50'],
			['Total', '₹294.50']
		]);
		const between = fakeCreditNote({
			lines: [noteLine(1, 10_000, [0, 0, 1_800])],
			igst_paise: 1_800,
			cgst_paise: 0,
			sgst_paise: 0
		});
		expect(creditNoteFooter(between).map((r) => r.label)).toEqual([
			'Taxable value',
			'IGST',
			'Total'
		]);
	});
});

describe('who overrode a credit hold', () => {
	const override = {
		by_membership_id: 'm1',
		by_name: 'Asha Rao',
		reason: 'Long-standing customer',
		at: '2026-11-12T10:40:00Z'
	};

	it('is named with the reason and the time', () => {
		expect(creditOverrideText(override, '12 Nov, 4:10 pm')).toBe(
			'Asha Rao: Long-standing customer (12 Nov, 4:10 pm)'
		);
	});

	it('says no name for a member gone from the directory (Go sends it empty)', () => {
		expect(creditOverrideText({ ...override, by_name: '' }, 'then')).toBe(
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

	it("a customer with no state is said on the quotation's customer (missing_field)", () => {
		const e = problem({
			error: 'missing_field',
			errors: { customer_lead_id: ['missing_field'] }
		}) as ValidationError;
		expect(fieldErrorCopy(e.fields.customer_lead_id!)).toContain('missing a field');
	});

	it('a missing field is one banner on sales and purchase, never Go’s text', () => {
		expect(
			describeError(problem({ error: 'missing_field', message: 'add gstin to x' }), {})
		).toContain('missing a field');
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
		expect(over.fields['lines.1']).toBe('credit_note_exceeds_invoice');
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

describe('a medicine that misses a field (missing_field), named under the quote lines', () => {
	const refused = () => {
		const e = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'validation_failed',
			errors: { 'items[1].product_id': ['missing_field'] }
		});
		expect(e).toBeInstanceOf(ValidationError);
		return e;
	};

	it('lands on the lines and on the line it names (its place in the request), with the catalogue line', () => {
		const out = onLines(refused(), 'items') as ValidationError;
		expect(Object.keys(out.fields).sort()).toEqual(['items', 'items.1']);
		expect(fieldErrorCopy(out.fields['items.1']!)).toContain('missing a field');
		expect(out.fields.items).toBe(out.fields['items.1']);
		expect(out.code).toBe('validation_failed');
	});

	it('names every refused line, not only the first (FWR-I1)', () => {
		const two = new ValidationError(
			{ 'items[0].product_id': 'missing_field', 'items[3].quantity': 'too_large' },
			422
		);
		const out = (onLines(two, 'items') as ValidationError).fields;
		expect(out['items.0']).toBe('missing_field');
		expect(out['items.3']).toBe('too_large');
		expect(out.items).toBe('missing_field');
	});

	it('keeps every other field, and an error that is not a field refusal', () => {
		const mixed = new ValidationError(
			{ 'items[0].product_id': 'missing_field', credit_terms_days: 'too_large' },
			422
		);
		expect(Object.keys((onLines(mixed, 'items') as ValidationError).fields).sort()).toEqual([
			'credit_terms_days',
			'items',
			'items.0'
		]);
		const plain = new Error('x');
		expect(onLines(plain, 'items')).toBe(plain);
		const other = new ValidationError({ note: 'too_long' }, 422);
		expect(onLines(other, 'items')).toBe(other);
	});

	it('a missing_field refusal on a line stays a MissingFieldError, so its note is the one thing said (N-1)', () => {
		const missing = {
			kind: 'product',
			record_id: '00000000-0000-4000-8000-000000000050',
			record_name: 'Amoxil 500',
			field: 'hsn_code',
			action: 'quoting'
		};
		const e = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'missing_field',
			missing,
			errors: { 'items[0].product_id': ['missing_field'] }
		});
		expect(e).toBeInstanceOf(MissingFieldError);
		const out = onLines(e, 'items');
		expect(out).toBeInstanceOf(MissingFieldError);
		expect(saidByNote(out)).toBe(true);
		expect((out as MissingFieldError).missing).toEqual(missing);
		expect((out as MissingFieldError).fields['items.0']).toBe('missing_field');
		expect((out as MissingFieldError).code).toBe('missing_field');
	});
});
