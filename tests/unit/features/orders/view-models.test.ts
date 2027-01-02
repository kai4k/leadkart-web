import { describe, expect, it } from 'vitest';
import {
	CUSTOMER_SEARCH_MIN,
	type OrderDto,
	PAYMENT_METHODS,
	type Payment,
	type QuotationDto
} from '#lib/features/orders/schemas.ts';
import {
	amountDue,
	discountTray,
	itemToLineForm,
	lineFormPreview,
	lineFormToRequest,
	lineTotals,
	maxDiscountBps,
	lineDiscountBps,
	saleRatePaise,
	orderActions,
	orderListParams,
	orderRow,
	quotationListParams,
	packBody,
	orderPaid,
	paidTotal,
	paymentKindLabel,
	quotationRow,
	recordTitle
} from '#lib/features/orders/view-models.ts';
import { rupeesToPaise } from '#lib/utils/money.ts';
import { paymentMethodLabel, paymentMethodOptions } from '#lib/utils/payment-method.ts';
import { orderStones } from '#lib/features/orders/order-advance.ts';
import {
	OrderAdvanceDto,
	OrderReceivableDto,
	OrderTokenDto
} from '#lib/api/generated/openapi-zod.ts';
import {
	fake,
	fakeOrder,
	fakeOrderLine,
	fakePayment,
	fakeQuotation
} from '../../../support/fake/vitest.ts';
import { ORDER_FILTER_FIELDS } from '#lib/features/orders/filter-fields.ts';
import { ORDERS_LIST, QUOTATIONS_LIST } from '#lib/features/orders/list-config.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// 10 packs at ₹125 and 18% GST: ₹1,475 in all (the order's money is generated from its lines)
const line = (over = {}) =>
	fakeOrderLine({
		product_id: U(50),
		quantity: 10,
		unit_sale_paise: 12_500,
		gst_rate_bps: 1800,
		...over
	});

function order(over: Partial<OrderDto> = {}): OrderDto {
	return fakeOrder({
		id: U(1),
		number_display: 'SO-0412',
		customer_name: 'Gupta Pharma, Indore',
		state: 'quotation_approved',
		items: [line()],
		...over
	});
}

