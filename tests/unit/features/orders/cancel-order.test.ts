/**
 * Cancelling an order asks only what Go asks: the reason, and (when Go offers a choice, `held_money.choices`) whether
 * the money that came in for it is kept as an advance or refunded. Options are Go's and none is preselected; a choice
 * Go asks for that the screen did not show reads the order again; cheques with the company are listed; one command id
 * covers a press sent again.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient, held: new Set<string>() }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn() }));
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: { canAny: (...p: string[]) => p.some((x) => h.held.has(x)) }
}));
vi.mock('#lib/components/form/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	DatePicker: (await import('../../stubs/DatePickerStub.svelte')).default
}));
const gw = vi.hoisted(() => ({ cancelOrder: vi.fn() }));
vi.mock('#lib/features/orders/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { ApiError } from '#lib/api/api-errors.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import { P } from '#lib/features/auth/permissions.ts';
import CancelOrderDialog from '#lib/features/orders/components/CancelOrderDialog.svelte';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';
import { fakeChequeInHand, fakeHeldMoney, type fakeOrder } from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
type Held = NonNullable<ReturnType<typeof fakeOrder>['held_money']>;
const held = (over: Partial<Held> = {}): Held =>
	fakeHeldMoney({
		amount_paise: 50_000,
		receipts: [{ id: U(5), number: 'RCT-0001', amount_paise: 50_000 }],
		choices: ['keep_as_advance', 'refund'],
		...over
	});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let order: ComponentProps<typeof CancelOrderDialog>['order'];
const refused = (status: number, body: Record<string, unknown>) =>
	ApiError.fromResponse(new Response(null, { status }), body);

beforeEach(() => {
	vi.clearAllMocks();
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	h.held = new Set([P.ordersPaymentsRecord]);
	gw.cancelOrder.mockResolvedValue(null);
	order = { id: U(1), state: 'confirmed', held_money: undefined };
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const open = () => {
	component = mount(CancelOrderDialog, {
		target,
		props: reactiveProps({ order, open: true, onOpenChange: vi.fn() })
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
	document.querySelector<HTMLFormElement>('#cancel-order-form')!.requestSubmit();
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

describe('when no money is on the order', () => {
	it('asks nothing about money and sends only the reason, under a command id', async () => {
		open();
		expect(radio('Keep it as an advance')).toBeUndefined();
		reason('Customer withdrew');
		submit();
		await vi.waitFor(() => expect(gw.cancelOrder).toHaveBeenCalledTimes(1));
		expect(gw.cancelOrder).toHaveBeenCalledWith(
			U(1),
			{ reason: 'Customer withdrew' },
			expect.stringMatching(/^[0-9a-f-]{36}$/)
		);
	});

	it('says what cancelling does to the order, by where it stands', () => {
		order.state = 'invoiced';
		open();
		expect(text()).toContain('Its invoice is reversed by a credit note.');
	});
});

describe('when Go offers a choice for the money', () => {
	beforeEach(() => {
		order.held_money = held();
	});

	it('asks what ₹500 is to become, with nothing chosen', () => {
		open();
		expect(text()).toContain('₹500.00 has come in for this order');
		expect(radio('Keep it as an advance')).toBeDefined();
		expect(radio('Refund it now')).toBeDefined();
		expect(document.querySelector('[role="radio"][aria-checked="true"]')).toBeNull();
	});

	it('does not send until a choice is made, and says so on the choice', async () => {
		open();
		reason('Customer withdrew');
		submit();
		await vi.waitFor(() => expect(text()).toContain('Choose what happens to the money.'));
		expect(gw.cancelOrder).not.toHaveBeenCalled();
	});

	it('keeps it as an advance: sends the choice and no refund', async () => {
		open();
		reason('Customer withdrew');
		choose('Keep it as an advance');
		submit();
		await vi.waitFor(() => expect(gw.cancelOrder).toHaveBeenCalledTimes(1));
		expect(gw.cancelOrder.mock.calls[0]![1]).toEqual({
			reason: 'Customer withdrew',
			money: 'keep_as_advance'
		});
	});

	it('refunds it: sends the method, the reference and the day it is paid back', async () => {
		open();
		reason('Customer withdrew');
		choose('Refund it now');
		const reference = document.querySelector<HTMLInputElement>('input[name="refund.reference"]')!;
		reference.value = 'UTR123';
		reference.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		submit();
		await vi.waitFor(() => expect(gw.cancelOrder).toHaveBeenCalledTimes(1));
		expect(gw.cancelOrder.mock.calls[0]![1]).toMatchObject({
			reason: 'Customer withdrew',
			money: 'refund',
			refund: {
				method: 'neft',
				reference: 'UTR123',
				refunded_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)
			}
		});
	});

	it('lists only the options Go offers', () => {
		order.held_money = held({ choices: ['keep_as_advance'] });
		open();
		expect(radio('Keep it as an advance')).toBeDefined();
		expect(radio('Refund it now')).toBeUndefined();
	});

	it('disables the refund for a caller who may not record payments, and says why', () => {
		h.held = new Set();
		open();
		expect(radio('Refund it now')!.hasAttribute('disabled')).toBe(true);
		expect(text()).toContain('You need permission to record payments.');
	});

	it('says a refund day before the money came in on the refund date', async () => {
		gw.cancelOrder.mockRejectedValue(
			refused(422, {
				error: 'validation_failed',
				errors: { 'refund.refunded_on': ['before_money'] }
			})
		);
		open();
		reason('Customer withdrew');
		choose('Refund it now');
		submit();
		await vi.waitFor(() => expect(text()).toContain('This is before the money came in.'));
	});
});

describe('when Go refuses', () => {
	it('a money choice the screen did not show: the order is read again and the reason stays', async () => {
		gw.cancelOrder.mockRejectedValue(
			refused(422, { error: 'validation_failed', errors: { money: ['required'] } })
		);
		open();
		reason('Customer withdrew');
		submit();
		await vi.waitFor(() => expect(gw.cancelOrder).toHaveBeenCalled());
		await vi.waitFor(() =>
			expect(h.qc.invalidateQueries).toHaveBeenCalledWith(
				expect.objectContaining({ queryKey: expect.arrayContaining(['order', U(1)]) })
			)
		);
		expect(document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!.value).toBe(
			'Customer withdrew'
		);
	});

	it('money the caller cannot see asks them to find someone who sees payments', async () => {
		gw.cancelOrder.mockRejectedValue(
			refused(422, { error: 'validation_failed', errors: { money: ['required'] } })
		);
		open();
		reason('Customer withdrew');
		submit();
		await vi.waitFor(() => expect(text()).toContain('ask someone who sees payments'));
	});

	it('money that is not allowed any more says no money is on the order, and reads it again', async () => {
		order.held_money = held();
		gw.cancelOrder.mockRejectedValue(
			refused(422, { error: 'validation_failed', errors: { money: ['not_allowed'] } })
		);
		open();
		reason('Customer withdrew');
		choose('Keep it as an advance');
		submit();
		await vi.waitFor(() =>
			expect(text()).toContain('No money is on this order any more. Cancel again.')
		);
	});

	it('cheques with the company: lists them with a link each and changes nothing', async () => {
		gw.cancelOrder.mockRejectedValue(
			refused(409, {
				error: 'order_has_cheques_in_hand',
				cheques: [
					fakeChequeInHand({ id: U(7), number: '004512', amount_paise: 25_000, status: 'in_hand' }),
					fakeChequeInHand({
						id: U(8),
						number: '004513',
						amount_paise: 10_000,
						status: 'deposited'
					})
				]
			})
		);
		open();
		reason('Customer withdrew');
		submit();
		await vi.waitFor(() =>
			expect(document.querySelector('[data-testid="cancel-cheques"]')).not.toBeNull()
		);
		const links = [
			...document.querySelectorAll<HTMLAnchorElement>('[data-testid="cancel-cheques"] a')
		];
		expect(links.map((a) => a.getAttribute('href'))).toEqual([
			`/payments/to-deposit/${U(7)}`,
			`/payments/in-clearing/${U(8)}`
		]);
		expect(text()).toContain('In hand');
		expect(text()).toContain('Deposited');
	});

	it('says why the money cannot be decided yet, from what Go reports', () => {
		order.held_money = held({ choices: [], blocked_by: 'cheques_in_hand' });
		open();
		expect(document.querySelector('[data-testid="money-choice-note"]')?.textContent).toContain(
			'Cheques for this order are still with you.'
		);
		expect(radio('Refund it now')).toBeUndefined();
	});

	it('a 403 on the refund says to keep it as an advance or ask someone who records payments', async () => {
		gw.cancelOrder.mockRejectedValue(refused(403, {}));
		open();
		reason('Customer withdrew');
		submit();
		await vi.waitFor(() => expect(text()).toContain('ask someone who records payments'));
	});
});

describe('a press sent again', () => {
	it('carries the command id of the open form, changed or not', async () => {
		gw.cancelOrder.mockRejectedValue(new Error('lost'));
		open();
		reason('Customer withdrew');
		submit();
		await vi.waitFor(() => expect(gw.cancelOrder).toHaveBeenCalledTimes(1));
		await vi.waitFor(() =>
			expect(document.querySelector<HTMLButtonElement>('[type="submit"]')?.disabled).toBeFalsy()
		);
		submit();
		await vi.waitFor(() => expect(gw.cancelOrder).toHaveBeenCalledTimes(2));
		const [a, b] = gw.cancelOrder.mock.calls.map((c) => c[2]);
		expect(b).toBe(a);
		reason('Customer withdrew, again');
		submit();
		await vi.waitFor(() => expect(gw.cancelOrder).toHaveBeenCalledTimes(3));
		expect(gw.cancelOrder.mock.calls[2]![2]).toBe(a);
	});
});
