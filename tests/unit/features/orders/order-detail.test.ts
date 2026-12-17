/**
 * The money sections of an order (RW2-I3, I4): payments are read only by a caller who may (never a 403 behind a hidden
 * section); each section shows its loading and failed states; and what is due is said only once what was received
 * AND every credit note are known, as Go's receivables count them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const held = vi.hoisted(() => ({ set: new Set<string>() }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => held.set.has(x)),
		can: (x: string) => held.set.has(x),
		principal: { membershipId: 'me' }
	}
}));

type Q = {
	isPending: boolean;
	isError: boolean;
	error: unknown;
	data: unknown;
	refetch: () => void;
};
const ready = (data: unknown): Q => ({
	isPending: false,
	isError: false,
	error: null,
	data,
	refetch: () => {}
});
const pending = (): Q => ({ ...ready(undefined), isPending: true });
const failed = (): Q => ({ ...ready(undefined), isError: true, error: new Error('boom') });

const q = vi.hoisted(() => ({
	order: undefined as unknown,
	payments: undefined as unknown,
	invoice: undefined as unknown,
	creditNotes: undefined as unknown,
	// the order's write-offs (they count as settled in what is due)
	writeOffs: undefined as unknown,
	paymentsEnabled: [] as boolean[],
	/** what the invoice's generation last failed with */
	invoiceError: null as unknown
}));
const mutation = vi.hoisted(() => () => ({
	isPending: false,
	isError: false,
	mutate: () => {},
	mutateAsync: async () => {},
	reset: () => {}
}));
vi.mock('#lib/features/orders/queries.ts', () => ({
	orderQuery: () => q.order,
	paymentsQuery: (_id: () => string, enabled: () => boolean) => {
		q.paymentsEnabled.push(enabled());
		return q.payments;
	},
	invoiceQuery: () => q.invoice,
	creditNotesQuery: () => q.creditNotes,
	writeOffsQuery: () => q.writeOffs,
	postWriteOffMutation: mutation,
	confirmOrderMutation: mutation,
	completeOrderMutation: mutation,
	generateInvoiceMutation: () => ({ ...mutation(), error: q.invoiceError }),
	cancelOrderMutation: mutation,
	packOrderMutation: mutation,
	mintCreditNoteMutation: mutation
}));

vi.mock('#lib/features/credit/index.ts', () => ({ recordReceiptMutation: mutation }));

import OrderDetail from '#lib/features/orders/components/OrderDetail.svelte';
import { CreditNoteLineDto, OrderReceivableDto } from '#lib/api/generated/openapi-zod.ts';
import {
	fake,
	fakeCreditNote,
	fakeInvoice,
	fakeOrder,
	fakeOrderLine,
	fakePayment,
	fakeWriteOff
} from '../../../support/fake/vitest.ts';
type OrderState = ReturnType<typeof fakeOrder>['state'];
import { P } from '#lib/features/auth/permissions.ts';
import { ApiError } from '#lib/api/errors.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
// 10 packs at ₹125 and 18% GST: ₹1,475 in all (the bill's money is generated from its lines)
const order = (state: OrderState) =>
	fakeOrder({
		id: U(10),
		number_display: 'SO-0412',
		customer_name: 'Gupta Pharma',
		state,
		items: [fakeOrderLine({ quantity: 10, unit_sale_paise: 12_500, gst_rate_bps: 1800 })]
	});
const payment = (amount: number) =>
	fakePayment({ order_id: U(10), kind: 'full', method: 'card_offline', amount_paise: amount });

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	held.set = new Set([P.ordersOrdersRead, P.ordersPaymentsRead, P.ordersInvoicesRead]);
	q.order = ready(order('delivered'));
	q.payments = ready([payment(50_000)]);
	q.invoice = ready(fakeInvoice({ id: U(30), order_id: U(10), items: [] }));
	q.creditNotes = ready([]);
	q.writeOffs = ready([]);
	q.paymentsEnabled = [];
	q.invoiceError = null;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

function render() {
	component = mount(OrderDetail as never, { target, props: { id: U(10) } });
	flushSync();
}
const section = (name: string) => target.querySelector(`[data-testid="order-${name}"]`);
const text = () => target.textContent ?? '';

describe('payments', () => {
	it('are never read by a caller without orders.payments.read', () => {
		held.set = new Set([P.ordersOrdersRead]);
		render();
		expect(q.paymentsEnabled).toEqual([false]);
		expect(section('payments')).toBeNull();
	});

	it('say nothing is due while they load, and show that they are loading', () => {
		q.payments = pending();
		render();
		expect(section('payments')?.querySelector('[role="status"]')).not.toBeNull();
		expect(text()).not.toContain('Due');
		expect(text()).not.toContain('Nothing received yet');
	});

	it('show a failed read as a failure with a retry, not as "nothing received"', () => {
		q.payments = failed();
		render();
		expect(
			section('payments')?.querySelector('[role="alert"], [data-slot="alert"]')
		).not.toBeNull();
		expect(text()).not.toContain('Nothing received yet');
		expect(text()).not.toContain('Due');
	});

	it('name each payment by its kind and method label', () => {
		render();
		expect(section('payments')?.textContent).toContain('Payment · Card (machine)');
	});
});

