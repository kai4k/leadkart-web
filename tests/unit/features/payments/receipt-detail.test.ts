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
	retryCancel: undefined as unknown,
	dismiss: undefined as unknown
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
	dismissOrderEffectMutation: () => held.dismiss,
	loadApplyCreditSheet: () => import('../../stubs/PropsJson.svelte'),
	loadCreditApplications: () => import('../../stubs/PropsJson.svelte'),
	loadReceiptRefunds: () => import('../../stubs/PropsJson.svelte'),
	loadRecordRefundSheet: () => import('../../stubs/PropsJson.svelte')
}));
vi.mock('#lib/features/documents/index.ts', () => ({
	loadDocumentActions: () => import('../../stubs/PropsJson.svelte')
}));
vi.mock('#lib/features/leads/index.ts', () => ({
	leadDetailQuery: (id: () => string) => ({
		get data() {
			return id() ? { phone_e164: '+919876543210' } : undefined;
		}
	})
}));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

import { P } from '#lib/features/auth/permissions.ts';
import ReceiptDetail from '#lib/features/payments/components/ReceiptDetail.svelte';
import { fakeEffectDismissal, fakeReceipt } from '../../../support/fake/vitest.ts';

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
	held.dismiss = mutation();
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
		await until(() => expect(probes().find((p) => p.side && p.source)).toBeTruthy());
		expect(probes().find((p) => p.side && p.source)).toMatchObject({
			side: 'customer',
			source: { kind: 'receipt', id: ID, number: 'RCT-1001', availablePaise: 100_000 }
		});
	});

	it('offers print and share, with the phone only for a caller who reads leads', async () => {
		held.set = new Set([P.ordersPaymentsRead]);
		render();
		const slip = () => probes().find((p) => p.source?.kind === 'receipt');
		await until(() => expect(slip()).toMatchObject({ number: 'RCT-1001', canShare: true }));
		expect(slip().recipientPhone).toBeUndefined();
		unmount(component!);
		held.set = new Set([P.ordersPaymentsRead, P.crmLeadsRead]);
		render();
		await until(() => expect(slip()?.recipientPhone).toBe('+919876543210'));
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
		expect(text()).toContain('takes this money as its advance');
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

	it('says so when Try again for a cancelled receipt is refused', () => {
		held.receipt = receipt({
			cancelled_at: '2026-12-01T10:00:00Z',
			earmark: 'released',
			stalled: true,
			order_effect: { status: 'pending' }
		});
		(held.retryCancel as ReturnType<typeof mutation>).error = new Error('refused');
		render();
		expect(document.querySelector('[data-testid="receipt-effect-error"]')?.textContent).toContain(
			'could not be sent again'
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

describe('cancelling a receipt', () => {
	it('offers Cancel receipt beside the money actions when Go has a cancel to offer', () => {
		held.receipt = receipt({ cancel: { order_choices: [] } });
		render();
		expect(button('Cancel receipt')).toBeDefined();
		expect(button('Cancel receipt')!.hasAttribute('disabled')).toBe(false);
	});

	it('offers nothing to a caller who may not record payments', () => {
		held.set = new Set([P.ordersPaymentsRead]);
		held.receipt = receipt({ cancel: { order_choices: [] } });
		render();
		expect(button('Cancel receipt')).toBeUndefined();
	});

	it.each([
		['receipt_token_pending', 'The order is still taking this money as its advance.'],
		['receipt_refunded', 'Undo the refund first.'],
		['order_transfer_not_returned', 'It can be refunded, not cancelled.'],
		['order_settling', 'still being settled']
	] as const)('%s: disabled, with the reason in Go’s words', (refusal, words) => {
		held.receipt = receipt({ cancel: { refusal, order_choices: [] } });
		render();
		expect(button('Cancel receipt')!.hasAttribute('disabled')).toBe(true);
		expect(document.querySelector('[data-testid="receipt-cancel-refusal"]')?.textContent).toContain(
			words
		);
	});
});

describe('what a cancelled receipt did to its order', () => {
	const cancelled = (
		order_effect: NonNullable<Parameters<typeof fakeReceipt>[0]>['order_effect']
	) =>
		receipt({
			cancelled_at: '2026-12-01T10:00:00Z',
			earmark: 'released',
			stalled: false,
			order_id: '00000000-0000-4000-8000-0000000000aa',
			order_effect
		});

	it('pending: the order is changing', () => {
		held.receipt = cancelled({ status: 'pending' });
		render();
		expect(
			document.querySelector('[data-testid="receipt-effect-progress"]')?.textContent
		).toContain('Changing the order…');
	});

	it.each([
		['quotation_draft', 'The order went back to its quotation.'],
		['cancelled', 'The order was cancelled.'],
		['confirmed', 'The order stays without an advance.']
	])('applied, order now %s', (order_state, words) => {
		held.receipt = cancelled({ status: 'applied', order_state });
		render();
		expect(text()).toContain(words);
	});

	it.each<['order_moved_on' | 'money_changed', string]>([
		['order_moved_on', 'it had moved on'],
		['money_changed', 'its money had changed']
	])('failed (%s): says so, opens the order, offers Dismiss', (reason, words) => {
		held.set.add(P.ordersOrdersRead);
		held.receipt = cancelled({ status: 'failed', reason });
		render();
		expect(text()).toContain(`The order did not change: ${words}.`);
		expect(text()).toContain('Open the order');
		expect(button('Dismiss')).toBeDefined();
	});

	const dismissWith = async (text: string) => {
		held.receipt = cancelled({ status: 'failed', reason: 'order_moved_on' });
		render();
		button('Dismiss')!.click();
		await until(() => expect(document.querySelector('textarea')).not.toBeNull());
		const reason = document.querySelector<HTMLTextAreaElement>('textarea')!;
		reason.value = text;
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		document.querySelector<HTMLFormElement>('#dismiss-effect-form')!.requestSubmit();
		flushSync();
	};

	it('dismissing sends the reason under a command id', async () => {
		await dismissWith('The customer paid by cash instead');
		await until(() =>
			expect((held.dismiss as ReturnType<typeof mutation>).mutateAsync).toHaveBeenCalledWith({
				id: ID,
				reason: 'The customer paid by cash instead',
				commandId: expect.stringMatching(/^[0-9a-f-]{36}$/)
			})
		);
	});

	it('a reason under 10 characters is not sent: the form says it is too short', async () => {
		await dismissWith('too short');
		await until(() => expect(text()).toContain('This is too short.'));
		expect((held.dismiss as ReturnType<typeof mutation>).mutateAsync).not.toHaveBeenCalled();
	});

	it('a reason over 500 characters is not sent', async () => {
		await dismissWith('x'.repeat(501));
		await until(() => expect(text()).toContain('This is too long.'));
		expect((held.dismiss as ReturnType<typeof mutation>).mutateAsync).not.toHaveBeenCalled();
	});

	it('a dismissed step shows who and why, and offers no second dismissal; support is never named', () => {
		held.receipt = cancelled({
			status: 'failed',
			reason: 'order_moved_on',
			dismissal: fakeEffectDismissal({
				dismissed_at: '2026-12-02T10:00:00Z',
				reason: 'Handled by phone with the customer',
				dismissed_by_support: true
			})
		});
		render();
		expect(button('Dismiss')).toBeUndefined();
		expect(document.querySelector('[data-testid="receipt-effect-dismissal"]')?.textContent).toMatch(
			/LeadKart support.*Handled by phone with the customer/
		);
	});
});
