/** What a receipt says about itself: its badge, and what it is (or was) the token of. */
import { describe, expect, it } from 'vitest';
import { earmarkText, orderEffectText, receiptState } from '#lib/features/credit/view-models.ts';
import { fake, fakeReceiptRow } from '../../../support/fake/vitest.ts';
import { OrderEffectDto } from '#lib/api/generated/contract/orders.ts';

describe('what a receipt says it is', () => {
	it.each([
		['pending', undefined, 'Waiting for its order'],
		['held', undefined, 'Advance of its order'],
		['applied', undefined, 'Advance, set against the invoice'],
		['released', 'order_cancelled', 'The order was cancelled. The money is on account.'],
		[
			'released',
			'token_already_recorded',
			'The order already had an advance. The money is on account.'
		],
		['released', 'order_not_awaiting_token', 'The order had moved on. The money is on account.'],
		['released', 'receipt_cancelled', 'The receipt was cancelled.'],
		['released', undefined, null],
		['none', undefined, null]
	] as const)('earmark %s (%s)', (earmark, earmark_reason, text) => {
		expect(earmarkText({ earmark, earmark_reason })).toBe(text);
	});

	it('is Cancelled first, then Waiting, Token, what is left on account, or Applied', () => {
		const state = (over: Record<string, unknown>) =>
			receiptState(fakeReceiptRow({ cancelled_at: undefined, ...over }));
		expect(state({ cancelled_at: '2026-12-01T10:00:00Z', earmark: 'pending' }).label).toBe(
			'Cancelled'
		);
		expect(state({ earmark: 'pending' }).label).toBe('Waiting');
		expect(state({ earmark: 'held' }).label).toBe('Advance');
		expect(state({ earmark: 'none', on_account_paise: 12_300 }).label).toBe('On account ₹123.00');
		expect(state({ earmark: 'none', on_account_paise: 0 }).label).toBe('Applied');
	});
});

describe('what a receipt cancel did to its order', () => {
	const effect = (over: Record<string, unknown>) => fake(OrderEffectDto, over);
	it.each([
		[{ status: 'pending' }, 'Changing the order…'],
		[
			{ status: 'applied', order_state: 'quotation_approved' },
			'The order went back to its quotation.'
		],
		[{ status: 'applied', order_state: 'cancelled' }, 'The order was cancelled.'],
		[{ status: 'applied', order_state: 'confirmed' }, 'The order stays without an advance.'],
		[{ status: 'failed', reason: 'order_moved_on' }, 'The order did not change: it had moved on.'],
		[
			{ status: 'failed', reason: 'money_changed' },
			'The order did not change: its money had changed.'
		]
	])('%j', (over, text) => {
		expect(orderEffectText(effect(over))).toBe(text);
	});
});
