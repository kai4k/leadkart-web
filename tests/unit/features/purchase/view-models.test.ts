import { formatDate } from '#lib/utils/format.ts';
/**
 * Purchase view-models: the tones a state wears, the one row shape every list shares, the filters a section offers, the
 * forms' starting values and their bodies for Go (paise, ISO dates, blanks left out), and the money steps (oldest bill
 * first, ageing bands that do not overlap).
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
	activeTone,
	ageingBands,
	billLinesFromReceipt,
	billTotals,
	billRow,
	billingTone,
	challanOutstanding,
	challanReceiptLines,
	challanRow,
	challanTone,
	debitNoteRow,
	dueNote,
	filterFields,
	filterUrlKeys,
	filtersToQuery,
	materialFormInitial,
	materialRow,
	orderLineOpen,
	orderLinesToForm,
	orderRow,
	orderTone,
	owingTone,
	payableRow,
	paymentFormInitial,
	paymentRow,
	receiptLinesFromOrder,
	receiptCancelView,
	receiptRow,
	reviewTone,
	supplierFilterKeys,
	supplierRow,
	taxText,
	toAdjustBody,
	toChallanBody,
	toChallanReceiptBody,
	toDebitNoteBody,
	toMaterialBody,
	toOrderBody,
	toPaymentBody,
	toReceiptBody,
	toSupplierBody,
	varianceNote,
	WARNING_COPY,
	LEDGER_LABEL,
	creditNoteTaxRows
} from '#lib/features/purchase/view-models.ts';
import {
	PurchaseChallanLine,
	PurchaseReceiptLine,
	PurchaseBillPage,
	PurchaseChallanPage,
	PurchaseDebitNotePage,
	PurchaseGoodsReceiptPage,
	PurchaseMaterialPage,
	PurchaseOrderPage,
	PurchasePayablePage,
	PurchasePaymentPage,
	PurchaseSupplierPage
} from '#lib/api/generated/index.ts';
import {
	fake,
	fakeChallan,
	fakeGoodsReceipt,
	fakePurchaseBill,
	fakePurchaseMaterial,
	fakePurchaseOrder,
	fakePurchaseSupplier
} from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('tones', () => {
	it('an order state is worded; an unknown one shows as sent, neutral', () => {
		expect(orderTone('part_received')).toEqual({ label: 'Part received', variant: 'warning' });
		expect(orderTone('short_closed').label).toBe('Closed short');
		expect(orderTone('mystery')).toEqual({ label: 'mystery', variant: 'neutral' });
	});
	it('billing, review, challan and active each have a wording', () => {
		expect(billingTone('unbilled').label).toBe('To bill');
		expect(billingTone('billed').variant).toBe('success');
		expect(billingTone('odd')).toEqual({ label: 'odd', variant: 'neutral' });
		expect(reviewTone('needs_review').label).toBe('Rate differs');
		expect(reviewTone('ok').label).toBe('Entered');
		expect(challanTone('closed').label).toBe('Closed');
		expect(challanTone('open').variant).toBe('warning');
		expect(activeTone(true).label).toBe('Active');
		expect(activeTone(false).label).toBe('Inactive');
	});
	it('what is owing: paid, late by days (singular at one), or still to pay', () => {
		expect(owingTone({ outstanding_paise: 0 })).toEqual({ label: 'Paid', variant: 'success' });
		expect(owingTone({ outstanding_paise: -5 }).label).toBe('Paid');
		expect(owingTone({ outstanding_paise: 100 }, 1)).toEqual({
			label: '1 day late',
			variant: 'danger'
		});
		expect(owingTone({ outstanding_paise: 100 }, 12).label).toBe('12 days late');
		expect(owingTone({ outstanding_paise: 100 }, 0).label).toBe('To pay');
		expect(owingTone({ outstanding_paise: 100 }).label).toBe('To pay');
	});
	it('every warning Go sends has words', () => {
		expect(WARNING_COPY.cash_over_limit).toContain('40A(3)');
		expect(WARNING_COPY.past_sellable_cutoff).toContain('expiry');
	});
});

describe('rows: one shape for every list', () => {
	/** One row of a page schema, with what the test cares about set. */
	const row = <S extends { shape: { items: { element: z.ZodType } } }>(
		page: S,
		over: Record<string, unknown> = {}
	) =>
		fake(page.shape.items.element, over, { lenient: true }) as z.output<
			S['shape']['items']['element']
		>;

	it('an order row says when it is expected, or that no date was promised', () => {
		const o = row(PurchaseOrderPage, {
			number: 'PO-7',
			supplier_name: 'Alpha',
			state: 'placed',
			expected_on: '2026-12-05',
			total_paise: 123456
		});
		const vm = orderRow(o);
		expect(vm.title).toBe('PO-7 · Alpha');
		expect(vm.sub).toMatch(/^Expected /);
		expect(vm.amount).toContain('1,234.56');
		expect(vm.badge.label).toBe('Placed');
		const bare = row(PurchaseOrderPage, { expected_on: undefined });
		expect(orderRow(bare).sub).toBe('No date promised');
	});

	it('a receipt row names the supplier reference or its absence', () => {
		const withRef = row(PurchaseGoodsReceiptPage, {
			status: 'received',
			supplier_ref: 'DC-1',
			billing: 'part_billed'
		});
		expect(receiptRow(withRef).sub).toBe('Their ref DC-1');
		expect(receiptRow(withRef).badge.label).toBe('Part billed');
		const without = row(PurchaseGoodsReceiptPage, { supplier_ref: '' });
		expect(receiptRow(without).sub).toBe('No supplier reference');
	});

	it('a bill row shows what is outstanding; a held bill wears the review tone over the owing one', () => {
		const owing = row(PurchaseBillPage, {
			review: 'ok',
			outstanding_paise: 5000,
			invoice_no: 'INV-1'
		});
		expect(billRow(owing).badge.label).toBe('To pay');
		expect(billRow(owing).sub).toContain('Invoice INV-1');
		const held = row(PurchaseBillPage, { review: 'needs_review', outstanding_paise: 5000 });
		expect(billRow(held).badge.label).toBe('Rate differs');
		const settled = row(PurchaseBillPage, { review: 'ok', outstanding_paise: 0 });
		expect(billRow(settled).badge.label).toBe('Paid');
	});

	it('a payables row of the old books is marked an opening, so it opens its own record', () => {
		expect(payableRow(row(PurchasePayablePage, { kind: 'opening_bill' })).opening).toBe(true);
		expect(payableRow(row(PurchasePayablePage, { kind: 'bill' })).opening).toBeUndefined();
	});

	it('a payable row counts the days late', () => {
		const late = row(PurchasePayablePage, { outstanding_paise: 900, days_past_due: 3 });
		expect(payableRow(late).badge).toEqual({ label: '3 days late', variant: 'danger' });
	});

	it('a payment row says what is on account, or that it is settled', () => {
		const onAccount = row(PurchasePaymentPage, {
			on_account_paise: 25000,
			cancelled_at: null,
			method: 'neft',
			reference: 'UTR9'
		});
		const vm = paymentRow(onAccount);
		expect(vm.badge.label).toContain('on account');
		expect(vm.badge.variant).toBe('info');
		expect(vm.sub).toContain('UTR9');
		const settled = row(PurchasePaymentPage, {
			on_account_paise: 0,
			cancelled_at: null,
			reference: ''
		});
		expect(paymentRow(settled).badge.label).toBe('Settled');
	});

	it('a return row is credited once the supplier gave a credit reference', () => {
		const credited = row(PurchaseDebitNotePage, {
			status: 'issued',
			reason: 'damaged',
			supplier_credit_ref: 'CN-3'
		});
		expect(debitNoteRow(credited).badge.label).toBe('Credited');
		expect(debitNoteRow(credited).sub).toBe('Damaged');
		expect(
			debitNoteRow({ ...credited, note_date: '2026-03-31', created_at: '2026-04-02T05:00:00Z' })
				.meta
		).toBe(formatDate('2026-03-31'));
		const waiting = row(PurchaseDebitNotePage, {
			status: 'issued',
			reason: 'expired',
			supplier_credit_ref: undefined
		});
		expect(debitNoteRow(waiting).badge.label).toBe('Awaiting credit');
	});

	it('a supplier row joins kind, GSTIN and phone; the terms are days or nothing', () => {
		const s = row(PurchaseSupplierPage, {
			name: 'Alpha Labs',
			kind: 'packing',
			gstin: '27AAAAA0000A1Z5',
			phone: '9876543210',
			payment_terms_days: 45,
			is_active: true
		});
		const vm = supplierRow(s);
		expect(vm.title).toBe('Alpha Labs');
		// one word for a kind everywhere: the form's, the list's, the detail's
		expect(vm.sub).toBe('Packing material supplier · 27AAAAA0000A1Z5 · 9876543210');
		expect(supplierRow({ ...s, kind: 'other' }).sub).toMatch(/^Other supplier · /);
		expect(vm.meta).toBe('45 days');
		expect(supplierRow({ ...s, payment_terms_days: 0 }).meta).toBe('');
		expect(supplierRow({ ...s, is_active: false }).badge.label).toBe('Inactive');
	});

	it('a material row: stock with Indian grouping, HSN, and Reorder only at or under the level', () => {
		const m = row(PurchaseMaterialPage, {
			name: 'Carton',
			unit: 'pcs',
			quantity_on_hand: 12500,
			hsn: '4819',
			reorder_level: 100,
			is_active: true
		});
		const vm = materialRow(m);
		expect(vm.sub).toBe('12,500 pcs in stock');
		expect(vm.meta).toBe('HSN 4819');
		expect(vm.badge.label).toBe('Active');
		expect(materialRow({ ...m, quantity_on_hand: 100 }).badge.label).toBe('Reorder');
		expect(materialRow({ ...m, quantity_on_hand: 5, reorder_level: 0 }).badge.label).toBe('Active');
		expect(materialRow({ ...m, hsn: undefined }).meta).toBe('');
		expect(materialRow({ ...m, is_active: false, quantity_on_hand: 0 }).badge.label).toBe(
			'Inactive'
		);
	});

	it('a challan row carries its value and state', () => {
		const c = row(PurchaseChallanPage, {
			number: 'JW-2',
			job_worker_name: 'Beta',
			state: 'closed',
			value_paise: 5000
		});
		const vm = challanRow(c);
		expect(vm.title).toBe('JW-2 · Beta');
		expect(vm.badge.label).toBe('Closed');
		expect(vm.amount).toContain('50.00');
	});
});

