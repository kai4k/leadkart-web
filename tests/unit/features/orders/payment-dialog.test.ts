/**
 * A receipt (`POST /orders/receipts`): the payment dialog sets it against an opening bill or an invoice, or makes it the
 * token of an order; an opening bill never offers a cheque.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { until } from '../../helpers/wait.ts';

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
const sent = vi.hoisted(() => ({ receipts: [] as unknown[] }));
const queries = vi.hoisted(() => ({
	recordReceiptMutation: () => ({
		isPending: false,
		isError: false,
		error: null,
		mutate: () => {},
		mutateAsync: (v: unknown) => {
			sent.receipts.push(v);
			return Promise.resolve(null);
		},
		reset: () => {}
	})
}));
vi.mock('#lib/features/orders/queries.ts', () => queries);
vi.mock('#lib/features/orders/queries', () => queries);

const { default: PaymentDialog } =
	await import('#lib/features/orders/components/PaymentDialog.svelte');

let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	sent.receipts = [];
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const submit = () => document.querySelector<HTMLFormElement>('#payment-form')!.requestSubmit();
const open = (props: { target: object; customer?: object }) => {
	component = mount(PaymentDialog, {
		target: document.body.appendChild(document.createElement('div')),
		props: {
			leadId: 'l1',
			suggested: 50_000,
			open: true,
			onOpenChange: () => {},
			...props
		} as never
	});
	flushSync();
};

describe('a receipt', () => {
	it('on an opening bill offers no cheque and is set against that bill', async () => {
		open({
			target: { kind: 'opening', openingId: 'ob1' },
			customer: { lead_id: 'l1', name: 'Sharma Medicals' }
		});
		const methods = [
			...document.querySelectorAll<HTMLOptionElement>('select[name="method"] option')
		];
		expect(methods.map((o) => o.value)).toContain('upi');
		expect(methods.map((o) => o.value)).not.toContain('cheque');
		submit();
		await until(() => expect(sent.receipts).toHaveLength(1));
		expect(sent.receipts[0]).toMatchObject({
			customer_lead_id: 'l1',
			method: 'upi',
			amount_paise: 50_000,
			applications: [{ target_kind: 'opening', target_id: 'ob1', amount_paise: 50_000 }]
		});
		expect(sent.receipts[0]).not.toHaveProperty('order_id');
	});

	it('on an invoice is set against the invoice', async () => {
		open({ target: { kind: 'invoice', invoiceId: 'i1', orderId: 'o1' } });
		submit();
		await until(() => expect(sent.receipts).toHaveLength(1));
		expect(sent.receipts[0]).toMatchObject({
			applications: [{ target_kind: 'invoice', target_id: 'i1', amount_paise: 50_000 }]
		});
	});

	it("for an order's token carries the order and no applications", async () => {
		open({ target: { kind: 'token', orderId: 'o1' } });
		submit();
		await until(() => expect(sent.receipts).toHaveLength(1));
		expect(sent.receipts[0]).toMatchObject({ customer_lead_id: 'l1', order_id: 'o1' });
		expect(sent.receipts[0]).not.toHaveProperty('applications');
	});
});
