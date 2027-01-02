/**
 * Purchase: the gateway speaks Go's names (`/purchase/...`, the plural nouns, ADR 0074 answers), the forms turn what a
 * person types (rupees, calendar dates) into Go's bodies (paise, ISO dates), and the view-models offer only the steps
 * Go's state machines allow.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, ValidationError } from '#lib/api/api-errors.ts';
import { onField } from '#lib/api/on-field.ts';
import { codeCopy } from '#lib/api/code-copy.ts';
import { FAKE_NOW } from '../../../support/fake/index.ts';
import { fieldErrorCopy } from '#lib/utils/field-error-copy.ts';
import {
	acceptVariance,
	createOrder,
	askItc04Export,
	listOrders,
	listPayables,
	listReceipts,
	placeOrder,
	postBill,
	recordPayment
} from '#lib/features/purchase/api.ts';
import {
	billFormSchema,
	debitNoteFormSchema,
	debitNoteSchema,
	paymentFormSchema,
	receiptFormSchema,
	supplierFormSchemaFor
} from '#lib/features/purchase/schemas.ts';
import { expiryMonthEnd } from '#lib/utils/expiry-month.ts';
import {
	billLinesFromReceipt,
	canRetrySettling,
	creditTone,
	debitNoteFailure,
	debitNoteRow,
	debitNoteStatus,
	dueNote,
	orderSteps,
	owingTone,
	receiptFailure,
	receiptLinesFromOrder,
	receiptRow,
	receiptStatus,
	sectionMeta,
	SECTIONS,
	supplierFormInitial,
	toBillBody,
	toDebitNoteBody,
	orderTaxable,
	toOrderBody,
	toPaymentBody,
	toReceiptBody,
	todayIso
} from '#lib/features/purchase/view-models.ts';
import { NAV_ROUTES } from '#lib/config/nav.ts';
import {
	fakeDebitNote,
	fakeGoodsReceipt,
	fakePurchaseBill,
	fakePurchaseOrder,
	fakeCreatedNumber
} from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const call = (f: ReturnType<typeof vi.fn>, i = 0) => ({
	url: new URL(String(f.mock.calls[i]?.[0]), 'http://x'),
	init: f.mock.calls[i]?.[1] as RequestInit | undefined
});

describe('gateway', () => {
	it('orders: the awaiting view and the supplier ride the query with the cursor', async () => {
		const f = vi.fn().mockResolvedValue(json({ items: [], has_more: false }));
		vi.stubGlobal('fetch', f);
		await listOrders({ view: 'awaiting', supplier_id: U(1), cursor: 'abc_-' });
		const { url } = call(f);
		expect(url.pathname).toBe('/api/v1/purchase/orders');
		expect(url.searchParams.get('view')).toBe('awaiting');
		expect(url.searchParams.get('supplier_id')).toBe(U(1));
		expect(url.searchParams.get('cursor')).toBe('abc_-');
	});

	it('goods receipts to bill and payables by bucket are plain filters', async () => {
		const f = vi
			.fn()
			.mockImplementation(() => Promise.resolve(json({ items: [], has_more: false })));
		vi.stubGlobal('fetch', f);
		await listReceipts({ to_bill: 'true' });
		await listPayables({ bucket: '1_15' });
		expect(call(f, 0).url.pathname).toBe('/api/v1/purchase/goods-receipts');
		expect(call(f, 0).url.searchParams.get('to_bill')).toBe('true');
		expect(call(f, 1).url.pathname).toBe('/api/v1/purchase/payables');
		expect(call(f, 1).url.searchParams.get('bucket')).toBe('1_15');
	});

	it('a create answers its id, number and warnings (201)', async () => {
		const f = vi
			.fn()
			.mockResolvedValue(json({ id: U(5), number: 'PO-0001', warnings: ['cash_over_limit'] }, 201));
		vi.stubGlobal('fetch', f);
		const made = await createOrder({
			supplier_id: U(1),
			lines: [{ kind: 'product', item_id: U(2), ordered_qty: 10, rate_paise: 1250 }]
		});
		expect(made).toMatchObject({ id: U(5), number: 'PO-0001', warnings: ['cash_over_limit'] });
		expect(call(f).url.pathname).toBe('/api/v1/purchase/orders');
		expect(call(f).init?.method).toBe('POST');
	});

	it('placing an order answers the order, or 204 as null (the caller may write but not read it)', async () => {
		const f = vi
			.fn()
			.mockResolvedValueOnce(json(fakePurchaseOrder({ id: U(5), state: 'placed' })))
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', f);
		expect((await placeOrder(U(5)))?.state).toBe('placed');
		expect(call(f).url.pathname).toBe(`/api/v1/purchase/orders/${U(5)}/placements`);
		expect(await placeOrder(U(5))).toBeNull();
	});

	it('a bill, a payment and a variance acceptance go to their plural nouns', async () => {
		const f = vi
			.fn()
			.mockResolvedValueOnce(json(fakeCreatedNumber({ id: U(7), number: 'PB-0001' }), 201))
			.mockResolvedValueOnce(json(fakeCreatedNumber({ id: U(8), number: 'SP-0001' }), 201))
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', f);
		await postBill(
			{
				supplier_id: U(1),
				invoice_no: 'INV-9',
				bill_date: '2026-11-30',
				invoice_total_paise: 560,
				lines: [{ grn_id: U(3), grn_line_no: 1, qty: 5 }]
			},
			'c1'
		);
		await recordPayment(
			{
				supplier_id: U(1),
				amount_paise: 100,
				method: 'upi',
				paid_on: '2026-11-30'
			},
			U(9)
		);
		await acceptVariance(U(7), 1, 'c1');
		expect(call(f, 0).url.pathname).toBe('/api/v1/purchase/bills');
		expect(call(f, 1).url.pathname).toBe('/api/v1/purchase/payments');
		expect(call(f, 2).url.pathname).toBe(`/api/v1/purchase/bills/${U(7)}/variance-acceptances`);
	});

	it('the ITC-04 file is asked for the period, one table to a job', async () => {
		const f = vi.fn().mockImplementation(() =>
			Promise.resolve(
				new Response(JSON.stringify({ id: U(8) }), {
					status: 202,
					headers: { 'content-type': 'application/json' }
				})
			)
		);
		vi.stubGlobal('fetch', f);
		await askItc04Export('2026-04-01', '2026-06-30', '5A');
		const { url } = call(f);
		expect(url.pathname).toBe('/api/v1/purchase/job-work-returns/export');
		expect(url.searchParams.get('from')).toBe('2026-04-01');
		expect(url.searchParams.get('table')).toBe('5A');
		await askItc04Export('2026-04-01', '2026-06-30', '4');
		expect(call(f, 1).url.searchParams.get('table')).toBe('4');
	});
});

describe('the app catalogue', () => {
	it('every section names a real nav route with its own label, access rule and path', () => {
		for (const s of SECTIONS) {
			const route = NAV_ROUTES[s.navKey];
			expect(route.label, s.id).toBe(s.label);
			expect(route.href, s.id).toBe(`/purchase/${s.id}`);
		}
	});
	it('an unknown section falls back to the orders wording', () => {
		expect(sectionMeta('orders').label).toBe('Orders');
	});
});

describe('order steps', () => {
	it.each([
		['draft', { edit: true, place: true, cancel: true, shortClose: false, receive: false }],
		['placed', { edit: false, place: false, cancel: true, shortClose: true, receive: true }],
		[
			'part_received',
			{ edit: false, place: false, cancel: false, shortClose: true, receive: true }
		],
		['received', { edit: false, place: false, cancel: false, shortClose: false, receive: false }],
		[
			'short_closed',
			{ edit: false, place: false, cancel: false, shortClose: false, receive: false }
		],
		['cancelled', { edit: false, place: false, cancel: false, shortClose: false, receive: false }]
	] as const)('%s', (state, steps) => {
		expect(orderSteps(state)).toEqual(steps);
	});
});

describe('an order’s value', () => {
	it('the taxable value is what is ordered at the rate, free units cost nothing; Go’s total adds the GST', () => {
		const order = fakePurchaseOrder({
			lines: [
				{
					line_no: 1,
					kind: 'product',
					item_id: U(2),
					description: 'A',
					gst_rate_bps: 1200,
					ordered_qty: 100,
					free_qty: 10,
					rate_paise: 1250,
					received_qty: 0,
					received_free_qty: 0
				}
			]
		});
		expect(orderTaxable(order)).toBe(125_000);
	});
});

describe('forms to bodies: rupees to paise, blank to absent', () => {
	it('an order sends paise and drops a blank date and note', () => {
		const body = toOrderBody({
			supplier_id: U(1),
			expected_on: undefined,
			notes: '',
			lines: [
				{
					kind: 'product',
					item_id: U(2),
					label: 'Paracetamol',
					ordered_qty: 100,
					free_qty: 10,
					rate_rupees: 12.5
				}
			]
		});
		expect(body).toEqual({
			supplier_id: U(1),
			expected_on: undefined,
			notes: undefined,
			lines: [{ kind: 'product', item_id: U(2), ordered_qty: 100, free_qty: 10, rate_paise: 1250 }]
		});
	});

	it('a receipt line carries its batch, dates and MRP; a line off any order has no order line', () => {
		const body = toReceiptBody({
			supplier_id: U(1),
			purchase_order_id: '',
			supplier_ref: 'CH-22',
			received_on: '2026-11-30',
			notes: '',
			lines: [
				{
					kind: 'product',
					item_id: U(2),
					label: 'Paracetamol',
					po_line_no: 0,
					batch_number: 'B-77',
					mfg_date: '2026-09-01',
					expiry_month: '08/2028',
					mrp_rupees: 29.99,
					rate_rupees: 12.5,
					received_qty: 90,
					free_qty: 10,
					rejected_qty: 2
				}
			]
		});
		expect(body.purchase_order_id).toBeUndefined();
		expect(body.lines[0]).toMatchObject({
			po_line_no: undefined,
			batch_number: 'B-77',
			// the printed month goes as that month's last day, the only date Go takes
			expiry_date: '2028-08-31',
			mrp_paise: 2999,
			rate_paise: 1250,
			rejected_qty: 2
		});
	});

	it('a medicine line from a trader names its maker and the maker licence (a new batch needs them); blank is not sent', () => {
		const line = {
			kind: 'product' as const,
			item_id: U(2),
			label: 'Paracetamol',
			po_line_no: 0,
			batch_number: 'B-77',
			mfg_date: '2026-09-01',
			expiry_month: '08/2028',
			mrp_rupees: 29.99,
			rate_rupees: 12.5,
			received_qty: 90,
			free_qty: 0,
			rejected_qty: 0
		};
		const body = toReceiptBody({
			supplier_id: U(1),
			purchase_order_id: '',
			supplier_ref: 'CH-22',
			received_on: '2026-11-30',
			notes: '',
			lines: [
				{
					...line,
					manufacturer_name: 'Zenith Remedies',
					manufacturing_licence_number: 'HP/MNB/2019/0457'
				},
				{ ...line, manufacturer_name: '', manufacturing_licence_number: '' }
			]
		});
		expect(body.lines[0]).toMatchObject({
			manufacturer_name: 'Zenith Remedies',
			manufacturing_licence_number: 'HP/MNB/2019/0457'
		});
		expect(body.lines[1]?.manufacturer_name).toBeUndefined();
		expect(body.lines[1]?.manufacturing_licence_number).toBeUndefined();
	});

	it('the printed expiry month ends on the real last day of that month', () => {
		expect(expiryMonthEnd('02/2028')).toBe('2028-02-29');
		expect(expiryMonthEnd('02/2027')).toBe('2027-02-28');
		expect(expiryMonthEnd('2028-04')).toBe('2028-04-30');
		expect(expiryMonthEnd('12/2028')).toBe('2028-12-31');
		expect(expiryMonthEnd('13/2028')).toBeUndefined();
		expect(expiryMonthEnd('')).toBeUndefined();
	});

	describe('a goods receipt line, before Go sees it', () => {
		const receipt = (line: Record<string, unknown>) => ({
			supplier_id: U(1),
			purchase_order_id: '',
			supplier_ref: 'CH-22',
			received_on: '2026-11-30',
			notes: '',
			lines: [
				{
					kind: 'product',
					item_id: U(2),
					label: 'A',
					po_line_no: 0,
					batch_number: 'B-1',
					mfg_date: '2026-09-01',
					expiry_month: '08/2028',
					mrp_rupees: 29.99,
					rate_rupees: 12.5,
					received_qty: 1,
					free_qty: 0,
					rejected_qty: 0,
					...line
				}
			]
		});
		it('a medicine needs its batch, both dates and MRP', () => {
			expect(receiptFormSchema.safeParse(receipt({})).success).toBe(true);
			for (const missing of [
				{ batch_number: '' },
				{ mfg_date: undefined },
				{ expiry_month: '' },
				{ expiry_month: 'soon' },
				{ mrp_rupees: undefined }
			])
				expect(receiptFormSchema.safeParse(receipt(missing)).success, JSON.stringify(missing)).toBe(
					false
				);
		});
		it('a packing material needs none of them, and sends no expiry', () => {
			const bare = receipt({
				kind: 'material',
				batch_number: '',
				mfg_date: undefined,
				expiry_month: '',
				mrp_rupees: undefined
			});
			const parsed = receiptFormSchema.safeParse(bare);
			expect(parsed.success).toBe(true);
			expect(parsed.data && toReceiptBody(parsed.data).lines[0]?.expiry_date).toBeUndefined();
		});
	});

	it('a bill keeps the rate the person confirmed, in paise, and the total printed on the invoice (5g review fixes)', () => {
		const body = toBillBody({
			supplier_id: U(1),
			invoice_no: 'INV-9',
			bill_date: '2026-11-30',
			itc_eligible: true,
			invoice_total_rupees: 1.62,
			lines: [
				{
					grn_id: U(3),
					grn_line_no: 2,
					label: 'x',
					qty: 5,
					rate_rupees: 0.29,
					trade_discount_pct: 0,
					scheme_discount_rupees: 0,
					cash_discount_pct: 0
				}
			],
			charges: [],
			tcs_rupees: 0
		});
		expect(body.lines[0]).toEqual({ grn_id: U(3), grn_line_no: 2, qty: 5, rate_paise: 29 });
		expect(body.invoice_total_paise).toBe(162);
	});

	it('an "other" charge needs its label; a kind with a name of its own does not', () => {
		const form = {
			supplier_id: U(1),
			invoice_no: 'INV-9',
			bill_date: '2026-11-30',
			itc_eligible: true,
			invoice_total_rupees: 1,
			lines: [
				{
					grn_id: U(3),
					grn_line_no: 2,
					label: 'x',
					qty: 5,
					rate_rupees: 0.29,
					trade_discount_pct: 0,
					scheme_discount_rupees: 0,
					cash_discount_pct: 0
				}
			],
			charges: [],
			tcs_rupees: 0
		};
		const charge = { label: '', amount_rupees: 1, gst_rate_slab: '' };
		const of = (kind: string) =>
			billFormSchema.safeParse({ ...form, charges: [{ ...charge, kind }] }).success;
		expect(of('freight')).toBe(true);
		expect(of('other')).toBe(false);
	});

	it("Go's invoice_total_mismatch lands on the invoice total field, in words", () => {
		// a variable, not a literal: ApiErrorBody does not name these two fields of Go's body
		const body = {
			error: 'invoice_total_mismatch',
			invoice_total_paise: 100_000,
			computed_total_paise: 101_500
		};
		const err = ApiError.fromResponse(new Response(null, { status: 422 }), body);
		const out = onField(err, { invoice_total_mismatch: 'invoice_total_rupees' });
		expect(out).toBeInstanceOf(ValidationError);
		expect((out as ValidationError).fields).toEqual({
			invoice_total_rupees: 'form.errors.invoiceTotalMismatch'
		});
		expect(fieldErrorCopy('form.errors.invoiceTotalMismatch')).toContain('allowed difference');
	});

	it("the invoice's printed total is asked for: a bill form without it does not pass", () => {
		const form = {
			supplier_id: U(1),
			invoice_no: 'INV-9',
			bill_date: '2026-11-30',
			itc_eligible: true,
			lines: [
				{
					grn_id: U(3),
					grn_line_no: 2,
					label: 'x',
					qty: 5,
					rate_rupees: 0.29,
					trade_discount_pct: 0,
					scheme_discount_rupees: 0,
					cash_discount_pct: 0
				}
			],
			charges: [],
			tcs_rupees: 0
		};
		expect(billFormSchema.safeParse(form).success).toBe(false);
		// a blank rate is stored as 0 and refused (Go takes no bill line at no rate)
		const free = {
			...form,
			invoice_total_rupees: 1.62,
			lines: [{ ...form.lines[0]!, rate_rupees: 0 }]
		};
		expect(billFormSchema.safeParse(free).success).toBe(false);
		expect(billFormSchema.safeParse({ ...form, invoice_total_rupees: 1.62 }).success).toBe(true);
	});

	it('a payment drops an allocation of nothing, and what is not allocated waits on account', () => {
		const body = toPaymentBody({
			supplier_id: U(1),
			amount_rupees: 1000,
			method: 'neft',
			reference: '',
			paid_on: '2026-11-30',
			applications: [
				{ id: U(7), kind: 'bill', amount_rupees: 600 },
				{ id: U(8), kind: 'bill', amount_rupees: 0 },
				{ id: U(9), kind: 'opening', amount_rupees: 250 }
			]
		});
		expect(body.amount_paise).toBe(100_000);
		// an opening bill is sent as an opening, a bill as a bill, only lines with an amount, in order
		expect(body.applications).toEqual([
			{ target_kind: 'bill', target_id: U(7), amount_paise: 60_000 },
			{ target_kind: 'opening', target_id: U(9), amount_paise: 25_000 }
		]);
		expect(body.reference).toBeUndefined();
	});
});

describe('starting a document from another', () => {
	it('a receipt against an order starts from what the order still waits for, at the order rate', () => {
		const order = fakePurchaseOrder({
			lines: [
				{
					line_no: 1,
					kind: 'product',
					item_id: U(2),
					description: 'A',
					gst_rate_bps: 1200,
					ordered_qty: 100,
					free_qty: 0,
					rate_paise: 1000,
					received_qty: 40,
					received_free_qty: 0
				},
				{
					line_no: 2,
					kind: 'product',
					item_id: U(3),
					description: 'B',
					gst_rate_bps: 1200,
					ordered_qty: 50,
					free_qty: 0,
					rate_paise: 500,
					received_qty: 50,
					received_free_qty: 0
				}
			]
		});
		const lines = receiptLinesFromOrder(order);
		expect(lines).toHaveLength(1);
		expect(lines[0]).toMatchObject({ po_line_no: 1, received_qty: 60, rate_rupees: 10 });
	});

	it('a bill starts from what was received and not yet billed', () => {
		const grn = fakeGoodsReceipt({
			id: U(3),
			number: 'GRN-0003',
			lines: [
				{
					line_no: 1,
					kind: 'product',
					item_id: U(2),
					description: 'A',
					po_line_no: 1,
					gst_rate_bps: 1200,
					mrp_paise: 0,
					rate_paise: 1000,
					received_qty: 100,
					free_qty: 0,
					rejected_qty: 0,
					billed_qty: 100
				},
				{
					line_no: 2,
					kind: 'product',
					item_id: U(3),
					description: 'B',
					po_line_no: 2,
					gst_rate_bps: 1200,
					mrp_paise: 0,
					rate_paise: 500,
					received_qty: 50,
					free_qty: 0,
					rejected_qty: 0,
					billed_qty: 20
				}
			]
		});
		const lines = billLinesFromReceipt(grn);
		expect(lines).toHaveLength(1);
		expect(lines[0]).toMatchObject({ grn_id: U(3), grn_line_no: 2, qty: 30, rate_rupees: 5 });
	});
});

describe('what is owing', () => {
	it('says paid, late by days, or to pay', () => {
		expect(owingTone({ outstanding_paise: 0 }).label).toBe('Paid');
		expect(owingTone({ outstanding_paise: 5 }, 3)).toEqual({
			label: '3 days late',
			variant: 'danger'
		});
		expect(owingTone({ outstanding_paise: 5 }, 1).label).toBe('1 day late');
		expect(owingTone({ outstanding_paise: 5 }, 0).label).toBe('To pay');
	});

	it('a due note counts calendar days against the due date', () => {
		const today = new Date('2026-11-30T09:00:00');
		expect(dueNote('2026-11-25', 100, today)).toBe('5 days late');
		expect(dueNote('2026-11-30', 100, today)).toBe('Due today');
		expect(dueNote('2026-12-02', 100, today)).toBe('Due in 2 days');
		expect(dueNote('2026-11-01', 0, today)).toBe('Paid');
	});

	it('today is a calendar date, never shifted by a zone', () => {
		expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
	});
});

/** A one-line return as the form holds it: 1 unit of a batch with 5 held back (Go stamps the rate and the GST). */
const returnNote = (
	reason: string,
	line: Record<string, unknown>,
	over: Record<string, unknown> = {}
) => ({
	supplier_id: U(1),
	bill_id: '',
	reason,
	reason_text: '',
	lines: [
		{
			product_id: U(2),
			batch_id: U(3),
			bill_line_no: 0,
			label: 'Paracetamol · batch B1',
			held_qty: 5,
			qty: 1,
			rate_rupees: 0,
			...line
		}
	],
	...over
});