describe('money', () => {
	it('turns typed rupees into whole paise without float drift', () => {
		expect(rupeesToPaise(125.5)).toBe(12_550);
		expect(rupeesToPaise(0.29)).toBe(29);
		expect(rupeesToPaise(19.99)).toBe(1_999);
	});

	it("previews a quote's totals by Go's rule: each head (CGST, SGST) per line, rounded half up", () => {
		const t = lineTotals([
			line(),
			// 3 x 99.99 at 5% is 1499.85 paise of tax: each head 749.925 rounds half up to 750, so 1500
			line({ quantity: 3, unit_sale_paise: 9_999, gst_rate_bps: 500 })
		]);
		expect(t.subtotal_paise).toBe(125_000 + 29_997);
		expect(t.tax_paise).toBe(22_500 + 1_500);
		expect(t.grand_total_paise).toBe(t.subtotal_paise + t.tax_paise);
	});

	// price integrity: Go prices every line from the product master, so a line carries no price at all
	it('sends a typed line as its product, quantity and discount only, never a price', () => {
		const FORM_LINE = {
			product_id: U(50),
			sku: 'AMX-500',
			quantity: 2,
			discount_pct: 8.5,
			list_rate_paise: 12_500,
			gst_rate_bps: 1200,
			rate_rupees: 0
		};
		expect(lineFormToRequest(FORM_LINE)).toEqual({
			product_id: U(50),
			quantity: 2,
			discount_bps: 850
		});
		expect(lineFormToRequest({ ...FORM_LINE, discount_pct: 0 })).toEqual({
			product_id: U(50),
			quantity: 2
		});
	});

	// pricing.rate_override: a member who may type a rate sends it in place of the discount
	it('sends a typed rate in paise in place of the discount, and measures its discount as Go does', () => {
		const FORM_LINE = {
			product_id: U(50),
			sku: 'AMX-500',
			quantity: 2,
			discount_pct: 0,
			list_rate_paise: 9_000,
			gst_rate_bps: 1200,
			rate_rupees: 82.8
		};
		expect(lineFormToRequest(FORM_LINE)).toEqual({
			product_id: U(50),
			quantity: 2,
			unit_rate_paise: 8_280
		});
		expect(lineDiscountBps(FORM_LINE)).toBe(800);
		// rounded UP to the basis point: 1 paisa off 8,000 is 1.25 bps, read as 2
		expect(lineDiscountBps({ ...FORM_LINE, list_rate_paise: 8_000, rate_rupees: 79.99 })).toBe(2);
		expect(lineFormPreview(FORM_LINE)).toEqual({
			quantity: 2,
			unit_sale_paise: 8_280,
			gst_rate_bps: 1200
		});
		expect(maxDiscountBps([FORM_LINE, { ...FORM_LINE, rate_rupees: 0, discount_pct: 5 }])).toBe(
			800
		);
	});

	it('reads a typed line back as its rate, not as the discount Go measured', () => {
		expect(
			itemToLineForm(
				line({
					list_rate_paise: 9_000,
					discount_bps: 800,
					unit_sale_paise: 8_280,
					rate_overridden: true
				})
			)
		).toMatchObject({ rate_rupees: 82.8, discount_pct: 0 });
	});

	it("previews a line's sale rate as Go prices it: the list less the discount amount rounded down", () => {
		expect(saleRatePaise(9_000, 800)).toBe(8_280);
		expect(saleRatePaise(333, 150)).toBe(329);
		expect(saleRatePaise(199, 500)).toBe(190);
		expect(saleRatePaise(9_000, 0)).toBe(9_000);
		expect(
			lineFormPreview({
				product_id: U(50),
				sku: 'AMX-500',
				quantity: 3,
				discount_pct: 5,
				list_rate_paise: 10_000,
				gst_rate_bps: 1200,
				rate_rupees: 0
			})
		).toEqual({ quantity: 3, unit_sale_paise: 9_500, gst_rate_bps: 1200 });
	});

	it("reads a saved line back into the editor with Go's list rate and discount", () => {
		expect(
			itemToLineForm(line({ list_rate_paise: 13_000, discount_bps: 385, unit_sale_paise: 12_500 }))
		).toMatchObject({ discount_pct: 3.85, list_rate_paise: 13_000, quantity: 10 });
	});
});

describe('the discount against the caller’s limit', () => {
	type Quotation = Parameters<typeof discountTray>[0];
	type Approval = NonNullable<Quotation['discount']>['approval'];
	const discount = (bps: number, limit: number, approval?: Approval): Quotation => ({
		state: 'draft',
		discount: { bps, limit_bps: limit, ...(approval ? { approval } : {}) }
	});

	it('says nothing within the limit, or on a quotation that is closed', () => {
		expect(discountTray(discount(500, 500))).toBeNull();
		expect(discountTray({ state: 'approved', discount: { bps: 800, limit_bps: 500 } })).toBeNull();
	});

	it('asks for approval above it, and follows the request', () => {
		expect(discountTray(discount(800, 500))).toMatchObject({
			tone: 'warning',
			mayAsk: true,
			body: expect.stringContaining('8% is above your 5% limit')
		});
		expect(discountTray(discount(800, 500, { state: 'pending', request_id: U(9) }))).toMatchObject({
			tone: 'info',
			mayAsk: false,
			requestId: U(9)
		});
		expect(discountTray(discount(800, 500, { state: 'approved', request_id: U(9) }))).toMatchObject(
			{
				mayAsk: false
			}
		);
		expect(
			discountTray(
				discount(800, 500, { state: 'rejected', request_id: U(9), decision_reason: 'Too thin' })
			)
		).toMatchObject({ tone: 'danger', mayAsk: true, body: expect.stringContaining('Too thin') });
	});

	it('reads the largest line discount as the quote’s', () => {
		const FORM_LINE = {
			product_id: U(1),
			sku: 'S',
			quantity: 1,
			list_rate_paise: 100,
			gst_rate_bps: 0,
			rate_rupees: 0
		};
		expect(
			maxDiscountBps([
				{ ...FORM_LINE, discount_pct: 2 },
				{ ...FORM_LINE, discount_pct: 8.5 }
			])
		).toBe(850);
	});

	it("reads what is due from Go's receivable once invoiced, write-offs and all", () => {
		const receivable = fake(OrderReceivableDto, {
			billed_paise: 100_800,
			received_paise: 25_000,
			credited_paise: 0,
			written_off_paise: 4_500,
			outstanding_paise: 71_300
		});
		// the payments in hand would say 75,800: Go's figure wins (it also counts what the web cannot see)
		expect(
			amountDue({ grand_total_paise: 100_800, receivable }, true, [
				{ kind: 'full', amount_paise: 25_000 }
			])
		).toBe(71_300);
	});
});

