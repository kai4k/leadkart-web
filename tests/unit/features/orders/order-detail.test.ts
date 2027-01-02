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
	picking: undefined as unknown,
	// the order's write-offs (they count as settled in what is due)
	writeOffs: undefined as unknown,
	paymentsEnabled: [] as boolean[],
	/** what the invoice's generation last failed with */
	invoiceError: null as unknown,
	/** what packing last failed with */
	packError: null as unknown
}));
// the three Try again mutations: what each was asked, and under which command id
const retries = vi.hoisted(() => {
	const step = () => ({
		isPending: false,
		isError: false,
		error: null as unknown,
		mutate: () => {},
		mutateAsync: vi.fn(async () => {}),
		reset: () => {}
	});
	return {
		token: step(),
		stock: step(),
		reserve: step(),
		cancel: step(),
		confirm: step(),
		restock: step(),
		unwriteOff: step(),
		unrefund: step(),
		step
	};
});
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
	pickingListQuery: () => q.picking,
	postWriteOffMutation: mutation,
	reverseWriteOffMutation: () => retries.unwriteOff,
	reverseRefundMutation: () => retries.unrefund,
	confirmOrderMutation: () => retries.confirm,
	completeOrderMutation: mutation,
	generateInvoiceMutation: () => ({ ...mutation(), error: q.invoiceError }),
	cancelOrderMutation: mutation,
	retryStockReleaseMutation: () => retries.stock,
	retryRestockMutation: () => retries.restock,
	retryStockReservationMutation: () => retries.reserve,
	retryOrderCancellationMutation: () => retries.cancel,
	packOrderMutation: () => ({ ...mutation(), error: q.packError }),
	mintCreditNoteMutation: mutation
}));

// the receipts of the order the section lists, and the one Try again of a receipt that waits
const receipts = vi.hoisted(() => ({ items: [] as unknown[], more: false }));
vi.mock('#lib/features/credit/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	recordReceiptMutation: mutation,
	loadRecordReceiptSheet: () => import('../../stubs/PropsJson.svelte'),
	retryReceiptMutation: () => retries.token,
	receiptsList: () => ({
		get items() {
			return receipts.items;
		},
		get state() {
			return receipts.items.length === 0 ? 'empty' : 'ready';
		},
		get hasNextPage() {
			return receipts.more;
		},
		sentinelRef: null,
		query: { fetchNextPage: vi.fn() }
	})
}));

import OrderDetail from '#lib/features/orders/components/OrderDetail.svelte';
import {
	CreditNoteLineDto,
	OrderReceivableDto,
	StockShortfallDto
} from '#lib/api/generated/openapi-zod.ts';
import {
	fake,
	fakeCreditNote,
	fakeInvoice,
	fakeOrder,
	fakeOrderLine,
	fakeOrderToken,
	fakePayment,
	fakeReceiptRow,
	fakeWriteOff
} from '../../../support/fake/vitest.ts';
type OrderState = ReturnType<typeof fakeOrder>['state'];
import { P } from '#lib/features/auth/permissions.ts';
import { ApiError } from '#lib/api/api-errors.ts';
import { drained, until } from '../../helpers/wait.ts';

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
	q.picking = ready([]);
	q.paymentsEnabled = [];
	q.invoiceError = null;
	q.packError = null;
	receipts.items = [];
	for (const r of [
		retries.token,
		retries.stock,
		retries.reserve,
		retries.cancel,
		retries.confirm,
		retries.restock,
		retries.unwriteOff,
		retries.unrefund
	])
		r.mutateAsync.mockClear();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

function render() {
	component = mount(OrderDetail, { target, props: { id: U(10) } });
	flushSync();
}
const section = (name: string) => target.querySelector(`[data-testid="order-${name}"]`);
const text = () => target.textContent ?? '';

describe('the picking list', () => {
	const held1 = {
		product_name: 'Amox 500',
		batch_number: 'B7',
		expiry_date: '2028-03-31T00:00:00Z',
		quantity: 12
	};

	it('lists the batches to take off the shelf for a confirmed order', () => {
		q.order = ready(order('confirmed'));
		q.picking = ready([held1]);
		render();
		expect(target.querySelector('[data-testid="picking-list"]')?.textContent).toContain('Batch B7');
	});

	it('is not shown once the order is dispatched', () => {
		q.picking = ready([held1]);
		render();
		expect(target.querySelector('[data-testid="picking-list"]')).toBeNull();
	});
});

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