describe('filters', () => {
	const suppliers = [
		{ id: U(1), name: 'Alpha' },
		{ id: U(2), name: 'Beta' }
	];
	it('a flag filter is a boolean field, a supplier filter offers the company suppliers, the rest their own options', () => {
		const fields = filterFields('job-work', suppliers);
		expect(fields.find((f) => f.key === 'open')).toMatchObject({ type: 'boolean' });
		const worker = fields.find((f) => f.key === 'job_worker_id');
		expect(worker).toMatchObject({ type: 'select' });
		expect(worker && 'options' in worker && worker.options).toEqual([
			{ value: U(1), label: 'Alpha' },
			{ value: U(2), label: 'Beta' }
		]);
		const status = filterFields('suppliers', suppliers).find((f) => f.key === 'active');
		expect(status && 'options' in status && status.options?.length).toBeGreaterThan(0);
	});
	it('the keys that name a supplier are known so a URL id can be checked', () => {
		expect(supplierFilterKeys('job-work')).toEqual(['job_worker_id']);
		expect(supplierFilterKeys('materials')).toEqual([]);
	});
	it('a day range is one field and sends both of its days (PBI-16)', () => {
		for (const [section, key] of [
			['orders', 'date'],
			['receipts', 'date'],
			['bills', 'bill']
		] as const) {
			expect(filterFields(section, []).find((f) => f.key === key)).toMatchObject({
				type: 'date-range'
			});
			const days = { [`${key}_from`]: '2026-04-01', [`${key}_to`]: '2026-04-30' };
			expect(filtersToQuery(section, days)).toMatchObject(days);
			expect(filterUrlKeys(section).map((k) => k.key)).toEqual(
				expect.arrayContaining(Object.keys(days))
			);
		}
	});
	it('sends the status and return-due filters Go takes (BFF 5bo)', () => {
		expect(filtersToQuery('receipts', { status: 'failed' })).toMatchObject({ status: 'failed' });
		expect(filtersToQuery('bills', { status: 'cancelled' })).toMatchObject({ status: 'cancelled' });
		expect(filtersToQuery('job-work', { return_due: 'overdue' })).toMatchObject({
			return_due: 'overdue'
		});
	});

	it('the query keeps only the section keys, and an empty value is not sent', () => {
		// "Complete your data" opens the active suppliers missing a licence their kind needs
		expect(
			filtersToQuery('suppliers', { missing: 'drug_licence', active: 'active' })
		).toMatchObject({
			missing: 'drug_licence',
			active: 'active'
		});
		// lane OA: "Complete your data" opens the opening bills without their number
		expect(filtersToQuery('payables', { missing: 'bill_number' })).toMatchObject({
			missing: 'bill_number'
		});
		// lane LN: a supplier without a state
		expect(filterFields('suppliers', []).find((f) => f.key === 'missing')).toMatchObject({
			options: expect.arrayContaining([{ value: 'state', label: 'No state' }])
		});
		expect(filterFields('payables', []).find((f) => f.key === 'missing')).toMatchObject({
			options: [{ value: 'bill_number', label: 'No bill number' }]
		});
		expect(filtersToQuery('job-work', { open: 'true', job_worker_id: '', other: 'x' })).toEqual({
			open: 'true',
			job_worker_id: undefined
		});
	});
});

