/**
 * One receipt in the Payments app: what it shows, and which step it offers. Apply credit is the one action while money
 * is on account; a token that waits for its order says so and offers Try again only once Go calls it stalled; a cancelled
 * receipt keeps its number and offers nothing. Go has the last word, so the pane decides no more than that.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { until } from '../../helpers/wait.ts';

const held = vi.hoisted(() => ({
	set: new Set<string>(),
	receipt: undefined as unknown,
	retry: undefined as unknown,
	retryCancel: undefined as unknown
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => held.set.has(x)),
		can: (x: string) => held.set.has(x),
		principal: { membershipId: 'me' }
	}
}));
vi.mock('#lib/features/users/index.ts', () => ({
	memberNamesQuery: () => ({ data: new Map<string, string>() }),
	attributionName: (names: Map<string, string>, id: string) => names.get(id) ?? 'A teammate'
}));
vi.mock('#lib/features/credit/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	receiptQuery: () => ({
		isPending: false,
		isError: false,
		error: null,
		get data() {
			return held.receipt;
		},
		refetch: vi.fn()
	}),
	retryReceiptMutation: () => held.retry,
	retryReceiptCancellationMutation: () => held.retryCancel,
	loadApplyCreditSheet: () => import('../../stubs/PropsJson.svelte'),
	loadCreditApplications: () => import('../../stubs/PropsJson.svelte'),
	loadReceiptRefunds: () => import('../../stubs/PropsJson.svelte'),
	loadRecordRefundSheet: () => import('../../stubs/PropsJson.svelte')
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import { P } from '#lib/features/auth/permissions.ts';
import ReceiptDetail from '#lib/features/payments/components/ReceiptDetail.svelte';
import { fakeReceipt } from '../../../support/fake/vitest.ts';

const ID = '00000000-0000-4000-8000-000000000001';
const mutation = () => ({
	mutateAsync: vi.fn().mockResolvedValue(null),
	mutate: vi.fn(),
	reset: vi.fn(),
	isPending: false,
	error: null as unknown
});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	held.set = new Set([P.ordersPaymentsRecord, P.ordersPaymentsRead]);
	held.retry = mutation();
	held.retryCancel = mutation();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const render = () => {
	component = mount(ReceiptDetail, { target, props: { id: ID } });
	flushSync();
};
const text = () => document.body.textContent?.replace(/\s+/g, ' ') ?? '';
const button = (label: string) =>
	[...document.querySelectorAll<HTMLElement>('button')].find(
		(b) => b.textContent?.replace(/\s+/g, ' ').trim() === label
	);
const probes = () =>
	[...document.querySelectorAll('[data-probe-json]')].map((e) =>
		JSON.parse(e.getAttribute('data-probe-json') ?? '{}')
	);
const receipt = (over: Parameters<typeof fakeReceipt>[0] = {}) =>
	fakeReceipt({
		id: ID,
		number: 'RCT-1001',
		customer_name: 'Sharma Medicos',
		amount_paise: 100_000,
		on_account_paise: 100_000,
		earmark: 'none',
		stalled: false,
		cancelled_at: undefined,
		created_by_support: false,
		...over
	});

describe('a receipt with money on account', () => {
	beforeEach(() => {
		held.receipt = receipt();
	});

	it('shows its number, customer and what is left on account', () => {
		render();
		expect(text()).toContain('RCT-1001');
		expect(text()).toContain('Sharma Medicos');
		expect(text()).toContain('₹1,000.00');
	});

	it('offers Apply credit as the one primary action, with Refund beside it', async () => {
		render();
		expect(button('Apply credit')).toBeDefined();
		expect(button('Refund')).toBeDefined();
		button('Apply credit')!.click();
		await until(() => expect(probes().find((p) => p.source)).toBeTruthy());
		expect(probes().find((p) => p.source)).toMatchObject({
			side: 'customer',
			source: { kind: 'receipt', id: ID, number: 'RCT-1001', availablePaise: 100_000 }
		});
	});

	it('offers neither to a caller who may not record payments', () => {
		held.set = new Set([P.ordersPaymentsRead]);
		render();
		expect(button('Apply credit')).toBeUndefined();
		expect(button('Refund')).toBeUndefined();
	});

	it('names LeadKart support when support recorded it, never a person', () => {
		held.receipt = receipt({ created_by_support: true, created_by_membership_id: undefined });
		render();
		expect(text()).toContain('LeadKart support');
	});
});

describe('a token that waits for its order', () => {
	it('says it waits and offers no Apply credit', () => {
		held.receipt = receipt({ earmark: 'pending', stalled: false });
		render();
		expect(text()).toContain('takes this money as its token');
		expect(button('Apply credit')).toBeUndefined();
		expect(button('Try again')).toBeUndefined();
	});

	it('offers Try again once Go calls it stalled, and sends it under one command id', async () => {
		held.receipt = receipt({ earmark: 'pending', stalled: true });
		render();
		button('Try again')!.click();
		await until(() =>
			expect((held.retry as ReturnType<typeof mutation>).mutateAsync).toHaveBeenCalled()
		);
		expect((held.retry as ReturnType<typeof mutation>).mutateAsync).toHaveBeenCalledWith({
			id: ID,
			commandId: expect.stringMatching(/^[0-9a-f-]{36}$/)
		});
	});

	it('offers Try again for a cancelled receipt whose order answer is stalled, through the cancellation retry', async () => {
		held.receipt = receipt({
			cancelled_at: '2026-12-01T10:00:00Z',
			earmark: 'released',
			stalled: true,
			order_effect: { status: 'pending' }
		});
		render();
		button('Try again')!.click();
		await until(() =>
			expect((held.retryCancel as ReturnType<typeof mutation>).mutateAsync).toHaveBeenCalled()
		);
	});
});

describe('a cancelled receipt', () => {
	it('keeps its number, is struck through and offers nothing', () => {
		held.receipt = receipt({
			cancelled_at: '2026-12-01T10:00:00Z',
			earmark: 'released',
			cancel_reason: 'Entered twice',
			stalled: false,
			order_effect: null
		});
		render();
		expect(document.querySelector('.line-through')?.textContent).toContain('RCT-1001');
		expect(text()).toContain('Entered twice');
		expect(button('Apply credit')).toBeUndefined();
		expect(button('Refund')).toBeUndefined();
	});
});
