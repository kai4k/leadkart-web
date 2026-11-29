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
	paymentsEnabled: [] as boolean[]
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
	generateInvoiceMutation: mutation,
	cancelOrderMutation: mutation,
	recordPaymentMutation: mutation,
	recordTokenPaymentMutation: mutation,
	packOrderMutation: mutation,
	mintCreditNoteMutation: mutation
}));

import OrderDetail from '#lib/features/orders/components/OrderDetail.svelte';
import {
	fakeCreditNote,
	fakeInvoice,
	fakeOrder,
	fakeOrderLine,
	fakePayment,
	fakeWriteOff
} from '../../../support/fake/vitest.ts';
type OrderState = ReturnType<typeof fakeOrder>['state'];
import { P } from '#lib/features/auth/permissions.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
// 10 packs at ₹125 and 12% GST: ₹1,400 in all (the bill's money is generated from its lines)
const order = (state: OrderState) =>
	fakeOrder({
		id: U(10),
		number_display: 'SO-0412',
		customer_name: 'Gupta Pharma',
		state,
		items: [fakeOrderLine({ quantity: 10, unit_sale_paise: 12_500, gst_rate_bps: 1200 })]
	});
const payment = (amount: number) =>
	fakePayment({ order_id: U(10), kind: 'token', method: 'card_offline', amount_paise: amount });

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
		expect(section('payments')?.textContent).toContain('Token · Card (machine)');
	});
});

describe('what is due', () => {
	it('takes the credit notes off, as Go counts receivables', () => {
		q.creditNotes = ready([
			fakeCreditNote({ order_id: U(10), invoice_id: U(30), amount_paise: 20_000 })
		]);
		render();
		expect(target.querySelector('[data-testid="order-paid"]')?.textContent).toMatch(
			/Due ₹700(\.00)?$/
		);
	});

	it('takes the posted write-offs off too', () => {
		q.writeOffs = ready([fakeWriteOff({ order_id: U(10), amount_paise: 20_000 })]);
		render();
		expect(target.querySelector('[data-testid="order-paid"]')?.textContent).toMatch(
			/Due ₹700(\.00)?$/
		);
	});

	it('is not said while the credit notes are still loading, and Record payment waits for it', () => {
		held.set.add(P.ordersPaymentsRecord);
		q.creditNotes = pending();
		render();
		expect(text()).not.toContain('Due');
		expect(
			[...target.querySelectorAll('button')].some((b) => /Record payment/.test(b.textContent ?? ''))
		).toBe(false);
	});

	it('is not said to a caller who cannot read the credit notes of an invoiced order', () => {
		held.set = new Set([P.ordersOrdersRead, P.ordersPaymentsRead]);
		render();
		expect(text()).toContain('Paid');
		expect(text()).not.toContain('Due');
	});
});

describe('the invoice and credit notes', () => {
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