describe('order and receipt lines', () => {
	const makeOrder = () =>
		fakePurchaseOrder({
			lines: [
				{
					line_no: 1,
					kind: 'product',
					item_id: U(3),
					description: 'Syrup',
					gst_rate_bps: 1200,
					ordered_qty: 100,
					free_qty: 10,
					rate_paise: 1250,
					received_qty: 40,
					received_free_qty: 0
				},
				{
					line_no: 2,
					kind: 'material',
					item_id: U(4),
					description: 'Carton',
					gst_rate_bps: 1800,
					ordered_qty: 50,
					free_qty: 0,
					rate_paise: 200,
					received_qty: 50,
					received_free_qty: 0
				}
			],
			total_paise: 140000
		});

	it('what an order still waits for never goes below zero', () => {
		expect(orderLineOpen({ ordered_qty: 10, received_qty: 4 })).toBe(6);
		expect(orderLineOpen({ ordered_qty: 10, received_qty: 14 })).toBe(0);
	});
	it('the order back into the editor turns paise into rupees', () => {
		const lines = orderLinesToForm(makeOrder());
		expect(lines).toHaveLength(2);
		expect(lines[0]).toMatchObject({
			kind: 'product',
			item_id: U(3),
			label: 'Syrup',
			ordered_qty: 100,
			free_qty: 10,
			rate_rupees: 12.5
		});
	});
	it('a receipt against an order lists only what is still open, at the order rate', () => {
		const lines = receiptLinesFromOrder(makeOrder());
		expect(lines).toHaveLength(1);
		expect(lines[0]).toMatchObject({
			item_id: U(3),
			po_line_no: 1,
			received_qty: 60,
			rate_rupees: 12.5,
			free_qty: 0,
			rejected_qty: 0,
			batch_number: ''
		});
	});
});

