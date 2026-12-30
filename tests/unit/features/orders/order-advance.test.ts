import { describe, expect, it } from 'vitest';
import {
	advanceShortfall,
	advanceTray,
	dispatchGateTray,
	nextOrderAction,
	orderStones
} from '#lib/features/orders/order-advance.ts';
import { formatMoney } from '#lib/utils/format.ts';
import { OrderAdvanceDto, OrderDispatchGateDto } from '#lib/api/generated/openapi-zod.ts';
import { fake } from '../../../support/fake/vitest.ts';

type Order = Parameters<typeof nextOrderAction>[0];
const fakeAdvance = (over: Partial<NonNullable<Order['advance']>> = {}) =>
	fake(
		OrderAdvanceDto,
		{ mode: 'fixed', required_paise: 50_000, paid_paise: 0, met: false, waived: false, ...over },
		{ seed: 'advance' }
	);
const none = fakeAdvance({ mode: 'none', required_paise: 0, met: true });
const order = (state: Order['state'], over: Partial<Order> = {}): Order => ({
	state,
	stock_state: 'none',
	advance: none,
	...over
});
const keys = (o: Order) => orderStones(o).map((s) => s.key);

describe('orderStones', () => {
	it('no advance due skips the Advance paid stone', () => {
		expect(keys(order('quotation_approved'))).not.toContain('token_paid');
		expect(keys(order('confirmed', { advance: undefined }))).not.toContain('token_paid');
	});

	it('an advance due keeps the Advance paid stone', () => {
		const stones = orderStones(order('quotation_approved', { advance: fakeAdvance() }));
		expect(stones.map((s) => s.key)).toContain('token_paid');
		expect(stones.find((s) => s.key === 'token_paid')?.label).toBe('Advance paid');
	});

	it('an order that stood on or passed the stone keeps it', () => {
		expect(keys(order('token_paid'))).toContain('token_paid');
		const passed = order('packed', {
			advance: fakeAdvance({ required_paise: 0, paid_paise: 100 })
		});
		expect(keys(passed)).toContain('token_paid');
	});
});

describe('nextOrderAction', () => {
	it('Record advance while the advance is short', () => {
		expect(nextOrderAction(order('quotation_approved', { advance: fakeAdvance() }))).toEqual({
			key: 'advance',
			label: 'Record advance'
		});
	});

	it('Confirm order when no advance is due', () => {
		expect(nextOrderAction(order('quotation_approved'))).toEqual({
			key: 'confirm',
			label: 'Confirm order'
		});
		expect(nextOrderAction(order('quotation_approved', { advance: undefined }))?.key).toBe(
			'confirm'
		);
	});

	it('a short advance at token_paid disables Confirm and never offers Record advance', () => {
		const short = order('token_paid', { advance: fakeAdvance({ paid_paise: 20_000 }) });
		expect(nextOrderAction(short)).toEqual({
			key: 'confirm',
			label: 'Confirm order',
			disabledReason: `The advance recorded is short: ${formatMoney(20_000)} of ${formatMoney(50_000)}`
		});
		const met = order('token_paid', { advance: fakeAdvance({ paid_paise: 50_000, met: true }) });
		expect(nextOrderAction(met)?.disabledReason).toBeUndefined();
	});

	it("never prints any_amount's one-paisa sentinel as a sum", () => {
		const any = fakeAdvance({ mode: 'any_amount', required_paise: 1 });
		expect(nextOrderAction(order('token_paid', { advance: any }))?.disabledReason).toBe(
			'No advance has been received.'
		);
		expect(advanceShortfall(order('quotation_approved', { advance: any }))).toBeUndefined();
		// confirmed against the sentinel, the company's mode changed since
		const snapshot = fakeAdvance({ mode: 'percent', required_paise: 1 });
		expect(advanceTray(order('confirmed', { advance: snapshot }))?.line).toBe(
			`Any advance received: ${formatMoney(0)}`
		);
		expect(advanceShortfall(order('quotation_approved', { advance: snapshot }))).toBeUndefined();
	});

	it('the advance sheet starts from the shortfall', () => {
		const part = fakeAdvance({ paid_paise: 20_000 });
		expect(advanceShortfall(order('quotation_approved', { advance: part }))).toBe(30_000);
	});

	it('Pack is disabled until the stock is held', () => {
		for (const stock_state of ['awaiting', 'short', 'none'] as const) {
			expect(nextOrderAction(order('confirmed', { stock_state }))?.disabledReason).toBe(
				'Pack waits until the stock is held.'
			);
		}
		expect(nextOrderAction(order('confirmed', { stock_state: 'held' }))).toEqual({
			key: 'pack',
			label: 'Pack order'
		});
	});

	it('the rest of the journey', () => {
		expect(nextOrderAction(order('packed'))?.key).toBe('invoice');
		expect(nextOrderAction(order('delivered'))?.key).toBe('complete');
		expect(nextOrderAction(order('invoiced'))).toBeNull();
	});
});

