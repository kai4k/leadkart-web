/**
 * Money from a customer is always a receipt (`POST /orders/receipts`): the dialog's one route for a token, for what is
 * owed on an invoice and for an opening receivable (owed before LeadKart, never by cheque).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { until } from '../../helpers/wait.ts';

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
const sent = vi.hoisted(() => ({
	receipts: [] as Array<Record<string, unknown>>,
	ids: [] as string[],
	/** answers lost: the next writes fail */
	lose: 0
}));
vi.mock('#lib/features/credit/index.ts', () => ({
	recordReceiptMutation: () => ({
		isPending: false,
		isError: false,
		error: null,
		mutate: () => {},
		mutateAsync: (v: { req: Record<string, unknown>; commandId: string }) => {
			sent.receipts.push(v.req);
			sent.ids.push(v.commandId);
			return sent.lose-- > 0 ? Promise.reject(new Error('lost')) : Promise.resolve(null);
		},
		reset: () => {}
	})
}));

const { default: PaymentDialog } =
	await import('#lib/features/orders/components/PaymentDialog.svelte');

const CUSTOMER = { lead_id: 'l1', name: 'Sharma Medicals' };
let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	sent.receipts = [];
	sent.ids = [];
	sent.lose = 0;
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function show(props: Record<string, unknown>) {
	component = mount(PaymentDialog, {
		target: document.body.appendChild(document.createElement('div')),
		props: { customer: CUSTOMER, open: true, onOpenChange: () => {}, ...props } as never
	});
	flushSync();
}
const type = (name: string, value: string) => {
	const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	input.dispatchEvent(new FocusEvent('blur'));
	flushSync();
};
const submit = () => document.querySelector<HTMLFormElement>('#payment-form')!.requestSubmit();

describe('a receipt from the payment dialog', () => {
	it('a token posts a receipt with order_id and no applications', async () => {
		show({ orderId: 'o1', kind: 'token', suggested: 50_000 });
		submit();
		await until(() => expect(sent.receipts).toHaveLength(1));
		expect(sent.receipts[0]).toMatchObject({
			customer_lead_id: 'l1',
			order_id: 'o1',
			method: 'upi',
			amount_paise: 50_000
		});
		expect(sent.receipts[0]!.received_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect(sent.receipts[0]!.applications).toBeUndefined();
	});

	it('a balance posts a receipt applied to the invoice, what is over kept on account', async () => {
		show({ orderId: 'o1', invoiceId: 'inv1', kind: 'full', suggested: 30_000 });
		type('amount_rupees', '500');
		submit();
		await until(() => expect(sent.receipts).toHaveLength(1));
		// 500 typed, 300 owed: the invoice takes 300, the other 200 waits on the customer's account
		expect(sent.receipts[0]).toMatchObject({
			amount_paise: 50_000,
			applications: [{ target_kind: 'invoice', target_id: 'inv1', amount_paise: 30_000 }]
		});
		expect(sent.receipts[0]!.order_id).toBeUndefined();
	});

	it('an opening payment posts a receipt applied to the opening, and offers no cheque', async () => {
		show({ opening: 'ob1', kind: 'full', suggested: 50_000 });
		const methods = [
			...document.querySelectorAll<HTMLOptionElement>('select[name="method"] option')
		].map((o) => o.value);
		expect(methods).toContain('upi');
		expect(methods).not.toContain('cheque');
		submit();
		await until(() => expect(sent.receipts).toHaveLength(1));
		expect(sent.receipts[0]).toMatchObject({
			customer_lead_id: 'l1',
			amount_paise: 50_000,
			applications: [{ target_kind: 'opening', target_id: 'ob1', amount_paise: 50_000 }]
		});
		expect(sent.receipts[0]!.order_id).toBeUndefined();
	});

	it('command id: a resend of the same submit keeps its id', async () => {
		show({ orderId: 'o1', kind: 'token', suggested: 50_000 });
		sent.lose = 1;
		submit();
		await until(() => expect(sent.ids).toHaveLength(1));
		await new Promise((r) => setTimeout(r, 0));
		submit();
		await until(() => expect(sent.ids).toHaveLength(2));
		expect(sent.ids[1]).toBe(sent.ids[0]);
		expect(sent.ids[0]).toMatch(/^[0-9a-f-]{36}$/);
	});

	it('command id: a changed amount, or the next submit after a success, is a new command', async () => {
		show({ orderId: 'o1', kind: 'token', suggested: 50_000 });
		sent.lose = 1;
		submit();
		await until(() => expect(sent.ids).toHaveLength(1));
		await new Promise((r) => setTimeout(r, 0));
		type('amount_rupees', '400');
		submit();
		await until(() => expect(sent.ids).toHaveLength(2));
		expect(sent.ids[1]).not.toBe(sent.ids[0]);
		// that one was answered: the same body again is the next payment, not a resend
		await new Promise((r) => setTimeout(r, 30));
		flushSync();
		submit();
		await until(() => expect(sent.ids).toHaveLength(3));
		expect(sent.ids[2]).not.toBe(sent.ids[1]);
	});
});