describe("a bill's total rows", () => {
	const paise = (value: unknown) =>
		Math.round(Number(String(value).replace(/[^0-9.-]/g, '')) * 100);
	/** every row above the total is a part of it */
	const partsOf = (rows: ReturnType<typeof billTotals>, total: string) => {
		const at = rows.findIndex((r) => r.label === total);
		return {
			sum: rows.slice(0, at).reduce((s, r) => s + paise(r.value), 0),
			total: paise(rows[at]?.value)
		};
	};

	it('add up to the bill total: charges and the discount are already inside the taxable value', () => {
		const rows = billTotals(
			fakePurchaseBill({
				discount_paise: 5000,
				taxable_paise: 110000,
				charges_taxable_paise: 10000,
				charges_exempt_paise: 500,
				cgst_paise: 9900,
				sgst_paise: 9900,
				igst_paise: 0,
				tcs_paise: 100,
				round_off_paise: -40,
				total_paise: 130360,
				paid_paise: 0,
				debited_paise: 0,
				outstanding_paise: 130360
			})
		);
		expect(partsOf(rows, 'Bill total')).toEqual({ sum: 130360, total: 130360 });
		expect(rows[0]?.label).toContain('after');
		expect(rows[0]?.label).toContain('50.00');
	});
});

describe('bill lines from a receipt', () => {
	it('only what is received and not yet billed, named with the receipt and batch', () => {
		const g = fakeGoodsReceipt({
			id: U(9),
			number: 'GRN-4',
			lines: [
				fake(PurchaseReceiptLine, {
					line_no: 1,
					description: 'Syrup',
					batch_number: 'B1',
					received_qty: 10,
					billed_qty: 4,
					rate_paise: 500
				}),
				fake(PurchaseReceiptLine, {
					line_no: 2,
					description: 'Tablet',
					batch_number: '',
					received_qty: 5,
					billed_qty: 5,
					rate_paise: 100
				})
			]
		});
		const lines = billLinesFromReceipt(g);
		expect(lines).toEqual([
			{
				grn_id: U(9),
				grn_line_no: 1,
				label: 'GRN-4 · Syrup · batch B1',
				qty: 6,
				rate_rupees: 5,
				trade_discount_pct: 0,
				scheme_discount_rupees: 0,
				cash_discount_pct: 0
			}
		]);
	});
	it('a line without a batch has no batch in its label', () => {
		const g = fakeGoodsReceipt({
			number: 'GRN-5',
			lines: [
				fake(PurchaseReceiptLine, {
					line_no: 1,
					description: 'Pack',
					batch_number: undefined,
					received_qty: 1,
					billed_qty: 0,
					rate_paise: 100
				})
			]
		});
		expect(billLinesFromReceipt(g)[0]?.label).toBe('GRN-5 · Pack');
	});
});

