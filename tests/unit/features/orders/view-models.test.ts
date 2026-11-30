import { describe, expect, it } from 'vitest';
import {
	CUSTOMER_SEARCH_MIN,
	type OrderDto,
	type Payment,
	type QuotationDto
} from '#lib/features/orders/schemas.ts';
import {
	balanceDue,
	lineFormToItem,
	lineTotals,
	nextOrderAction,
	orderActions,
	orderListParams,
	orderRow,
	orderStateLabel,
	quotationListParams,
	orderStones,
	packBody,
	paidTotal,
	PAYMENT_METHOD_OPTIONS,
	paymentKindLabel,
	paymentMethodLabel,
	quotationRow,
	recordTitle
} from '#lib/features/orders/view-models.ts';
import { productOptions } from '#lib/features/inventory/view-models.ts';
import { rupeesToPaise } from '#lib/utils/money.ts';
import {
	fakeOrder,
	fakeOrderLine,
	fakePayment,
	fakeProduct,
	fakeQuotation
} from '../../../support/fake/vitest.ts';
import { ORDER_FILTER_FIELDS } from '#lib/features/orders/filter-fields.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// 10 packs at ₹125 and 12% GST: ₹1,400 in all (the order's money is generated from its lines)
const line = (over = {}) =>
	fakeOrderLine({
		product_id: U(50),
		quantity: 10,
		unit_sale_paise: 12_500,
		gst_rate_bps: 1200,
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
	} as never);
}

describe('order state label from the wire string (Home)', () => {
	it('names a known state, and shows an unknown one as Go sent it', () => {
		expect(orderStateLabel('quotation_approved')).toBe('Quote approved');
		expect(orderStateLabel('complete')).toBe('Complete');
		expect(orderStateLabel('on_hold')).toBe('on_hold');
		expect(orderStateLabel('constructor')).toBe('constructor');
	});
});

describe('money', () => {
	it('turns typed rupees into whole paise without float drift', () => {
		expect(rupeesToPaise(125.5)).toBe(12_550);
		expect(rupeesToPaise(0.29)).toBe(29);
		expect(rupeesToPaise(19.99)).toBe(1_999);
	});

	it("totals a quote as Go's computeTotals does: GST per line on the taxable value, the paisa floored", () => {
		const t = lineTotals([
			line(),
			// 3 x 99.99 at 5% is 1499.85 paise of tax: Go's integer division keeps 1499, the order it makes says so
			line({ quantity: 3, unit_sale_paise: 9_999, gst_rate_bps: 500 })
		]);
		expect(t.subtotal_paise).toBe(125_000 + 29_997);
		expect(t.tax_paise).toBe(15_000 + 1_499);
		expect(t.grand_total_paise).toBe(t.subtotal_paise + t.tax_paise);
	});

	it('sends a typed line in paise and keeps the product it names', () => {
		expect(
			lineFormToItem({
				product_id: U(50),
				sku: 'AMX-500',
				quantity: 2,
				unit_sale_rupees: 125,
				unit_mrp_rupees: 150,
				gst_rate_bps: 1200
			})
		).toMatchObject({
			product_id: U(50),
			quantity: 2,
			unit_sale_paise: 12_500,
			unit_mrp_paise: 15_000
		});
	});
});