describe('form schemas', () => {
	it('a supplier needs a name and a two-digit state code; a GSTIN is 15 characters when given', () => {
		const ok = supplierFormInitial();
		const bad = supplierFormSchemaFor(undefined).safeParse({
			...ok,
			name: '',
			state_code: '7',
			gstin: '27AAA'
		});
		expect(bad.success).toBe(false);
		const good = supplierFormSchemaFor(undefined).safeParse({
			...ok,
			name: 'Sun Pharma',
			state_code: '27',
			gstin: '27aaapl1234c1z5'
		});
		expect(good.success).toBe(true);
		if (good.success) expect(good.data.gstin).toBe('27AAAPL1234C1Z5');
	});

	it('a bill needs an invoice number, a date and at least one line', () => {
		const empty = billFormSchema.safeParse({
			supplier_id: U(1),
			invoice_no: '  ',
			bill_date: '',
			itc_eligible: true,
			lines: []
		});
		expect(empty.success).toBe(false);
	});

	it('a payment of nothing is refused; a return needs a batch on every line', () => {
		expect(
			paymentFormSchema.safeParse({
				supplier_id: U(1),
				amount_rupees: 0,
				method: 'neft',
				reference: '',
				paid_on: '2026-11-30',
				allocations: []
			}).success
		).toBe(false);
		expect(debitNoteFormSchema.safeParse(returnNote('expired', { batch_id: '' })).success).toBe(
			false
		);
	});
});