describe('the order journey', () => {
	const advance = fake(
		OrderAdvanceDto,
		{ mode: 'fixed', required_paise: 1_000, paid_paise: 0, met: false, waived: false },
		{ seed: 'journey' }
	);
	const stonesAt = (state: Parameters<typeof orderStones>[0]['state']) =>
		orderStones({ state, advance });

	it('marks what is behind an order done, what it is at current, and the rest pending', () => {
		expect(stonesAt('confirmed').map((x) => x.state)).toEqual([
			'complete',
			'complete',
			'current',
			'pending',
			'pending',
			'pending',
			'pending',
			'pending'
		]);
	});

	it('shows an order being dispatched on the Dispatched stone, named Dispatching', () => {
		const s = stonesAt('dispatching');
		expect(s.map((x) => x.key)).toEqual(stonesAt('dispatched').map((x) => x.key));
		expect(s.find((x) => x.key === 'dispatched')).toMatchObject({
			label: 'Dispatching',
			state: 'current'
		});
		expect(s.filter((x) => x.state === 'complete')).toHaveLength(5);
	});

	it('shows a cancelled order with a Cancelled stone in error after the journey', () => {
		expect(stonesAt('cancelled').at(-1)).toMatchObject({ key: 'cancelled', state: 'error' });
	});
});

describe('what an order can do next (ADR 0074 writes, Go decides the rest)', () => {
	it('lets any order that is not finished be cancelled, and a finished one nothing', () => {
		expect(orderActions('confirmed').cancel).toBe(true);
		expect(orderActions('dispatched').cancel).toBe(false);
		expect(orderActions('delivered').cancel).toBe(false);
		expect(orderActions('complete').cancel).toBe(false);
		expect(orderActions('cancelled').cancel).toBe(false);
	});

	it('keeps Cancel on an order being dispatched, but not available: Go refuses it', () => {
		expect(orderActions('dispatching')).toMatchObject({
			cancel: true,
			cancelBlocked: true,
			creditNote: true
		});
		expect(orderActions('invoiced').cancelBlocked).toBe(false);
	});

	it('takes the balance and mints credit notes only once there is an invoice', () => {
		expect(orderActions('packed').creditNote).toBe(false);
		expect(orderActions('invoiced').creditNote).toBe(true);
		expect(orderActions('delivered').balance).toBe(true);
		expect(orderActions('invoiced').balance).toBe(true);
		expect(orderActions('confirmed').balance).toBe(false);
	});
});