describe('the order journey', () => {
	it('marks what is behind an order done, what it is at current, and the rest pending', () => {
		const s = orderStones('confirmed');
		expect(s.map((x) => x.state)).toEqual([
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

	it('shows a cancelled order with a Cancelled stone in error after the journey', () => {
		expect(orderStones('cancelled').at(-1)).toMatchObject({ key: 'cancelled', state: 'error' });
	});
});

describe('what an order can do next (ADR 0074 writes, Go decides the rest)', () => {
	it('offers exactly one primary action per state, the one Go will accept', () => {
		expect(nextOrderAction('quotation_approved')?.key).toBe('token');
		expect(nextOrderAction('token_paid')?.key).toBe('confirm');
		expect(nextOrderAction('confirmed')?.key).toBe('pack');
		expect(nextOrderAction('packed')?.key).toBe('invoice');
		expect(nextOrderAction('delivered')?.key).toBe('complete');
	});

	it('leaves dispatch to the Dispatch app: an invoiced or dispatched order has no action here', () => {
		expect(nextOrderAction('invoiced')).toBeNull();
		expect(nextOrderAction('dispatched')).toBeNull();
	});

	it('lets any order that is not finished be cancelled, and a finished one nothing', () => {
		expect(orderActions('confirmed').cancel).toBe(true);
		expect(orderActions('complete').cancel).toBe(false);
		expect(orderActions('cancelled').cancel).toBe(false);
	});

	it('takes the balance and mints credit notes only once there is an invoice', () => {
		expect(orderActions('packed').creditNote).toBe(false);
		expect(orderActions('invoiced').creditNote).toBe(true);
		expect(orderActions('delivered').balance).toBe(true);
		expect(orderActions('confirmed').balance).toBe(false);
	});
});

describe('payments', () => {
	const pay = (kind: Payment['kind'], amount: number): Payment =>
		fakePayment({ id: U(9), order_id: U(1), kind, method: 'upi', amount_paise: amount });

	it('counts receipts in and refunds out', () => {
		expect(paidTotal([pay('token', 50_000), pay('full', 90_000), pay('refund', 10_000)])).toBe(
			130_000
		);
	});

	it('says what is still due, and never less than nothing', () => {
		expect(balanceDue(order(), [pay('token', 50_000)], [])).toBe(90_000);
		expect(balanceDue(order(), [pay('full', 200_000)], [])).toBe(0);
	});

	it('takes the credit notes off what is due, as Go counts receivables', () => {
		expect(balanceDue(order(), [pay('token', 50_000)], [{ amount_paise: 20_000 }])).toBe(70_000);
		expect(
			balanceDue(
				order(),
				[pay('token', 50_000)],
				[{ amount_paise: 20_000 }, { amount_paise: 80_000 }]
			)
		).toBe(0);
	});

	it('names a payment by its kind and its method as people say them', () => {
		expect(paymentKindLabel('token')).toBe('Token');
		expect(paymentKindLabel('full')).toBe('Payment');
		expect(paymentKindLabel('refund')).toBe('Refund');
		expect(paymentMethodLabel('card_offline')).toBe('Card (machine)');
		expect(paymentMethodLabel('neft')).toBe('NEFT');
		expect(PAYMENT_METHOD_OPTIONS.map((o) => o.value)).toEqual([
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
				{ status: 'confirmed', placed_from: '2026-11-01', placed_to: '2026-11-25' },
				U(4)
			)
		).toEqual({
			status: 'confirmed',
			customer_lead_id: U(4),
			placed_from: '2026-11-01',
			placed_to: '2026-11-25'
		});
	});

	it("sends the customer name typed as Go's `customer` (LB-10), for orders and quotations alike", () => {
		expect(orderListParams({}, undefined, ' Gupta ')).toEqual({ customer: 'Gupta' });
		expect(quotationListParams({ status: 'draft' }, undefined, 'Gupta')).toEqual({
			status: 'draft',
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
		expect(orderListParams({ status: 'shipped', placed_from: 'yesterday' })).toEqual({});
		expect(quotationListParams({ status: 'confirmed' })).toEqual({});
		expect(quotationListParams({ status: 'draft' })).toEqual({ status: 'draft' });
	});
});

describe('list rows', () => {
	it('names an order by its customer and its SO- number', () => {
		expect(
			orderRow(order({ customer_name: 'Gupta Pharma, Indore', number_display: 'SO-1042' }))
		).toMatchObject({
			title: 'Gupta Pharma, Indore',
			sub: 'SO-1042',
			amount_paise: 140_000,
			stateLabel: 'Quote approved'
		});
	});

	it("names a record whose lead is gone (Go sends customer_name: '') by its number", () => {
		expect(orderRow(order({ customer_name: '', number_display: 'SO-1042' })).title).toBe('SO-1042');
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

describe('productOptions', () => {
	it("reads a product hit as the quote typeahead's option: name, then SKU · pack · default sale rate", () => {
		const p = fakeProduct({
			id: U(9),
			name: 'Paracetamol 650',
			sku: 'PCM-650',
			pack_size: '10x10',
			default_sale_rate_paise: 12_550
		});
		expect(productOptions([p])).toEqual([
			{ value: U(9), label: 'Paracetamol 650', description: 'PCM-650 · 10x10 · ₹125.50' }
		]);
	});
});