describe('advanceTray', () => {
	it('says what was received of what is due, amber while short', () => {
		expect(
			advanceTray(order('quotation_approved', { advance: fakeAdvance({ paid_paise: 20_000 }) }))
		).toEqual({
			line: `Advance ${formatMoney(20_000)} of ${formatMoney(50_000)} received`,
			tone: 'warning'
		});
		const met = fakeAdvance({ paid_paise: 50_000, met: true });
		expect(advanceTray(order('confirmed', { advance: met }))?.tone).toBe('neutral');
	});

	it('any amount names no sum due', () => {
		const any = fakeAdvance({ mode: 'any_amount', required_paise: 1, paid_paise: 500, met: true });
		expect(advanceTray(order('token_paid', { advance: any }))?.line).toBe(
			`Any advance received: ${formatMoney(500)}`
		);
	});

	it('says who waived it and why', () => {
		const waived = {
			...order('confirmed', { advance: fakeAdvance({ met: true, waived: true }) }),
			credit_override: {
				by_membership_id: 'm',
				by_name: 'Asha Rao',
				reason: 'old customer',
				at: '2026-11-12T10:40:00Z'
			}
		};
		expect(advanceTray(waived)?.waived).toMatch(/^Waived by Asha Rao: old customer \(.+\)$/);
	});

	it('nothing for a cancelled order no advance was paid or waived on', () => {
		expect(advanceTray(order('cancelled', { advance: fakeAdvance() }))).toBeNull();
		const paid = fakeAdvance({ paid_paise: 20_000 });
		expect(advanceTray(order('cancelled', { advance: paid }))).not.toBeNull();
		const waived = fakeAdvance({ met: true, waived: true });
		expect(advanceTray(order('cancelled', { advance: waived }))).not.toBeNull();
	});

	it('nothing when no advance is due', () => {
		expect(advanceTray(order('confirmed'))).toBeNull();
		expect(advanceTray(order('confirmed', { advance: undefined }))).toBeNull();
	});
});

describe('dispatchGateTray', () => {
	const gate = fake(
		OrderDispatchGateDto,
		{
			rule: 'full_payment',
			met: false,
			needed_paise: 90_000,
			counted_paise: 30_000,
			cheques_in_hand_paise: 0
		},
		{ seed: 'gate' }
	);

	it('words the shortfall by the rule', () => {
		expect(dispatchGateTray({ state: 'invoiced', dispatch_gate: gate })).toBe(
			`Dispatch waits for full payment: ${formatMoney(60_000)} due`
		);
		expect(
			dispatchGateTray({ state: 'invoiced', dispatch_gate: { ...gate, rule: 'advance_met' } })
		).toBe(`Dispatch waits for the advance: ${formatMoney(60_000)} due`);
	});

	it('names no sum while the invoice balance is not open', () => {
		const opening = { ...gate, needed_paise: 0, counted_paise: 0 };
		expect(dispatchGateTray({ state: 'invoiced', dispatch_gate: opening })).toBe(
			'Dispatch waits for full payment.'
		);
	});

	it("names no sum for any_amount's one-paisa sentinel", () => {
		const any = { ...gate, rule: 'advance_met' as const, needed_paise: 1, counted_paise: 0 };
		expect(dispatchGateTray({ state: 'invoiced', dispatch_gate: any })).toBe(
			'Dispatch waits for the advance.'
		);
	});

	it('says nothing when met, absent, or past invoiced', () => {
		expect(dispatchGateTray({ state: 'invoiced', dispatch_gate: { ...gate, met: true } })).toBe(
			null
		);
		expect(dispatchGateTray({ state: 'invoiced' })).toBeNull();
		expect(dispatchGateTray({ state: 'delivered', dispatch_gate: gate })).toBeNull();
	});
});