describe('payments', () => {
	const pay = (kind: Payment['kind'], amount: number): Payment =>
		fakePayment({ id: U(9), order_id: U(1), kind, method: 'upi', amount_paise: amount });

	it('counts payments in, and refunds, returned cheques and money moved to an advance out', () => {
		expect(
			paidTotal([
				pay('full', 90_000),
				pay('refund', 10_000),
				pay('cheque_return', 5_000),
				pay('transfer_out', 20_000)
			])
		).toBe(55_000);
	});

	it('counts a held token in what is paid before the invoice, although it is no payment row', () => {
		const token = (earmark: 'pending' | 'held' | 'applied' | 'released') =>
			fake(OrderTokenDto, { kind: 'receipt', amount_paise: 50_000, earmark });
		expect(orderPaid({ token: token('held') }, false, [pay('full', 10_000)])).toBe(60_000);
		expect(orderPaid({ token: token('pending') }, false, [])).toBe(50_000);
		// a receipt the order refused is the customer's credit, no longer the order's money
		expect(orderPaid({ token: token('released') }, false, [])).toBe(0);
		expect(orderPaid({ token: undefined }, false, [])).toBe(0);
		expect(orderPaid({ token: token('held') }, false, undefined)).toBeUndefined();
	});

	it('counts applied credit in what is paid on an invoiced order', () => {
		const receivable = fake(OrderReceivableDto, {
			received_paise: 30_000,
			applied_in_paise: 50_000
		});
		expect(orderPaid({ receivable, token: undefined }, true, [])).toBe(80_000);
		expect(orderPaid({ receivable: undefined, token: undefined }, true, [])).toBeUndefined();
	});

	it('before the invoice, says what is still due from the total and the receipts, never less than nothing', () => {
		expect(amountDue(order(), false, [pay('full', 50_000)])).toBe(97_500);
		expect(amountDue(order(), false, [pay('full', 200_000)])).toBe(0);
		expect(amountDue(order(), false, undefined)).toBeUndefined();
		const token = fake(OrderTokenDto, { kind: 'receipt', amount_paise: 50_000, earmark: 'held' });
		expect(amountDue({ ...order(), token }, false, [])).toBe(97_500);
		// a token the order has not taken yet is already what the customer paid: what is due is shown after it
		const waiting = fake(OrderTokenDto, {
			kind: 'receipt',
			amount_paise: 50_000,
			earmark: 'pending'
		});
		expect(amountDue({ ...order(), token: waiting }, false, [])).toBe(97_500);
	});

	it("once invoiced, says Go's outstanding (never less than nothing), or nothing without a receivable", () => {
		const receivable = (outstanding: number) =>
			fake(OrderReceivableDto, {
				billed_paise: 140_000,
				received_paise: 50_000,
				credited_paise: 20_000,
				written_off_paise: 0,
				outstanding_paise: outstanding
			});
		expect(amountDue({ ...order(), receivable: receivable(70_000) }, true, [])).toBe(70_000);
		// a cheque that clears after a write-off drives Go's figure below zero: nothing is due
		expect(amountDue({ ...order(), receivable: receivable(-500) }, true, [])).toBe(0);
		// Go sends no receivable to a caller who may not read invoices: unknown, never re-computed
		expect(
			amountDue({ ...order(), receivable: undefined }, true, [pay('full', 50_000)])
		).toBeUndefined();
	});

	it('names a payment by its kind and its method as people say them', () => {
		expect(paymentKindLabel('transfer_out')).toBe('Kept as an advance');
		expect(paymentKindLabel('full')).toBe('Payment');
		expect(paymentKindLabel('refund')).toBe('Refund');
		expect(paymentMethodLabel('card_offline')).toBe('Card (machine)');
		expect(paymentMethodLabel('neft')).toBe('NEFT');
		expect(paymentMethodOptions(PAYMENT_METHODS).map((o) => o.value)).toEqual([
			'upi',
			'neft',
			'rtgs',
			'imps',
			'cheque',
			'cash',
			'card_offline'
		]);
	});
});

describe('the packing form', () => {
	it('sends kilograms as grams and the delivery day as an instant', () => {
		const body = packBody({
			carrier_name: ' VRL Logistics ',
			box_count: 4,
			weight_kg: 12.5,
			expected_delivery_date: '2099-01-10'
		});
		expect(body).toMatchObject({
			carrier_name: 'VRL Logistics',
			box_count: 4,
			weight_grams: 12_500
		});
		// 6 pm in India (the business clock)
		expect(body.expected_delivery_at).toBe('2099-01-10T12:30:00.000Z');
	});

	it('leaves the delivery date out when none was picked', () => {
		expect(
			packBody({ carrier_name: 'DTDC', box_count: 1, weight_kg: 1 }).expected_delivery_at
		).toBeUndefined();
	});
});

