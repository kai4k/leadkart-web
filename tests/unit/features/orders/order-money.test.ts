/**
 * What an order waits for by event (its token, its stock, its money's settlement, its invoice's balance): the first
 * step that holds, the words for it, and when Go calls it stalled.
 */
import { describe, expect, it } from 'vitest';
import {
	orderStatus,
	orderMoving,
	orderWait,
	orderWaitStalled,
	orderWaitText,
	type OrderWait
} from '#lib/features/orders/order-money.ts';
import { OrderStockDto } from '#lib/api/generated/openapi-zod.ts';
import { fake, fakeCancellation, fakeOrder, fakeOrderToken } from '../../../support/fake/vitest.ts';

type Order = ReturnType<typeof fakeOrder>;
const settled = (over: Partial<Order> = {}): Order =>
	fakeOrder({
		state: 'confirmed',
		token: undefined,
		stock_release: undefined,
		cancellation: undefined,
		receivable: undefined,
		stalled_receipts: undefined,
		...over
	});
const token = (over: Record<string, unknown>) =>
	fakeOrderToken(
		{
			kind: 'receipt',
			number: 'RCT-1',
			amount_paise: 1000,
			applied_paise: 0,
			applying: false,
			stalled: false,
			...over
		},
		// the tables below are built when the file loads, before any test runs
		{ seed: 'order-money.test: the token' }
	) as Order['token'];
const cancellation = (over: Record<string, unknown>) =>
	fakeCancellation(
		{
			money: 'refund',
			settlement: 'pending',
			kept_paise: 0,
			refunded_paise: 0,
			stalled: false,
			...over
		},
		{ seed: 'order-money.test: the cancellation' }
	) as Order['cancellation'];

describe('orderWait', () => {
	it.each<[string, Partial<Order>, boolean, OrderWait | null]>([
		['a token not taken yet', { token: token({ earmark: 'pending' }) }, false, 'token'],
		[
			'a token being set against the invoice',
			{ token: token({ earmark: 'held', applying: true }) },
			false,
			'applying'
		],
		[
			'stock being released',
			{ stock_release: { requested_at: '2026-12-01T10:00:00Z', stalled: false } },
			false,
			'stock'
		],
		[
			'a cancelled order whose money is settling',
			{ state: 'cancelled', cancellation: cancellation({}) },
			false,
			'settlement'
		],
		[
			'an invoiced order with no balance yet, for a reader of invoices',
			{ state: 'invoiced' },
			true,
			'receivable'
		],
		[
			'an invoiced order with no balance yet, for a caller who cannot read invoices',
			{ state: 'invoiced' },
			false,
			null
		],
		['a token that is held', { token: token({ earmark: 'held' }) }, true, null],
		[
			'a settled cancellation',
			{ state: 'cancelled', cancellation: cancellation({ settlement: 'settled' }) },
			true,
			null
		],
		['an order that waits for nothing', {}, true, null]
	])('%s', (_name, over, readsInvoices, expected) => {
		expect(orderWait(settled(over), readsInvoices)).toBe(expected);
	});

	it('names the first wait when two hold', () => {
		const o = settled({
			token: token({ earmark: 'pending' }),
			stock_release: { requested_at: '2026-12-01T10:00:00Z', stalled: false }
		});
		expect(orderWait(o, false)).toBe('token');
	});
});

describe('orderMoving', () => {
	const stock = (state: 'awaiting' | 'held' | 'short') =>
		fake(OrderStockDto, { state, stalled: false, shortfalls: [] });

	it('keeps reading while the stock is still being reserved', () => {
		const awaiting = settled({ stock: stock('awaiting') });
		expect(orderMoving(awaiting, false)).toBe(true);
		expect(orderStatus(awaiting)).not.toBe(orderStatus(settled({ stock: stock('held') })));
	});

	it('stops once the stock is held or short', () => {
		expect(orderMoving(settled({ stock: stock('held') }), false)).toBe(false);
		expect(orderMoving(settled({ stock: stock('short') }), false)).toBe(false);
	});
});

describe('the words and the stall', () => {
	it('says what each wait is for, as a thing still happening', () => {
		expect(orderWaitText('token')).toBe('Taking the advance…');
		expect(orderWaitText('applying')).toBe('Setting the advance against the invoice…');
		expect(orderWaitText('stock')).toBe('Releasing stock…');
		expect(orderWaitText('settlement')).toBe("Settling the customer's money…");
		expect(orderWaitText('receivable')).toBe("Opening the invoice's balance…");
	});

	it("reads each wait's own stall flag, and never stalls the opening of a balance", () => {
		const o = settled({
			token: token({ earmark: 'pending', stalled: true }),
			stock_release: { requested_at: '2026-12-01T10:00:00Z', stalled: true },
			cancellation: cancellation({ stalled: true })
		});
		expect(orderWaitStalled(o, 'token')).toBe(true);
		expect(orderWaitStalled(o, 'stock')).toBe(true);
		expect(orderWaitStalled(o, 'settlement')).toBe(true);
		expect(orderWaitStalled(o, 'receivable')).toBe(false);
		expect(orderWaitStalled(settled({ token: token({ earmark: 'pending' }) }), 'token')).toBe(
			false
		);
	});
});

describe('orderStatus', () => {
	it('changes when a wait ends, so the lists and the money are read again', () => {
		const waiting = settled({ token: token({ earmark: 'pending' }) });
		const done = settled({ token: token({ earmark: 'held' }) });
		expect(orderStatus(waiting)).not.toBe(orderStatus(done));
		expect(orderStatus(done)).toBe(orderStatus(settled({ token: token({ earmark: 'held' }) })));
	});
});
