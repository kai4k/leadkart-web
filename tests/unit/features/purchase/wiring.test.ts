/**
 * The purchase review fixes (BFF 5g) and follow-ups (5i) the web speaks: payment allocations, reorder suggestions, the
 * search, the GST slabs, the bill-line choices of a short note, and the copy of each new code (field and banner).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { endpoints } from '#lib/api/generated/openapi-zod.ts';
import { ApiError, describeError, ValidationError } from '#lib/api/errors.ts';
import { onField } from '#lib/api/on-field.ts';
import { codeCopy } from '#lib/api/code-copy.ts';
import { allocatePayment, reorderSuggestions } from '#lib/features/purchase/api.ts';
import {
	allocateFormSchema,
	materialFormSchema,
	reorderSchema
} from '#lib/features/purchase/schemas.ts';
import {
	billLineChoices,
	billingTone,
	canBillReceipt,
	materialFormInitial,
	reorderLineForm,
	reorderRow,
	searchToQuery,
	SECTION_FILTERS,
	SECTION_SEARCH,
	SECTIONS,
	toAllocateBody,
	toMaterialBody
} from '#lib/features/purchase/view-models.ts';
import { fieldErrorCopy } from '#lib/utils/field-error-copy.ts';
import { fake, fakePurchaseBill, fakePurchaseMaterial } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const answer = (status: number, body: unknown) =>
	ApiError.fromResponse(new Response(null, { status }), body as never);

describe('payment allocations (money on account against later bills)', () => {
	it('posts the allocations to the payment and answers the payment (204 is none)', async () => {
		const f = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', f);
		const out = await allocatePayment(U(1), {
			allocations: [{ bill_id: U(2), amount_paise: 5000 }]
		});
		expect(out).toBeNull();
		const url = new URL(String(f.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe(`/api/v1/purchase/payments/${U(1)}/allocations`);
		expect(f.mock.calls[0]![1].method).toBe('POST');
		expect(JSON.parse(f.mock.calls[0]![1].body)).toEqual({
			allocations: [{ bill_id: U(2), amount_paise: 5000 }]
		});
	});

	it('needs an amount against at least one bill, and sends only the bills with an amount, in paise', () => {
		const form = {
			allocations: [
				{ bill_id: U(2), amount_rupees: 0 },
				{ bill_id: U(3), amount_rupees: 12.5 }
			]
		};
		expect(allocateFormSchema.safeParse({ allocations: [] }).success).toBe(false);
		expect(allocateFormSchema.safeParse({ allocations: [form.allocations[0]] }).success).toBe(
			false
		);
		const ok = allocateFormSchema.parse(form);
		expect(toAllocateBody(ok)).toEqual({ allocations: [{ bill_id: U(3), amount_paise: 1250 }] });
	});

	it('says more than the payment holds, or than the bill owes, on the allocations', () => {
		const out = onField(answer(409, { error: 'exceeds_on_account' }), {
			exceeds_on_account: 'allocations'
		});
		expect(out).toBeInstanceOf(ValidationError);
		expect(fieldErrorCopy((out as ValidationError).fields.allocations!)).toContain('on account');
		const owed = onField(answer(409, { error: 'exceeds_outstanding' }), {
			exceeds_outstanding: 'allocations'
		});
		expect(fieldErrorCopy((owed as ValidationError).fields.allocations!)).toContain('still owes');
	});
});

describe('reorder suggestions', () => {
	const sample = () => ({
		items: [
			{
				kind: 'product',
				item_id: U(7),
				name: 'Paracip 500',
				on_hand: 40,
				reorder_level: 100,
				on_order: 20,
				suggested_qty: 40,
				last_supplier_id: U(8),
				last_supplier_name: 'Zenith Remedies',
				last_rate_paise: 1250,
				last_received_on: '2026-11-02'
			},
			{
				kind: 'material',
				item_id: U(9),
				name: 'Carton 10x10',
				on_hand: 0,
				reorder_level: 500,
				on_order: 0,
				suggested_qty: 500
			}
		]
	});

	it('reads Go’s list (no cursor, no paging) and parses it against the contract', async () => {
		const f = vi.fn().mockResolvedValue(json(sample()));
		vi.stubGlobal('fetch', f);
		const items = await reorderSuggestions();
		expect(new URL(String(f.mock.calls[0]![0]), 'http://x').pathname).toBe(
			'/api/v1/purchase/reorder-suggestions'
		);
		expect(items.map((i) => i.name)).toEqual(['Paracip 500', 'Carton 10x10']);
	});

	it('the schema is the contract: a body made from the generated response parses', () => {
		const endpoint = endpoints.find((e) => e.path === '/api/v1/purchase/reorder-suggestions');
		expect(endpoint).toBeDefined();
		const body = fake(endpoint!.response as never, undefined, { seed: 'reorder-suggestions' });
		expect(reorderSchema.safeParse(body).success).toBe(true);
	});

	it('a row says what is short and how much to buy; a line starts at the last rate', () => {
		const [product, material] = reorderSchema.parse(sample()).items;
		expect(reorderRow(product!)).toMatchObject({
			id: U(7),
			title: 'Paracip 500',
			meta: 'Medicine',
			badge: { label: 'Buy 40', variant: 'warning' }
		});
		expect(reorderRow(product!).sub).toContain('20 on order');
		expect(reorderRow(material!).sub).not.toContain('on order');
		expect(reorderRow(material!).meta).toBe('Packing material');
		expect(reorderLineForm(product!)).toEqual({
			kind: 'product',
			item_id: U(7),
			label: 'Paracip 500',
			ordered_qty: 40,
			free_qty: 0,
			rate_rupees: 12.5
		});
		// no purchase yet: the rate is typed, and the quantity is at least one
		expect(reorderLineForm({ ...material!, suggested_qty: 0 })).toMatchObject({
			ordered_qty: 1,
			rate_rupees: 0
		});
	});

	it('is a section of the app with no filters and no search', () => {
		expect(SECTIONS.map((s) => s.id)).toContain('reorder');
		expect(SECTION_FILTERS.reorder).toEqual([]);
		expect(SECTION_SEARCH.reorder).toBeUndefined();
	});
});

describe('purchase list search (q)', () => {
	it('is asked on the six lists Go searches, from two characters, never on the others', () => {
		for (const s of ['orders', 'receipts', 'bills', 'returns', 'suppliers', 'job-work'] as const)
			expect(searchToQuery(s, '  PO-12 '), s).toEqual({ q: 'PO-12' });
		for (const s of ['payables', 'payments', 'materials', 'reorder'] as const)
			expect(searchToQuery(s, 'zenith'), s).toEqual({});
		// one character is shorter than Go takes: the list shows everyone instead of a 400
		expect(searchToQuery('orders', 'z')).toEqual({ q: undefined });
	});

	it('has the three 400 lines in words', () => {
		expect(codeCopy('search_query_too_short')).toContain('2 characters');
		expect(codeCopy('search_query_too_long')).toContain('100');
		expect(codeCopy('search_too_broad')).toContain('Type more');
	});
});

describe('GST slabs', () => {
	it('a material offers the four slabs and sends the chosen one in basis points', () => {
		expect(materialFormInitial().gst_rate_slab).toBe('1800');
		expect(
			materialFormSchema.safeParse({
				...materialFormInitial(),
				name: 'Carton',
				gst_rate_slab: '1200'
			}).success
		).toBe(false);
		for (const slab of ['0', '500', '1800', '4000'] as const) {
			const f = materialFormSchema.parse({
				...materialFormInitial(),
				name: 'Carton',
				gst_rate_slab: slab
			});
			expect(toMaterialBody(f).gst_rate_bps).toBe(Number(slab));
		}
	});

	it('a material read back shows its own slab', () => {
		const m = fakePurchaseMaterial({ gst_rate_bps: 500 });
		expect(materialFormInitial(m).gst_rate_slab).toBe('500');
	});

	it('says a rate outside the slabs, and a record that misses a field, on its field', () => {
		expect(fieldErrorCopy('not_a_gst_slab')).toContain('0%, 5%, 18% or 40%');
		expect(fieldErrorCopy('missing_field')).toContain('missing a field');
		expect(codeCopy('not_a_gst_slab')).toContain('18%');
		expect(codeCopy('missing_field')).toContain('missing a field');
	});
});

describe('the lines of a bill a short note names', () => {
	it('are numbered from 1 in the bill’s own order, with what each says', () => {
		const made = fakePurchaseBill();
		const [one, two] = made.lines;
		const bill = {
			...made,
			lines: [
				{ ...one!, description: 'Paracip 500', qty: 100, rate_paise: 1250 },
				{ ...(two ?? one!), description: 'Carton', qty: 10, rate_paise: 3000 }
			]
		};
		const [first, second] = billLineChoices(bill);
		expect(first).toMatchObject({ value: '1', qty: 100, ratePaise: 1250 });
		expect(first!.label).toContain('Paracip 500');
		expect(second).toMatchObject({ value: '2', qty: 10 });
	});
});

describe('a goods receipt of rejected units only', () => {
	it('is nothing to bill: no bill can be entered against it', () => {
		expect(billingTone('nothing_to_bill')).toEqual({
			label: 'Nothing to bill',
			variant: 'neutral'
		});
		expect(canBillReceipt('nothing_to_bill')).toBe(false);
		expect(canBillReceipt('billed')).toBe(false);
		expect(canBillReceipt('unbilled')).toBe(true);
		expect(canBillReceipt('part_billed')).toBe(true);
	});
});

describe('the copy of the new codes', () => {
	it('names the receipt that already holds a delivery', () => {
		const err = answer(409, { error: 'duplicate_receipt', existing_number: 'GRN-0007' });
		expect(err.message).toContain('GRN-0007');
		expect(describeError(err)).toContain('GRN-0007');
	});

	it('says what the lines come to and the allowance on a bill that does not match its total', () => {
		const err = answer(422, {
			error: 'invoice_total_mismatch',
			invoice_total_paise: 100000,
			computed_total_paise: 101500,
			tolerance_paise: 100
		});
		expect(err.copyValues).toEqual({ computed: '₹1,015.00', tolerance: '₹1.00' });
		expect(err.message).toContain('₹1,015.00');
		expect(err.message).toContain('₹1.00');
	});

	it('has a line for every code a purchase write can answer', () => {
		for (const code of [
			'own_bill',
			'batch_conflict',
			'invalid_batch',
			'batch_not_from_supplier',
			'bill_line_required',
			'credit_note_recorded',
			'receipt_mismatch',
			'period_too_large',
			'exceeds_on_account',
			'date_in_future'
		])
			expect(codeCopy(code), code).toBeTruthy();
	});

	it('puts the codes of a field on that field, as a catalogue line', () => {
		const lands = (code: string, field: string, key: string) => {
			const out = onField(answer(422, { error: code }), { [code]: field });
			expect(out, code).toBeInstanceOf(ValidationError);
			expect((out as ValidationError).fields, code).toEqual({ [field]: key });
			expect(fieldErrorCopy(key), code).not.toBe(fieldErrorCopy('nope.not.a.key'));
		};
		lands('invalid_batch', 'lines', 'form.errors.invalidBatch');
		lands('batch_not_from_supplier', 'lines', 'form.errors.batchNotFromSupplier');
		lands('bill_line_required', 'lines', 'form.errors.billLineRequired');
		lands('credit_note_recorded', 'supplier_credit_ref', 'form.errors.creditNoteRecorded');
		lands('date_in_future', 'received_on', 'form.errors.dateInFuture');
	});

	it('reads a date after today named in `errors{<field>}` as the same line', () => {
		expect(fieldErrorCopy('date_in_future')).toContain('after today');
	});
});