describe('the list query', () => {
	it('sends the state, the customer a link narrowed it to, and the placed days Go names', () => {
		expect(
			orderListParams(
				{ status: ['confirmed'], placed_from: '2026-11-01', placed_to: '2026-11-25' },
				U(4)
			)
		).toEqual({
			status: ['confirmed'],
			customer_lead_id: U(4),
			placed_from: '2026-11-01',
			placed_to: '2026-11-25'
		});
	});

	it("sends the customer name typed as Go's `customer` (LB-10), for orders and quotations alike", () => {
		expect(orderListParams({}, undefined, ' Gupta ')).toEqual({ customer: 'Gupta' });
		expect(quotationListParams({ status: ['draft'] }, undefined, 'Gupta')).toEqual({
			status: ['draft'],
			customer: 'Gupta'
		});
	});

	it('asks Go by name only from its own minimum (LB-10: 3 characters, as Go counts them), up to 100', () => {
		expect(CUSTOMER_SEARCH_MIN).toBe(3);
		expect(orderListParams({}, undefined, 'Gu')).toEqual({});
		// one emoji is one character for Go, not two UTF-16 units
		expect(orderListParams({}, undefined, 'G😀')).toEqual({});
		expect(orderListParams({}, undefined, 'x'.repeat(120))).toEqual({ customer: 'x'.repeat(100) });
	});

	it('reads a hand-edited customer link that is no id as absent (Go: 400 invalid_customer_lead_id)', () => {
		expect(orderListParams({}, 'abc')).toEqual({});
		expect(quotationListParams({}, 'abc')).toEqual({});
	});

	it('drops a placed range that ends before it starts (Go: 400 invalid_placed_range)', () => {
		expect(orderListParams({ placed_from: '2026-11-25', placed_to: '2026-11-01' })).toEqual({});
		expect(quotationListParams({ placed_from: '2026-11-25', placed_to: '2026-11-01' })).toEqual({});
		expect(orderListParams({ placed_from: '2026-11-25', placed_to: '2026-11-25' })).toEqual({
			placed_from: '2026-11-25',
			placed_to: '2026-11-25'
		});
	});

	it('offers no order state no order is ever in (quotation_draft)', () => {
		const values = ORDER_FILTER_FIELDS.find((f) => f.key === 'status')?.options?.map(
			(o) => o.value
		);
		expect(values).not.toContain('quotation_draft');
		expect(values).toContain('quotation_approved');
	});

	it('reads a state that is no state, or a day that is no day, as absent', () => {
		expect(orderListParams({ status: ['shipped'], placed_from: 'yesterday' })).toEqual({});
		expect(quotationListParams({ status: ['confirmed'] })).toEqual({});
		expect(quotationListParams({ status: ['draft'] })).toEqual({ status: ['draft'] });
	});
});

describe('list rows', () => {
	it('names an order by its customer and its SO- number', () => {
		expect(
			orderRow(order({ customer_name: 'Gupta Pharma, Indore', number_display: 'SO-1042' }))
		).toMatchObject({
			title: 'Gupta Pharma, Indore',
			sub: 'SO-1042',
			amount_paise: 147_500,
			stateLabel: 'Quote approved'
		});
	});

	it("names a record whose lead is gone (Go sends customer_name: '') by its number", () => {
		expect(orderRow(order({ customer_name: '', number_display: 'SO-1042' })).title).toBe('SO-1042');
		expect(orderRow(order({ number_display: 'SO-1042', stock_release: undefined })).sub).toBe(
			'SO-1042'
		);
		expect(
			orderRow(
				order({
					number_display: 'SO-1042',
					stock_release: { requested_at: '2026-12-01T10:00:00Z', stalled: false }
				})
			).sub
		).toBe('SO-1042 · Releasing stock');
		expect(recordTitle({ customer_name: '', number_display: 'QT-0935' })).toBe('QT-0935');
		expect(recordTitle({ customer_name: 'Gupta Pharma', number_display: 'QT-0935' })).toBe(
			'Gupta Pharma'
		);
	});

	it('shows a quotation with its revision and total', () => {
		const q: QuotationDto = fakeQuotation({
			id: U(7),
			number_display: 'QT-0935',
			customer_name: 'Gupta Pharma, Indore',
			state: 'draft',
			revision_number: 2,
			items: [line()],
			// Go's own total; the row never adds the lines up again
			grand_total_paise: 140_000
		});
		expect(quotationRow(q)).toMatchObject({
			stateLabel: 'Draft',
			title: 'Gupta Pharma, Indore',
			sub: 'QT-0935 · Revision 2 · 1 line',
			amount_paise: 140_000
		});
	});
});