describe('dates and dues', () => {
	const today = new Date(2026, 11, 3);
	it('says paid, late, due today, or due in', () => {
		expect(dueNote('2026-12-01', 0, today)).toBe('Paid');
		expect(dueNote('2026-12-02', 10, today)).toBe('1 day late');
		expect(dueNote('2026-11-30', 10, today)).toBe('3 days late');
		expect(dueNote('2026-12-03', 10, today)).toBe('Due today');
		expect(dueNote('2026-12-04', 10, today)).toBe('Due in 1 day');
		expect(dueNote('2026-12-10', 10, today)).toBe('Due in 7 days');
	});
});

describe('forms: starting values', () => {
	it('a new supplier is a manufacturer on 30 days; an existing one is as saved', () => {
		const blank = materialFormInitial();
		expect(blank).toMatchObject({ unit: 'pcs', gst_rate_slab: '1800', reorder_level: 0 });
		const m = fakePurchaseMaterial({
			name: 'Foil',
			unit: 'kg',
			hsn: '7607',
			gst_rate_bps: 500,
			reorder_level: 20
		});
		expect(materialFormInitial(m)).toEqual({
			name: 'Foil',
			unit: 'kg',
			hsn: '7607',
			gst_rate_slab: '500',
			reorder_level: 20
		});
		const s = fakePurchaseSupplier({ payment_terms_days: 0, name: 'Gamma' });
		expect(
			toSupplierBody({
				...s,
				gstin: '',
				pan: '',
				address: '',
				phone: '',
				email: '',
				payment_terms_days: 0,
				msme_udyam: '',
				msme_category: '',
				drug_licence: '',
				mfg_licence: ''
			}).name
		).toBe('Gamma');
	});
	it('a payment starts empty for NEFT today, for the supplier it is given', () => {
		expect(paymentFormInitial(U(5))).toMatchObject({
			supplier_id: U(5),
			amount_rupees: 0,
			method: 'neft',
			applications: []
		});
		expect(paymentFormInitial().supplier_id).toBe('');
		expect(paymentFormInitial().paid_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});
});

describe('forms: what Go is sent', () => {
	it('a material: the picked GST slab is sent as its basis points', () => {
		expect(
			toMaterialBody({
				name: 'Foil',
				unit: 'kg',
				hsn: '7607',
				gst_rate_slab: '1800',
				reorder_level: 20
			})
		).toEqual({
			name: 'Foil',
			unit: 'kg',
			hsn: '7607',
			gst_rate_bps: 1800,
			reorder_level: 20
		});
	});
	it('a stock adjustment leaves a blank reason out', () => {
		expect(toAdjustBody({ delta: -3, reason: '  ' })).toEqual({ delta: -3, reason: undefined });
		expect(toAdjustBody({ delta: 4, reason: 'Recount' })).toEqual({ delta: 4, reason: 'Recount' });
	});
	it('an order: rupees to paise, blanks out', () => {
		const body = toOrderBody({
			supplier_id: U(1),
			expected_on: '',
			notes: ' ',
			lines: [
				{
					kind: 'product',
					item_id: U(2),
					label: 'X',
					ordered_qty: 5,
					free_qty: 1,
					rate_rupees: 12.34
				}
			]
		});
		expect(body).toEqual({
			supplier_id: U(1),
			expected_on: undefined,
			notes: undefined,
			lines: [{ kind: 'product', item_id: U(2), ordered_qty: 5, free_qty: 1, rate_paise: 1234 }]
		});
	});
	it('a receipt: a line against an order carries its number, expiry is the last day of the month, no MRP is none', () => {
		const body = toReceiptBody({
			supplier_id: U(1),
			purchase_order_id: '',
			supplier_ref: 'DC-1',
			received_on: '2026-12-03',
			notes: '',
			lines: [
				{
					kind: 'product',
					item_id: U(2),
					label: 'X',
					po_line_no: 2,
					batch_number: 'B1',
					mfg_date: '',
					expiry_month: '2027-02',
					mrp_rupees: 99.5,
					rate_rupees: 10,
					received_qty: 8,
					free_qty: 1,
					rejected_qty: 0
				},
				{
					kind: 'material',
					item_id: U(3),
					label: 'Y',
					po_line_no: 0,
					batch_number: '',
					mfg_date: undefined,
					expiry_month: '',
					mrp_rupees: undefined,
					rate_rupees: 1.5,
					received_qty: 2,
					free_qty: 0,
					rejected_qty: 0
				}
			]
		});
		expect(body.purchase_order_id).toBeUndefined();
		expect(body.notes).toBeUndefined();
		expect(body.lines[0]).toMatchObject({
			po_line_no: 2,
			batch_number: 'B1',
			mfg_date: undefined,
			expiry_date: '2027-02-28',
			mrp_paise: 9950,
			rate_paise: 1000
		});
		expect(body.lines[1]).toMatchObject({
			po_line_no: undefined,
			batch_number: undefined,
			mrp_paise: undefined,
			rate_paise: 150
		});
	});
	it('a payment: lines of nothing are dropped, an opening bill is sent as an opening, the reference may be blank', () => {
		const body = toPaymentBody({
			supplier_id: U(1),
			amount_rupees: 250.5,
			method: 'upi',
			reference: '',
			paid_on: '2026-12-03',
			applications: [
				{ id: U(7), kind: 'bill', amount_rupees: 100 },
				{ id: U(8), kind: 'bill', amount_rupees: 0 },
				{ id: U(9), kind: 'opening', amount_rupees: 50.5 }
			]
		});
		expect(body).toEqual({
			supplier_id: U(1),
			amount_paise: 25050,
			method: 'upi',
			reference: undefined,
			paid_on: '2026-12-03',
			applications: [
				{ target_kind: 'bill', target_id: U(7), amount_paise: 10000 },
				{ target_kind: 'opening', target_id: U(9), amount_paise: 5050 }
			]
		});
	});
	it('a return: a stock line names product and batch; a bill-line note its line, with the difference only on a rate note', () => {
		const line = (over: Record<string, unknown>) => ({
			product_id: '',
			batch_id: '',
			bill_line_no: 0,
			label: '',
			held_qty: 10,
			qty: 1,
			rate_rupees: 0,
			...over
		});
		const stock = toDebitNoteBody({
			supplier_id: U(1),
			bill_id: '',
			reason: 'damaged',
			reason_text: '',
			lines: [line({ product_id: U(2), batch_id: U(3), qty: 2, rate_rupees: 5 })]
		});
		expect(stock.bill_id).toBeUndefined();
		expect(stock.lines).toEqual([{ product_id: U(2), batch_id: U(3), qty: 2 }]);
		const short = toDebitNoteBody({
			supplier_id: U(1),
			bill_id: U(4),
			reason: 'short',
			reason_text: '',
			lines: [line({ bill_line_no: 2, qty: 3, rate_rupees: 9 })]
		});
		expect(short.lines).toEqual([{ bill_line_no: 2, qty: 3 }]);
		const rate = toDebitNoteBody({
			supplier_id: U(1),
			bill_id: U(4),
			reason: 'rate_difference',
			reason_text: '',
			lines: [line({ bill_line_no: 1, rate_rupees: 1.25 })]
		});
		expect(rate.lines).toEqual([{ bill_line_no: 1, qty: 1, rate_paise: 125 }]);
	});
	it('a job-work challan and its receipt', () => {
		expect(
			toChallanBody({
				job_worker_id: U(1),
				challan_date: '2026-12-03',
				purpose: '',
				lines: [{ material_id: U(2), label: 'Foil', qty_sent: 10, value_rupees: 40 }]
			})
		).toEqual({
			job_worker_id: U(1),
			challan_date: '2026-12-03',
			purpose: undefined,
			lines: [{ material_id: U(2), qty_sent: 10, value_paise: 4000 }]
		});
		expect(
			toChallanReceiptBody({
				received_on: '2026-12-04',
				challan_ref: '',
				fg_description: 'Tablets',
				fg_qty: 90,
				lines: [{ line_no: 1, label: 'Foil', qty_returned: 3, qty_consumed: 7 }]
			})
		).toEqual({
			received_on: '2026-12-04',
			challan_ref: undefined,
			fg_description: 'Tablets',
			fg_qty: 90,
			lines: [{ line_no: 1, qty_returned: 3, qty_consumed: 7 }]
		});
	});
});

describe('job work balances', () => {
	const makeChallan = () =>
		fakeChallan({
			lines: [
				fake(PurchaseChallanLine, { line_no: 1, description: 'Foil', balance: 4 }),
				fake(PurchaseChallanLine, { line_no: 2, description: 'Carton', balance: 0 }),
				fake(PurchaseChallanLine, { line_no: 3, description: 'Label', balance: 6 })
			]
		});
	it('what the worker still holds is the sum of the balances', () => {
		expect(challanOutstanding(makeChallan())).toBe(10);
	});
	it('a receipt offers only lines still out, returning all of it by default', () => {
		expect(challanReceiptLines(makeChallan())).toEqual([
			{ line_no: 1, label: 'Foil', qty_returned: 4, qty_consumed: 0 },
			{ line_no: 3, label: 'Label', qty_returned: 6, qty_consumed: 0 }
		]);
	});
});

describe('payables ageing and bills', () => {
	const bucket = (count: number, amount_paise: number) => ({ count, amount_paise });
	it('"due later" is not_due less the due-soon bills counted inside it, so the bands do not overlap', () => {
		const bands = ageingBands({
			not_due: bucket(10, 10_000),
			due_soon: bucket(4, 3_000),
			days_1_15: bucket(1, 100),
			days_16_30: bucket(2, 200),
			days_31_60: bucket(3, 300),
			over_60: bucket(5, 500)
		});
		expect(bands.map((b) => b.key)).toEqual([
			'not_due',
			'due_soon',
			'days_1_15',
			'days_16_30',
			'days_31_60',
			'over_60'
		]);
		expect(bands[0]).toMatchObject({
			label: 'Due later',
			count: 6,
			amount_paise: 7_000,
			accent: 'neutral'
		});
		expect(bands[1]!.accent).toBe('warning');
		expect(bands.slice(2).every((b) => b.accent === 'danger')).toBe(true);
	});
	it('a bill held for its rate says why; one that is fine says nothing', () => {
		expect(varianceNote('needs_review')).toContain('differs from the purchase order');
		expect(varianceNote('ok')).toBeNull();
	});
	it('the tax text is IGST between states, CGST and SGST within', () => {
		expect(taxText(0, 0, 12_345)).toContain('IGST');
		expect(taxText(100, 100, 0)).toMatch(/^CGST .* · SGST /);
	});
});

describe('receiptCancelView', () => {
	const line = (billed_qty: number) => fake(PurchaseReceiptLine, { billed_qty }, { lenient: true });
	const receipt = (over: Record<string, unknown>) =>
		fakeGoodsReceipt({
			lines: [line(0)],
			cancellation: undefined,
			has_debit_note: false,
			...over
		});
	const cancellation = (over: Record<string, unknown>) => ({
		reason: 'wrong entry',
		requested_at: '2026-12-24T10:00:00Z',
		requested_by_name: 'A',
		step: null,
		cancelled_at: null,
		stalled: false,
		...over
	});

	const view = (r: Parameters<typeof receiptCancelView>[0]) =>
		receiptCancelView(r, () => undefined);

	it('offers Cancel on a received receipt no bill has taken', () => {
		expect(view(receipt({ status: 'received' })).canCancel).toBe(true);
		expect(view(receipt({ status: 'received', lines: [line(1)] })).canCancel).toBe(false);
		expect(view(receipt({ status: 'received', has_debit_note: true })).canCancel).toBe(false);
		expect(view(receipt({ status: 'pending' })).canCancel).toBe(false);
	});

	it('says which step is running, and whether it is stalled', () => {
		const v = view(
			receipt({
				status: 'cancelling',
				cancellation: cancellation({ step: 'materials', stalled: true })
			})
		);
		expect(v).toMatchObject({ canCancel: false, moving: true, stalled: true, refusal: null });
		expect(v.waiting).toContain('packing material');
	});

	it('words why a cancel was refused', () => {
		const v = view(
			receipt({
				status: 'received',
				cancellation: cancellation({
					failure_code: 'stock_moved',
					failure_batch_number: 'B7',
					failure_short_qty: 4
				})
			})
		);
		expect(v.refusal).toBe('Not cancelled: 4 of batch B7 has already been used.');
		expect(v.canCancel).toBe(true);
	});
});

describe('the supplier ledger', () => {
	it('names the reversal of a cancelled bill or payment', () => {
		expect(LEDGER_LABEL.bill_cancellation).toBe('Bill cancelled');
		expect(LEDGER_LABEL.payment_cancellation).toBe('Payment cancelled');
	});
});

describe("the supplier's credit note form", () => {
	it('a correction starts from the recorded tax, the unclaimable share added back to its rate', () => {
		const row = { gst_rate_bps: 1800, cgst_paise: 0, sgst_paise: 0, itc_ineligible: false };
		expect(
			creditNoteTaxRows({
				lines: [],
				supplier_credit_tax: [
					{ ...row, taxable_paise: 60000, igst_paise: 10800 },
					{ ...row, taxable_paise: 40000, igst_paise: 7200, itc_ineligible: true }
				]
			})
		).toEqual([
			{
				gst_rate_bps: 1800,
				taxable_rupees: 1000,
				cgst_rupees: 0,
				sgst_rupees: 0,
				igst_rupees: 180
			}
		]);
	});
});
