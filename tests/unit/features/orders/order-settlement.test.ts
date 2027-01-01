/**
 * How a cancelled order's money ended: kept, refunded, did not move (with Go's reason), or returned by the bank
 * afterwards. A settlement still on its way is the order's wait tray, never drawn here.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';

const held = vi.hoisted(() => ({ set: new Set<string>() }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: (...p: string[]) => p.some((x) => held.set.has(x)) }
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import { P } from '#lib/features/auth/permissions.ts';
import { fakeCancellation } from '../../../support/fake/vitest.ts';
import OrderSettlement from '#lib/features/orders/components/OrderSettlement.svelte';

const LEAD = '00000000-0000-4000-8000-000000000003';
const RECEIPT = '00000000-0000-4000-8000-000000000009';
const cancellation = (over: Record<string, unknown>) =>
	fakeCancellation({
		money: 'keep_as_advance',
		settlement: 'settled',
		kept_paise: 0,
		refunded_paise: 0,
		stalled: false,
		...over
	});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	held.set = new Set([P.ordersPaymentsRead, P.crmLeadsRead]);
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});
const show = (c: ComponentProps<typeof OrderSettlement>['order']['cancellation']) => {
	component = mount(OrderSettlement, {
		target,
		props: { order: { customer_lead_id: LEAD, cancellation: c } }
	});
	flushSync();
	return (target.textContent ?? '').replace(/\s+/g, ' ').trim();
};

describe('a settled cancellation', () => {
	it('says what was kept as an advance', () => {
		expect(show(cancellation({ kept_paise: 50_000 }))).toContain(
			'₹500.00 kept as an advance for the customer.'
		);
	});
	it('says what was refunded', () => {
		expect(show(cancellation({ money: 'refund', refunded_paise: 20_000 }))).toContain(
			'₹200.00 refunded.'
		);
	});
	it('says both when both happened', () => {
		const t = show(cancellation({ kept_paise: 30_000, refunded_paise: 20_000 }));
		expect(t).toContain('₹300.00 kept as an advance');
		expect(t).toContain('₹200.00 refunded.');
	});
	it('says nothing when no money moved', () => {
		expect(show(cancellation({ money: 'none' }))).toBe('');
	});
});

describe('a cancellation that did not move the money', () => {
	it.each([
		['refund_dated_before_money', "the refund's date is before the money came in"],
		['refund_exceeds_credit', 'more was asked than is left'],
		['refund_duplicate_reference', 'this reference is already used']
	])('says why (%s) and where to finish it', (reason, said) => {
		const t = show(cancellation({ settlement: 'failed', failure_reason: reason }));
		expect(t).toContain(`The order is cancelled, but the money did not move: ${said}.`);
		expect(t).toContain('Refund it or use it by hand.');
		expect(target.querySelector('a')?.getAttribute('href')).toBe(`/payments/customers/${LEAD}`);
	});
});

describe('a cancellation that failed for a reason the screen has no words for', () => {
	it('says it could not be done, never that "Go" refused it', () => {
		// a reason Go may add later is not in the contract yet: the record is Go's, the reason is overwritten after
		// @ts-expect-error a reason outside the contract, as a newer Go would send
		const t = show({ ...cancellation({ settlement: 'failed' }), failure_reason: 'a_new_reason' });
		expect(t).toContain('the money did not move: it could not be done.');
		expect(t).not.toContain('Go');
	});
});

describe('money the bank returned after settlement', () => {
	it('warns, and opens the advance it became', () => {
		const t = show(
			cancellation({ returned_after_settlement_paise: 12_000, transfer_receipt_id: RECEIPT })
		);
		expect(t).toContain('The bank returned ₹120.00 after this order was settled.');
		expect(target.querySelector('a')?.getAttribute('href')).toBe(`/payments/receipts/${RECEIPT}`);
	});
});

describe('a settlement still on its way', () => {
	it('draws nothing here (the order says it is waiting)', () => {
		expect(show(cancellation({ settlement: 'pending' }))).toBe('');
	});
	it('draws nothing for an order that was never cancelled', () => {
		expect(show(undefined)).toBe('');
	});
});
