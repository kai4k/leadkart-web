/**
 * Cancelling a receipt asks what its order does, from what Go offers (`receipt.cancel`): nothing for a receipt of no
 * order, a required choice for a token, and (when the order is cancelled with other money on it) what becomes of that
 * money. A choice the order no longer offers reads the receipt and order again; one command id covers a press sent
 * again.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient, held: new Set<string>() }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: (...p: string[]) => p.some((x) => h.held.has(x)) }
}));
vi.mock('#lib/components/form/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	DatePicker: (await import('../../stubs/DatePickerStub.svelte')).default
}));
const gw = vi.hoisted(() => ({ cancelReceipt: vi.fn() }));
vi.mock('#lib/features/credit/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { codeCopy } from '#lib/api/code-copy.ts';
import { ApiError } from '#lib/api/errors.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import { P } from '#lib/features/auth/permissions.ts';
import CancelReceiptDialog from '#lib/features/payments/components/CancelReceiptDialog.svelte';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
type Cancel = {
	order_choices: string[];
	money?: {
		amount_paise: number;
		receipts: [];
		choices: string[];
		blocked_by?: string;
	};
};
let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let receipt: {
	id: string;
	number: string;
	amount_paise: number;
	on_account_paise: number;
	refunded_paise: number;
	earmark?: string;
	cancel?: Cancel;
};

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	h.held = new Set([P.ordersPaymentsRecord]);
	gw.cancelReceipt.mockResolvedValue(null);
	receipt = {
		id: U(1),
		number: 'RCT-0007',
		amount_paise: 50_000,
		on_account_paise: 0,
		refunded_paise: 0,
		cancel: { order_choices: [] }
	};
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const open = () => {
	component = mount(CancelReceiptDialog as never, {
		target,
		props: reactiveProps({ receipt, open: true, onOpenChange: vi.fn() })
	});
	flushSync();
};
const reason = (value: string) => {
	const el = document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!;
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
};
const submit = () => {
	document.querySelector<HTMLFormElement>('#cancel-receipt-form')!.requestSubmit();
	flushSync();
};
const radio = (label: string) =>
	[...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
		r.closest('label')?.textContent?.includes(label)
	);
const choose = (label: string) => {
	radio(label)!.click();
	flushSync();
};
const text = () => document.body.textContent?.replace(/\s+/g, ' ') ?? '';

describe('a receipt of no order', () => {
	it('asks only why, says what happens to the bills, and sends the reason under a command id', async () => {
		open();
		expect(text()).toContain('The bills it paid will owe again. The receipt keeps its number.');
		expect(document.querySelector('[role="radio"]')).toBeNull();
		reason('Wrong customer');
		submit();
		await vi.waitFor(() => expect(gw.cancelReceipt).toHaveBeenCalledTimes(1));
		expect(gw.cancelReceipt).toHaveBeenCalledWith(
			U(1),
			{ reason: 'Wrong customer' },
			expect.stringMatching(/^[0-9a-f-]{36}$/)
		);
	});

	it('says only what the invoice will owe again: the receipt less what is on account and what was refunded', () => {
		receipt.earmark = 'applied';
		receipt.on_account_paise = 20_000;
		receipt.refunded_paise = 10_000;
		open();
		expect(text()).toContain('The invoice will owe ₹200.00 again.');
	});

	it('names the invoice a token was set against', () => {
		receipt.earmark = 'applied';
		open();
		expect(text()).toContain('The invoice will owe ₹500.00 again.');
	});
});

describe('the token of an order', () => {
	beforeEach(() => {
		receipt.earmark = 'held';
		receipt.cancel = { order_choices: ['back_to_quotation', 'cancel_order'] };
	});

	it.each([
		['back_to_quotation', 'Send the order back to its quotation'],
		['cancel_order', 'Cancel the order too']
	])('offers only what Go offers and sends %s once chosen', async (value, label) => {
		open();
		expect(radio('Keep the order without a token')).toBeUndefined();
		expect(document.querySelector('[role="radio"][aria-checked="true"]')).toBeNull();
		reason('Wrong customer');
		choose(label);
		submit();
		await vi.waitFor(() => expect(gw.cancelReceipt).toHaveBeenCalledTimes(1));
		expect(gw.cancelReceipt.mock.calls[0]?.[1]).toEqual({ reason: 'Wrong customer', order: value });
	});

	it('does not send until the order choice is made', async () => {
		open();
		reason('Wrong customer');
		submit();
		await vi.waitFor(() => expect(text()).toContain('Choose what happens to the order.'));
		expect(gw.cancelReceipt).not.toHaveBeenCalled();
	});

	it('asks about the order’s other money only when the order is cancelled, and sends a refund with its day', async () => {
		receipt.cancel = {
			order_choices: ['back_to_quotation', 'cancel_order'],
			money: { amount_paise: 20_000, receipts: [], choices: ['keep_as_advance', 'refund'] }
		};
		open();
		choose('Send the order back to its quotation');
		expect(radio('Refund it now')).toBeUndefined();
		choose('Cancel the order too');
		expect(text()).toContain('₹200.00 more is on the order');
		reason('Wrong customer');
		submit();
		await vi.waitFor(() => expect(text()).toContain('Choose what happens to the money.'));
		expect(gw.cancelReceipt).not.toHaveBeenCalled();
		choose('Keep it as an advance');
		submit();
		await vi.waitFor(() => expect(gw.cancelReceipt).toHaveBeenCalledTimes(1));
		expect(gw.cancelReceipt.mock.calls[0]?.[1]).toEqual({
			reason: 'Wrong customer',
			order: 'cancel_order',
			money: 'keep_as_advance'
		});
	});

	it('with no other money on the order, cancelling it asks nothing more', async () => {
		open();
		reason('Wrong customer');
		choose('Cancel the order too');
		expect(document.querySelector('[role="radio"][aria-checked="true"]')).not.toBeNull();
		expect(radio('Refund it now')).toBeUndefined();
		submit();
		await vi.waitFor(() => expect(gw.cancelReceipt).toHaveBeenCalledTimes(1));
	});

	it('a refusal of the choice reads the receipt and its order again, and keeps the reason', async () => {
		gw.cancelReceipt.mockRejectedValueOnce(
			ApiError.fromResponse(new Response(null, { status: 409 }), {
				error: 'order_choice_not_allowed'
			})
		);
		open();
		reason('Wrong customer');
		choose('Cancel the order too');
		submit();
		await vi.waitFor(() =>
			expect(h.qc.invalidateQueries).toHaveBeenCalledWith(
				expect.objectContaining({ queryKey: queryRoots.orders })
			)
		);
		expect(text()).toContain('The order has moved on. Check it and choose again.');
		expect(document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!.value).toBe(
			'Wrong customer'
		);
	});

	it('says why the other money cannot be decided yet, from what Go reports', () => {
		receipt.cancel = {
			order_choices: ['cancel_order'],
			money: { amount_paise: 30_000, receipts: [], choices: [], blocked_by: 'cheques_in_hand' }
		};
		open();
		choose('Cancel the order too');
		expect(text()).toContain(codeCopy('order_has_cheques_in_hand'));
	});

	it('a refusal of the other money reads the receipt and its order again', async () => {
		gw.cancelReceipt.mockRejectedValueOnce(
			ApiError.fromResponse(new Response(null, { status: 422 }), {
				error: 'validation_failed',
				errors: { money: ['required'] }
			})
		);
		open();
		reason('Wrong customer');
		choose('Cancel the order too');
		submit();
		await vi.waitFor(() =>
			expect(h.qc.invalidateQueries).toHaveBeenCalledWith(
				expect.objectContaining({ queryKey: queryRoots.orders })
			)
		);
	});

	it('a press sent again after a lost answer carries the same command id', async () => {
		gw.cancelReceipt.mockRejectedValueOnce(new Error('network'));
		open();
		reason('Wrong customer');
		choose('Cancel the order too');
		submit();
		await vi.waitFor(() => expect(gw.cancelReceipt).toHaveBeenCalledTimes(1));
		submit();
		await vi.waitFor(() => expect(gw.cancelReceipt).toHaveBeenCalledTimes(2));
		expect(gw.cancelReceipt.mock.calls[1]?.[2]).toBe(gw.cancelReceipt.mock.calls[0]?.[2]);
	});
});