describe('what the order waits for by event', () => {
	const stalledAt = '2026-12-01T10:00:00Z';
	const withToken = (over: Record<string, unknown>) =>
		fakeOrder({
			...order('quotation_approved'),
			advance: {
				mode: 'percent',
				required_paise: 50_000,
				paid_paise: 0,
				met: false,
				waived: false
			},
			token: {
				kind: 'receipt',
				receipt_id: U(40),
				number: 'RCT-0007',
				amount_paise: 50_000,
				applied_paise: 0,
				earmark: 'pending',
				applying: false,
				stalled: false,
				...over
			}
		});

	it('says it is taking the token, and says no amount is final', () => {
		q.order = ready(withToken({}));
		render();
		expect(section('progress')?.textContent ?? target.textContent).toContain('Taking the advance…');
		expect(section('paid-waiting')).not.toBeNull();
		expect(section('paid')).toBeNull();
		expect(target.querySelector('[data-testid="order-progress"]')).not.toBeNull();
	});

	const buttonNamed = (name: RegExp) =>
		[...target.querySelectorAll('button')].find((b) => name.test(b.textContent ?? ''));

	it('offers no second token while the first is being taken, and says why', () => {
		held.set = new Set([P.ordersOrdersRead, P.ordersPaymentsRead, P.ordersPaymentsRecord]);
		q.order = ready(withToken({}));
		render();
		expect(buttonNamed(/Record advance/)).toBeUndefined();
		expect(target.querySelector('[data-testid="token-waiting"]')?.textContent).toContain(
			'Taking the advance…'
		);
	});

	const owing = fake(
		OrderReceivableDto,
		{ billed_paise: 140_000, received_paise: 50_000, outstanding_paise: 70_000 },
		{ seed: 'order-detail:waits-receivable' }
	);
	const invoicedOrder = (over: Record<string, unknown> = {}) =>
		fakeOrder({ ...order('delivered'), invoice_id: U(30), receivable: owing, ...over });

	it('offers a balance receipt once the invoice is open', () => {
		held.set = new Set([P.ordersOrdersRead, P.ordersPaymentsRead, P.ordersPaymentsRecord]);
		q.order = ready(invoicedOrder());
		render();
		expect(buttonNamed(/Record receipt/)).toBeDefined();
	});

	it('offers no balance receipt, and prefills no stale due, while the token is set against the invoice', () => {
		held.set = new Set([P.ordersOrdersRead, P.ordersPaymentsRead, P.ordersPaymentsRecord]);
		q.order = ready(invoicedOrder({ token: withToken({ earmark: 'held', applying: true }).token }));
		render();
		expect(buttonNamed(/Record receipt/)).toBeUndefined();
	});

	it('offers no Try again while the wait is young', () => {
		q.order = ready(withToken({}));
		render();
		expect(target.textContent).not.toContain('Try again');
	});

	it('offers Try again once Go calls the token stalled, and asks the receipt again under one command id', async () => {
		q.order = ready(withToken({ stalled: true }));
		held.set = new Set([...held.set, P.ordersPaymentsRecord]);
		render();
		const again = [...target.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Try again'
		);
		expect(again).toBeDefined();
		again!.click();
		flushSync();
		await vi.waitFor(() => expect(retries.token.mutateAsync).toHaveBeenCalled());
		expect(retries.token.mutateAsync).toHaveBeenCalledWith({
			id: U(40),
			commandId: expect.stringMatching(/^[0-9a-f-]{36}$/)
		});
	});

	it('does not offer Try again to a caller who may not record payments', () => {
		q.order = ready(withToken({ stalled: true }));
		render();
		expect(target.textContent).toContain('taking longer than usual');
		expect(
			[...target.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Try again')
		).toBe(false);
	});

	it('says the stock is being released, and blocks Confirm with the reason', () => {
		held.set = new Set([...held.set, P.ordersOrdersManage]);
		q.order = ready(
			fakeOrder({
				...order('token_paid'),
				stock_release: { requested_at: stalledAt, stalled: false }
			})
		);
		render();
		expect(target.textContent).toContain('Releasing stock…');
		expect(target.querySelector('[data-testid="confirm-blocked"]')?.textContent).toContain(
			'Stock is still being released'
		);
	});

	it('offers Try again for a stalled stock release to a caller who manages orders', async () => {
		held.set = new Set([...held.set, P.ordersOrdersManage]);
		q.order = ready(
			fakeOrder({
				...order('token_paid'),
				stock_release: { requested_at: stalledAt, stalled: true }
			})
		);
		render();
		[...target.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === 'Try again')!
			.click();
		await vi.waitFor(() => expect(retries.stock.mutateAsync).toHaveBeenCalled());
		expect(retries.stock.mutateAsync).toHaveBeenCalledWith({
			id: U(10),
			commandId: expect.stringMatching(/^[0-9a-f-]{36}$/)
		});
	});

	it('lists the receipts of the order, the token among them, each saying what it is', () => {
		receipts.items = [
			fakeReceiptRow({
				id: U(41),
				number: 'RCT-0007',
				amount_paise: 50_000,
				earmark: 'held',
				cancelled_at: undefined,
				on_account_paise: 0
			})
		];
		render();
		expect(section('payments')?.textContent).toContain('RCT-0007');
		expect(section('payments')?.textContent).toContain('Advance of its order');
	});

	it("loads the order's receipts past the first page", () => {
		receipts.more = true;
		q.order = ready(order('confirmed'));
		render();
		expect(section('payments')?.textContent).toContain('Load more');
		receipts.more = false;
	});

	it('keeps the list footer once the last page is there, so focus has somewhere to go', () => {
		receipts.items = [fakeReceiptRow({ id: U(41), number: 'RCT-0007', cancelled_at: undefined })];
		q.order = ready(order('confirmed'));
		render();
		expect(section('payments')?.textContent).toContain('End of list');
		receipts.items = [];
	});

	it('offers no Load more when every receipt is there', () => {
		q.order = ready(order('confirmed'));
		render();
		expect(section('payments')?.textContent).not.toContain('Load more');
	});

	it('names a receipt that is still waiting, with the day it began', () => {
		q.order = ready(
			fakeOrder({
				...order('quotation_approved'),
				stalled_receipts: [
					{ receipt_id: U(42), number: 'RCT-0009', earmark: 'pending', waiting_since: stalledAt }
				]
			})
		);
		render();
		expect(section('payments')?.textContent).toContain('RCT-0009 · still waiting since');
	});

	it('says so when Try again for a waiting receipt is refused', () => {
		retries.token.error = new Error('refused');
		q.order = ready(
			fakeOrder({
				...order('quotation_approved'),
				stalled_receipts: [
					{ receipt_id: U(42), number: 'RCT-0009', earmark: 'pending', waiting_since: stalledAt }
				]
			})
		);
		render();
		expect(
			section('payments')?.querySelector('[data-testid="order-receipt-retry-error"]')
		).not.toBeNull();
		retries.token.error = null;
	});

	it('keeps the command id of each waiting receipt while another one is answered', async () => {
		held.set = new Set([...held.set, P.ordersPaymentsRecord]);
		q.order = ready(
			fakeOrder({
				...order('quotation_approved'),
				stalled_receipts: [
					{ receipt_id: U(42), number: 'RCT-0009', earmark: 'pending', waiting_since: stalledAt },
					{ receipt_id: U(43), number: 'RCT-0010', earmark: 'pending', waiting_since: stalledAt }
				]
			})
		);
		let answerA: () => void = () => {};
		retries.token.mutateAsync
			.mockImplementationOnce(() => new Promise<void>((done) => (answerA = done)))
			.mockRejectedValueOnce(new Error('lost'));
		render();
		const again = () =>
			[...(section('payments')?.querySelectorAll('button') ?? [])].filter(
				(b) => b.textContent?.trim() === 'Try again'
			);
		again()[0]!.click();
		again()[1]!.click();
		await vi.waitFor(() => expect(retries.token.mutateAsync).toHaveBeenCalledTimes(2));
		answerA();
		await drained();
		again()[1]!.click();
		await vi.waitFor(() => expect(retries.token.mutateAsync).toHaveBeenCalledTimes(3));
		const calls = retries.token.mutateAsync.mock.calls as unknown as Array<[{ commandId: string }]>;
		expect(calls[2]![0].commandId).toBe(calls[1]![0].commandId);
		expect(calls[1]![0].commandId).not.toBe(calls[0]![0].commandId);
	});

	it('says a cancelled receipt did not take the order with it, and links the receipt', () => {
		q.order = ready(
			fakeOrder({
				...order('confirmed'),
				receipt_effects: [
					{
						receipt_id: U(43),
						receipt_number: 'RCT-0007',
						status: 'failed',
						reason: 'order_moved_on',
						order_state: 'confirmed',
						occurred_at: '2026-12-10T10:00:00Z'
					}
				]
			})
		);
		render();
		const note = section('payments')?.querySelector('[data-testid="order-receipt-effect"]');
		expect(note?.textContent?.replace(/\s+/g, ' ')).toContain(
			'RCT-0007 was cancelled on 10 Dec 2026, but this order did not follow.'
		);
		expect(note?.querySelector('a')?.getAttribute('href')).toContain('/payments/');
	});
});

describe('the advance and the dispatch gate', () => {
	const short = (over: Record<string, unknown> = {}) =>
		fakeOrder({
			...order('quotation_approved'),
			advance: {
				mode: 'percent',
				required_paise: 50_000,
				paid_paise: 10_000,
				met: false,
				waived: false
			},
			...over
		});
	const named = (name: string) =>
		[...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
	const allow = (...more: string[]) => (held.set = new Set([...held.set, ...more]));
	const tray = () => target.querySelector('[data-testid="advance-tray"]');

	it('says what is received of the advance, and opens the sheet prefilled with the shortfall', async () => {
		allow(P.ordersPaymentsRecord);
		q.order = ready(short());
		render();
		expect(tray()?.textContent).toContain('100');
		named('Record advance')!.click();
		flushSync();
		const sheet = () =>
			document.body.querySelector('[data-probe-json]')?.getAttribute('data-probe-json') ?? '';
		await vi.waitFor(() => expect(sheet()).toContain(`"earmarkOrderId":"${U(10)}"`));
		expect(sheet()).toContain('"amountPaise":40000');
	});

	it('confirms without the advance with the reason, for a caller who may override', async () => {
		allow(P.ordersOrdersManage, P.ordersCreditOverride);
		q.order = ready(short());
		render();
		named('Confirm without advance')!.click();
		flushSync();
		const reason = document.body.querySelector<HTMLTextAreaElement | HTMLInputElement>(
			'[name="reason"]'
		)!;
		reason.value = 'Trusted buyer';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		named('Confirm order')!.click();
		await vi.waitFor(() =>
			expect(retries.confirm.mutateAsync).toHaveBeenCalledWith({
				commandId: expect.any(String),
				id: U(10),
				override_reason: 'Trusted buyer'
			})
		);
	});

	it('offers no confirm without advance while the advance is being taken', () => {
		allow(P.ordersOrdersManage, P.ordersCreditOverride);
		q.order = ready(
			short({
				token: fakeOrderToken({
					kind: 'receipt',
					receipt_id: U(40),
					number: 'RCT-0007',
					amount_paise: 50_000,
					earmark: 'pending',
					stalled: false
				})
			})
		);
		render();
		expect(named('Confirm without advance')).toBeUndefined();
	});

	it("caps the override reason at Go's 300 characters", () => {
		allow(P.ordersOrdersManage, P.ordersCreditOverride);
		q.order = ready(short());
		render();
		named('Confirm without advance')!.click();
		flushSync();
		expect(document.body.querySelector('[name="reason"]')?.getAttribute('maxlength')).toBe('300');
	});

	it('offers no confirm without advance to a caller who may not override', () => {
		allow(P.ordersOrdersManage);
		q.order = ready(short());
		render();
		expect(named('Confirm without advance')).toBeUndefined();
	});

	it('at token_paid and short, links the receipt to cancel first', () => {
		allow(P.ordersOrdersManage, P.ordersPaymentsRecord);
		q.order = ready(
			short({
				state: 'token_paid',
				token: fakeOrderToken({
					kind: 'receipt',
					receipt_id: U(40),
					number: 'RCT-0007',
					amount_paise: 10_000,
					earmark: 'held',
					stalled: false
				})
			})
		);
		render();
		expect(tray()?.querySelector('a')?.getAttribute('href')).toContain('/payments/');
		expect(named('Record advance')).toBeUndefined();
	});

	it('says what dispatch waits for on an invoiced order', () => {
		q.order = ready(
			fakeOrder({
				...order('invoiced'),
				dispatch_gate: {
					rule: 'full_payment',
					met: false,
					needed_paise: 140_000,
					counted_paise: 50_000,
					cheques_in_hand_paise: 0
				}
			})
		);
		render();
		expect(target.querySelector('[data-testid="dispatch-gate-tray"]')).not.toBeNull();
	});
});

describe('the stock of an order', () => {
	const withStock = (over: Record<string, unknown>) =>
		fakeOrder({
			...order('confirmed'),
			stock_state: 'short',
			stock: { state: 'short', stalled: false, shortfalls: [], ...over }
		});
	const tray = () => target.querySelector('[data-testid="stock-tray"]');
	const again = () =>
		[...(tray()?.querySelectorAll('button') ?? [])].find(
			(b) => b.textContent?.trim() === 'Try again'
		);

	it('says what is short and tries again', async () => {
		held.set.add(P.ordersOrdersManage);
		q.order = ready(
			withStock({
				shortfalls: [
					fake(StockShortfallDto, {
						sku: 'PCM-650',
						description: 'Paracetamol 650',
						requested_quantity: 20,
						available_quantity: 5
					})
				]
			})
		);
		render();
		expect(tray()?.textContent).toContain('Stock is short');
		expect(tray()?.textContent).toContain('5 of 20 in stock');
		again()!.click();
		await vi.waitFor(() =>
			expect(retries.reserve.mutateAsync).toHaveBeenCalledWith({
				id: U(10),
				commandId: expect.any(String)
			})
		);
	});

	it('offers no try again to a reader', () => {
		q.order = ready(withStock({}));
		render();
		expect(tray()).not.toBeNull();
		expect(again()).toBeUndefined();
	});

	it('says it is reserving, and offers try again only once it stalled', () => {
		held.set.add(P.ordersOrdersManage);
		q.order = ready(withStock({ state: 'awaiting' }));
		render();
		expect(tray()?.textContent).toContain('Reserving stock…');
		expect(again()).toBeUndefined();
	});

	it('shows no stock tray for a held order', () => {
		q.order = ready(withStock({ state: 'held' }));
		render();
		expect(tray()).toBeNull();
	});
});

describe('stock inside the no-sale window', () => {
	const refused = () =>
		ApiError.fromResponse(new Response(null, { status: 409 }), { error: 'order_stock_expired' });
	const another = () =>
		[...document.body.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Pick another batch'
		);
	const picked = () =>
		vi.waitFor(() =>
			expect(retries.reserve.mutateAsync).toHaveBeenCalledWith({
				id: U(10),
				commandId: expect.any(String)
			})
		);

	it('a refused invoice offers another batch', async () => {
		held.set.add(P.ordersOrdersManage);
		q.order = ready(order('packed'));
		q.invoiceError = refused();
		render();
		another()!.click();
		await picked();
	});

	it('a refused pack offers another batch', async () => {
		held.set.add(P.ordersOrdersManage);
		q.order = ready(fakeOrder({ ...order('confirmed'), stock_state: 'held' }));
		q.packError = refused();
		render();
		[...document.body.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === 'Pack order')!
			.click();
		flushSync();
		another()!.click();
		await picked();
	});
});

describe('goods a credit note takes back', () => {
	const note = (restock: { stalled: boolean; restocked_at?: string }) =>
		fakeCreditNote({
			id: U(50),
			restock: { requested_at: '2026-10-01T10:00:00Z', restocked_at: undefined, ...restock }
		});
	const tray = () => target.querySelector('[data-testid="restock-progress"]');
	const again = () =>
		[...target.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Try again');

	it('says they are still going back into stock, with no Try again while the wait is young', async () => {
		held.set = new Set([...held.set, P.ordersOrdersManage]);
		q.creditNotes = ready([note({ stalled: false })]);
		render();
		await vi.waitFor(() => expect(tray()?.textContent).toContain('go back into stock'));
		expect(again()).toBeUndefined();
	});

	it('offers Try again once stalled to a caller who manages orders, and asks for this note', async () => {
		held.set = new Set([...held.set, P.ordersOrdersManage]);
		q.creditNotes = ready([note({ stalled: true })]);
		render();
		await vi.waitFor(() => expect(again()).toBeDefined());
		again()!.click();
		await vi.waitFor(() =>
			expect(retries.restock.mutateAsync).toHaveBeenCalledWith({
				id: U(50),
				commandId: expect.stringMatching(/^[0-9a-f-]{36}$/)
			})
		);
	});

	it('offers no Try again to a caller who does not manage orders', async () => {
		q.creditNotes = ready([note({ stalled: true })]);
		render();
		await vi.waitFor(() => expect(tray()).not.toBeNull());
		expect(again()).toBeUndefined();
	});

	it('says nothing once they are back', () => {
		q.creditNotes = ready([note({ stalled: false, restocked_at: '2026-10-01T10:05:00Z' })]);
		render();
		expect(tray()).toBeNull();
	});
});

describe('taking back money recorded by mistake', () => {
	const button = (label: string) =>
		[...document.querySelectorAll<HTMLButtonElement>('button')].filter(
			(b) => b.textContent?.replace(/\s+/g, ' ').trim() === label
		);
	async function confirmWith(label: string, reason: string) {
		await until(() => expect(document.querySelector('textarea[name="reason"]')).not.toBeNull());
		const box = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
		box.value = reason;
		box.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		document
			.querySelector('[role="alertdialog"]')!
			.querySelectorAll('button')
			.forEach((b) => b.textContent?.trim() === label && b.click());
		flushSync();
	}
	const writeOff = (n: number, over: Parameters<typeof fakeWriteOff>[0] = {}) =>
		fakeWriteOff({
			id: U(n),
			order_id: U(10),
			reverses_id: undefined,
			reversed_by_id: undefined,
			...over
		});

	it('an approver reverses a standing write-off, never a reversal or a reversed one', async () => {
		held.set.add(P.ordersWriteOffsApprove);
		q.writeOffs = ready([
			writeOff(41),
			writeOff(42, { reversed_by_id: U(43) }),
			writeOff(43, { reverses_id: U(42) })
		]);
		render();
		expect(button('Reverse')).toHaveLength(1);
		expect(text()).toContain('Write-off reversal');
		expect(text()).toContain('Reversed');
		button('Reverse')[0]!.click();
		await confirmWith('Reverse write-off', 'Posted on the wrong order');
		await until(() =>
			expect(retries.unwriteOff.mutateAsync).toHaveBeenCalledWith({
				id: U(10),
				writeOffId: U(41),
				req: { reason: 'Posted on the wrong order' },
				commandId: expect.any(String)
			})
		);
	});

	it('is not offered without orders.write_offs.approve', () => {
		q.writeOffs = ready([writeOff(41)]);
		render();
		expect(button('Reverse')).toHaveLength(0);
	});

	const refund = (n: number, over: Parameters<typeof fakePayment>[0] = {}) =>
		fakePayment({
			id: U(n),
			order_id: U(10),
			kind: 'refund',
			method: 'card_offline',
			reverses_payment_id: undefined,
			...over
		});

	it('a recorder takes back a refund once, and a short reason is refused before it is sent', async () => {
		held.set.add(P.ordersPaymentsRecord);
		q.payments = ready([
			refund(51),
			refund(52),
			refund(53, { kind: 'refund_reversal', reverses_payment_id: U(52) })
		]);
		render();
		expect(button('Take back')).toHaveLength(1);
		expect(text()).toContain('Refund taken back');
		button('Take back')[0]!.click();
		await confirmWith('Take back refund', 'short');
		expect(retries.unrefund.mutateAsync).not.toHaveBeenCalled();
		await confirmWith('Take back refund', 'The money was never paid');
		await until(() =>
			expect(retries.unrefund.mutateAsync).toHaveBeenCalledWith({
				id: U(10),
				paymentId: U(51),
				req: { reason: 'The money was never paid' },
				commandId: expect.any(String)
			})
		);
	});
});