describe('what is due (APR-I9: Go is the source of truth)', () => {
	// ₹1,400 billed, ₹500 received, ₹200 credited or written off: Go says ₹700 is still owed
	const receivable = fake(
		OrderReceivableDto,
		{
			billed_paise: 140_000,
			received_paise: 50_000,
			credited_paise: 10_000,
			written_off_paise: 10_000,
			outstanding_paise: 70_000
		},
		{ seed: 'order-detail:receivable' }
	);

	it("is Go's receivable once invoiced, whatever the lists in hand would add up to", () => {
		q.order = ready({ ...order('delivered'), receivable });
		q.creditNotes = ready([
			fakeCreditNote({ order_id: U(10), invoice_id: U(30), amount_paise: 99_000 })
		]);
		q.writeOffs = ready([fakeWriteOff({ order_id: U(10), amount_paise: 99_000 })]);
		render();
		expect(target.querySelector('[data-testid="order-paid"]')?.textContent).toMatch(
			/Due ₹700(\.00)?$/
		);
	});

	it("names the bounce charges inside it, as Go's receivable carries them (GOR-M14)", () => {
		q.order = ready({
			...order('delivered'),
			receivable: { ...receivable, charges_paise: 50_000, outstanding_paise: 120_000 }
		});
		render();
		expect(target.querySelector('[data-testid="order-paid"]')?.textContent).toMatch(
			/Due ₹1,200\.00 \(incl\. ₹500\.00 bounce charges\)$/
		);
	});

	it('is the total less what was received before the invoice', () => {
		q.order = ready({ ...order('confirmed'), receivable: undefined });
		render();
		expect(target.querySelector('[data-testid="order-paid"]')?.textContent).toMatch(
			/Due ₹975(\.00)?$/
		);
	});

	const refundButton = () =>
		[...target.querySelectorAll('button')].find((b) => /^\s*Refund\s*$/.test(b.textContent ?? ''));

	it('Refund is offered for an invoice that holds more than it bills', () => {
		held.set = new Set([P.ordersOrdersRead, P.ordersPaymentsRead, P.ordersPaymentsRecord]);
		q.order = ready({
			...order('delivered'),
			receivable: { ...receivable, outstanding_paise: -25_000 }
		});
		render();
		expect(refundButton()).toBeDefined();
	});

	it('Refund is not offered while something is owed', () => {
		q.order = ready({ ...order('delivered'), receivable });
		render();
		expect(refundButton()).toBeUndefined();
	});

	it('is not said when Go sends no receivable (a caller who cannot read invoices), and Record receipt waits for it', () => {
		held.set = new Set([P.ordersOrdersRead, P.ordersPaymentsRead, P.ordersPaymentsRecord]);
		q.order = ready({ ...order('delivered'), receivable: undefined });
		render();
		// what was paid is Go's figure once invoiced: unknown to this caller, so no figure is guessed from the rows
		expect(text()).not.toContain('Paid');
		expect(text()).not.toContain('Due');
		expect(
			[...target.querySelectorAll('button')].some((b) => /Record receipt/.test(b.textContent ?? ''))
		).toBe(false);
	});
});

describe('the invoice and credit notes', () => {
	it("print each credit note by line and head, as Go answered it, beside the invoice's own line", () => {
		q.invoice = ready(
			fakeInvoice({
				id: U(30),
				order_id: U(10),
				items: [fakeOrderLine({ description: 'Amoxil 500', quantity: 10, unit_sale_paise: 12_500 })]
			})
		);
		q.creditNotes = ready([
			fakeCreditNote({
				order_id: U(10),
				invoice_id: U(30),
				number_display: 'CN-0007',
				lines: [
					fake(CreditNoteLineDto, {
						line: 0,
						hsn_code: '30049099',
						gst_rate_bps: 1800,
						taxable_value_paise: 25_000,
						cgst_paise: 2_250,
						sgst_paise: 2_250,
						igst_paise: 0
					})
				]
			})
		]);
		render();
		const lines = target.querySelector('[data-testid="credit-note-lines"]');
		expect(lines?.textContent).toContain('Amoxil 500');
		expect(lines?.textContent).toContain('HSN 30049099');
		expect(lines?.textContent).toContain('₹22.50');
		expect(lines?.textContent).toContain('Taxable value');
	});

	it('show their loading and failed states', () => {
		q.invoice = pending();
		q.creditNotes = failed();
		render();
		const invoice = section('invoice');
		expect(invoice?.querySelector('[role="status"]')).not.toBeNull();
		expect(invoice?.querySelector('[role="alert"], [data-slot="alert"]')).not.toBeNull();
	});
});

describe('the title', () => {
	it("is the order's number when Go sends no customer name (the lead is gone)", () => {
		q.order = ready({ ...order('confirmed'), customer_name: '' });
		render();
		expect(target.querySelector('[data-testid="order-title"]')?.textContent?.trim()).toBe(
			'SO-0412'
		);
	});
});

describe('an invoice Go refuses for a missing field (422 missing_field)', () => {
	it('names the record and the field on the order, never Go’s text', () => {
		q.invoiceError = ApiError.fromResponse(new Response(null, { status: 422 }), {
			error: 'missing_field',
			message: 'add mrp to PCM-2211 to continue invoicing',
			missing: {
				kind: 'batch',
				record_id: U(50),
				record_name: 'PCM-2211',
				field: 'mrp',
				action: 'invoicing'
			}
		});
		q.order = ready(order('packed'));
		render();
		const failure = target.querySelector('[data-testid="invoice-failure"]');
		expect(failure?.textContent).toContain('Add an MRP to batch PCM-2211 to invoice it');
		expect(failure?.textContent).not.toContain('continue invoicing');
	});
});