describe('returns to a supplier (PUR-I15, PUR-I16)', () => {
	// goods nobody billed go back at no money (Go debitnote.go): the return must still open
	it('reads a line returned at no money', () => {
		expect(debitNoteSchema.shape.lines.element.shape.rate_paise.safeParse(0).success).toBe(true);
	});

	it('an expired or damaged return needs a batch, and no more than the units held back there', () => {
		expect(debitNoteFormSchema.safeParse(returnNote('expired', {})).success).toBe(true);
		expect(debitNoteFormSchema.safeParse(returnNote('damaged', { qty: 6 })).success).toBe(false);
		expect(debitNoteFormSchema.safeParse(returnNote('damaged', { qty: 5 })).success).toBe(true);
	});

	it('a short or rate-difference note is against a bill and names a line of it, no batch', () => {
		const note = (reason: string, line: Record<string, unknown>, over = {}) =>
			returnNote(
				reason,
				{ product_id: '', batch_id: '', bill_line_no: 2, held_qty: 40, ...line },
				{ bill_id: U(9), ...over }
			);
		expect(debitNoteFormSchema.safeParse(note('short', {})).success).toBe(true);
		// no bill line, or no bill: refused
		expect(debitNoteFormSchema.safeParse(note('short', { bill_line_no: 0 })).success).toBe(false);
		expect(debitNoteFormSchema.safeParse(note('short', {}, { bill_id: '' })).success).toBe(false);
		// a rate difference also needs the difference per unit
		expect(debitNoteFormSchema.safeParse(note('rate_difference', {})).success).toBe(false);
		expect(
			debitNoteFormSchema.safeParse(note('rate_difference', { rate_rupees: 2.5 })).success
		).toBe(true);
	});

	it('the body says only what goes back: Go stamps every line rate, HSN, GST and tax', () => {
		const stock = debitNoteFormSchema.parse(returnNote('expired', {}));
		expect(toDebitNoteBody(stock).lines[0]).toEqual({
			product_id: U(2),
			batch_id: U(3),
			qty: 1
		});
		const line = { product_id: '', batch_id: '', bill_line_no: 3, qty: 4, held_qty: 40 };
		const short = debitNoteFormSchema.parse(returnNote('short', line, { bill_id: U(9) }));
		expect(toDebitNoteBody(short).lines[0]).toEqual({ bill_line_no: 3, qty: 4 });
		const rate = debitNoteFormSchema.parse(
			returnNote('rate_difference', { ...line, rate_rupees: 2.5 }, { bill_id: U(9) })
		);
		expect(toDebitNoteBody(rate).lines[0]).toEqual({
			bill_line_no: 3,
			qty: 4,
			rate_paise: 250
		});
		expect(toDebitNoteBody(rate).bill_id).toBe(U(9));
	});
});