describe('a cancelled order owes and has been paid nothing the screen can state', () => {
	it('answers neither the due nor the paid figure (its money is settled by the cancellation)', () => {
		const cancelled = {
			state: 'cancelled' as const,
			grand_total_paise: 100_000,
			receivable: undefined,
			token: undefined
		};
		expect(amountDue(cancelled, false, [])).toBeUndefined();
		expect(orderPaid(cancelled, false, [])).toBeUndefined();
		expect(amountDue({ ...cancelled, state: 'confirmed' }, false, [])).toBe(100_000);
	});
});

describe('short stock in the orders list', () => {
	it('orderListParams passes stock=short, and drops any other value', () => {
		expect(orderListParams({ stock: 'short' })).toEqual({ stock: 'short' });
		expect(orderListParams({ stock: 'held' })).toEqual({});
	});

	it('orderRow: a short order carries the Stock short pill', () => {
		expect(orderRow(order({ stock_state: 'short' })).stockShort).toBe(true);
		expect(orderRow(order({ stock_state: 'held' })).stockShort).toBe(false);
	});
});

describe('every filter and sort Go offers on quotations and orders', () => {
	it('sends amounts in paise, and drops a range that ends before it starts', () => {
		expect(orderListParams({ amount_min: '100000', amount_max: '500000' })).toEqual({
			amount_min: 100000,
			amount_max: 500000
		});
		expect(quotationListParams({ amount_min: '500', amount_max: '100' })).toEqual({});
	});

	it('sends each list only its own yes and no filters', () => {
		const url = { needs_approval: 'true', invoiced: 'false', dispatched: 'true', stock: 'short' };
		expect(quotationListParams(url)).toEqual({ needs_approval: true });
		expect(orderListParams(url)).toEqual({ invoiced: false, dispatched: true, stock: 'short' });
	});

	it('repeats the states, keeping only the states of the list', () => {
		expect(orderListParams({ status: ['confirmed', 'packed', 'draft'] })).toEqual({
			status: ['confirmed', 'packed']
		});
	});

	it('sends the owners, the team and the sort', () => {
		const page = { owner: ['u1', 'u2'], team: 'u3' };
		expect(orderListParams({}, undefined, '', page, 'amount:desc')).toEqual({
			owner: ['u1', 'u2'],
			team: 'u3',
			sort: 'amount:desc'
		});
		expect(quotationListParams({}, undefined, '', { owner: [], team: '' })).toEqual({});
	});

	it.each(['12', 'SO-0012', 'QT/26-27/3'])('searches %s as a document number', (typed) => {
		expect(orderListParams({}, undefined, typed)).toEqual({ number: typed });
	});

	it.each(['Gupta', 'Gupta 24', '3M Pharma'])('searches %s as a customer name', (typed) => {
		expect(quotationListParams({}, undefined, typed)).toEqual({ customer: typed });
	});

	it('offers the four sorts, newest first by default, and saves the owner and team in a view', () => {
		for (const list of [ORDERS_LIST, QUOTATIONS_LIST]) {
			const sort = list.sort as unknown as { options: { value: string }[] };
			expect(sort.options.map((o) => o.value)).toEqual([
				'placed:desc',
				'placed:asc',
				'amount:desc',
				'amount:asc'
			]);
			expect(list.saved?.page).toEqual(['owner', 'team']);
		}
		expect([ORDERS_LIST.key, QUOTATIONS_LIST.key]).toEqual(['orders.orders', 'orders.quotations']);
	});
});