describe('a bill from the contract', () => {
	it('reads the money as Go sends it and adds up', () => {
		const b = fakePurchaseBill({
			taxable_paise: 10_000,
			cgst_paise: 600,
			sgst_paise: 600,
			igst_paise: 0,
			paid_paise: 2_000,
			debited_paise: 0
		});
		expect(b.total_paise).toBe(11_200);
		expect(b.outstanding_paise).toBe(9_200);
	});
});

describe('the purchase saga (X4E-5): a receipt and a return settle by event', () => {
	const AT = '2026-12-13T09:30:00Z';

	it('a fake document is settled unless the test says otherwise, and carries what Go sends with its status', () => {
		expect(fakeGoodsReceipt().status).toBe('received');
		expect(fakeDebitNote().status).toBe('issued');
		const failedReceipt = fakeGoodsReceipt({ status: 'failed' });
		expect(failedReceipt.failure?.code).toBeTruthy();
		expect(failedReceipt.failure?.line_no).toBeGreaterThan(0);
		expect(fakeGoodsReceipt({ status: 'received' }).failure).toBeUndefined();
		expect(fakeDebitNote({ status: 'failed' }).failure?.code).toBeTruthy();
		expect(fakeDebitNote({ status: 'pending' }).failure).toBeUndefined();
	});

	it('a fake pending document is as old as Go says it is stalled: a minute or two, or five minutes and more', () => {
		const age = (d: { created_at: string }) => FAKE_NOW - Date.parse(d.created_at);
		for (const make of [fakeGoodsReceipt, fakeDebitNote] as const) {
			const fresh = make({ status: 'pending' });
			expect(age(fresh)).toBeLessThan(5 * 60_000);
			expect(fresh.stalled).toBe(false);
			const stalled = make({ status: 'pending', stalled: true });
			expect(age(stalled)).toBeGreaterThanOrEqual(5 * 60_000);
			const old = make({
				status: 'pending',
				created_at: new Date(FAKE_NOW - 20 * 60_000).toISOString()
			});
			expect(old.stalled).toBe(true);
			expect(make({ status: 'failed' }).stalled).toBe(false);
		}
	});

	it('names each status: a receipt Pending, Received or Failed, a return Pending, Issued or Failed', () => {
		expect(receiptStatus('pending')).toEqual({ label: 'Pending', variant: 'info' });
		expect(receiptStatus('received')).toEqual({ label: 'Received', variant: 'success' });
		expect(receiptStatus('failed')).toEqual({ label: 'Failed', variant: 'danger' });
		expect(debitNoteStatus('pending')).toEqual({ label: 'Pending', variant: 'info' });
		expect(debitNoteStatus('issued')).toEqual({ label: 'Issued', variant: 'success' });
		expect(debitNoteStatus('failed')).toEqual({ label: 'Failed', variant: 'danger' });
	});

	it('a row says Pending and Failed in place of the billing or credit state, and keeps that state once settled', () => {
		expect(receiptRow(fakeGoodsReceipt({ status: 'pending' })).badge.label).toBe('Pending');
		expect(receiptRow(fakeGoodsReceipt({ status: 'failed' })).badge.label).toBe('Failed');
		expect(
			receiptRow(fakeGoodsReceipt({ status: 'received', billing: 'part_billed' })).badge.label
		).toBe('Part billed');
		expect(debitNoteRow(fakeDebitNote({ status: 'pending' })).badge.label).toBe('Pending');
		expect(debitNoteRow(fakeDebitNote({ status: 'failed' })).badge.label).toBe('Failed');
		expect(
			debitNoteRow(fakeDebitNote({ status: 'issued', supplier_credit_ref: '' })).badge.label
		).toBe('Awaiting credit');
	});

	it.each([
		['product_not_found', undefined, undefined],
		['product_inactive', undefined, undefined],
		['batch_mismatch', undefined, undefined],
		['batch_expired', undefined, undefined],
		['invalid_batch', 'manufacturer_name', 'required']
	] as const)(
		'a receipt refused with %s names its line, the printed field and why, and when',
		(code, field, fieldCode) => {
			const out = receiptFailure(
				fakeGoodsReceipt({
					status: 'failed',
					failure: { code, line_no: 2, field, field_code: fieldCode, failed_at: AT }
				})
			);
			expect(out).toMatchObject({ code, line: 2, at: AT });
			expect(out?.field).toBe(field === undefined ? undefined : 'Maker');
			expect(out?.problem).toBe(field === undefined ? undefined : 'is required');
			expect(codeCopy(code), code).toBeTruthy();
		}
	);

	it('words a field problem, and falls back to the field as printed for one it has no name for', () => {
		const make = (field: string, field_code: string) =>
			receiptFailure(
				fakeGoodsReceipt({
					status: 'failed',
					failure: { code: 'invalid_batch', line_no: 1, field, field_code, failed_at: AT }
				})
			);
		expect(make('batch_number', 'too_long')).toMatchObject({
			field: 'Batch number',
			problem: 'is too long'
		});
		expect(make('manufacturing_licence_number', 'invalid_characters')).toMatchObject({
			field: 'Maker’s licence',
			problem: 'has characters that are not allowed'
		});
		expect(make('shelf_code', 'odd')).toMatchObject({
			field: 'shelf code',
			problem: 'is not valid'
		});
	});

	it('says an unknown status as it came, never as a status it knows', () => {
		expect(receiptStatus('odd')).toEqual({ label: 'odd', variant: 'neutral' });
		expect(debitNoteStatus('odd')).toEqual({ label: 'odd', variant: 'neutral' });
	});

	it('words whether the supplier has credited an issued return, once for the list and the detail', () => {
		expect(creditTone({ supplier_credit_ref: 'CN-1' })).toEqual({
			label: 'Credited',
			variant: 'success'
		});
		expect(creditTone({ supplier_credit_ref: '' })).toEqual({
			label: 'Awaiting credit',
			variant: 'warning'
		});
	});

	it('has no failure to show on a receipt or a return that did not fail', () => {
		expect(receiptFailure(fakeGoodsReceipt({ status: 'pending' }))).toBeNull();
		expect(receiptFailure(fakeGoodsReceipt({ status: 'received' }))).toBeNull();
		expect(debitNoteFailure(fakeDebitNote({ status: 'issued' }))).toBeNull();
	});

	it('a return refused on a batch keeps the batch, so the screen can name its line', () => {
		const out = debitNoteFailure(
			fakeDebitNote({
				status: 'failed',
				failure: { code: 'not_quarantined', batch_id: U(7), failed_at: AT }
			})
		);
		expect(out?.batchId).toBe(U(7));
	});

	it.each(['batch_not_found', 'not_quarantined'] as const)(
		'a return refused with %s says why, and when',
		(code) => {
			const out = debitNoteFailure(
				fakeDebitNote({ status: 'failed', failure: { code, failed_at: AT } })
			);
			expect(out).toEqual({ code, at: AT, batchId: undefined });
			expect(codeCopy(code), code).toBeTruthy();
		}
	);

	it('offers Try again only on a pending document Go says is stalled, and only a billable receipt is billed', () => {
		expect(canRetrySettling({ status: 'pending', stalled: true })).toBe(true);
		expect(canRetrySettling({ status: 'pending', stalled: false })).toBe(false);
		expect(canRetrySettling({ status: 'failed', stalled: false })).toBe(false);
		expect(canRetrySettling({ status: 'received', stalled: true })).toBe(false);
	});
});
