/**
 * A receipt on what a customer owed before LeadKart (an opening receivable, Task 14): the payment dialog with `opening`
 * posts to the opening's own route as \`full\`, never offers a cheque, and never touches an order.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { until } from '../../helpers/wait.ts';

vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
const sent = vi.hoisted(() => ({ opening: [] as unknown[], order: [] as unknown[] }));
const queries = vi.hoisted(() => {
	const mutation = (into: 'opening' | 'order') => () => ({
		isPending: false,
		isError: false,
		error: null,
		mutate: () => {},
		mutateAsync: (v: unknown) => {
			sent[into].push(v);
			return Promise.resolve(null);
		},
		reset: () => {}
	});
	return {
		recordOpeningPaymentMutation: mutation('opening'),
		recordPaymentMutation: mutation('order'),
		recordTokenPaymentMutation: mutation('order')
	};
});
vi.mock('#lib/features/orders/queries.ts', () => queries);
vi.mock('#lib/features/orders/queries', () => queries);

const { default: PaymentDialog } =
	await import('#lib/features/orders/components/PaymentDialog.svelte');

let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	sent.opening = [];
	sent.order = [];
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

describe('a receipt on an opening receivable', () => {
	it('offers no cheque, and posts `full` to the opening, never to an order', async () => {
		component = mount(PaymentDialog, {
			target: document.body.appendChild(document.createElement('div')),
			props: {
				opening: 'ob1',
				kind: 'full',
				suggested: 50_000,
				customer: { lead_id: 'l1', name: 'Sharma Medicals' },
				open: true,
				onOpenChange: () => {}
			}
		});
		flushSync();
		const methods = [
			...document.querySelectorAll<HTMLOptionElement>('select[name="method"] option')
		];
		expect(methods.map((o) => o.value)).toContain('upi');
		expect(methods.map((o) => o.value)).not.toContain('cheque');
		document.querySelector<HTMLFormElement>('#payment-form')!.requestSubmit();
		await until(() => expect(sent.opening).toHaveLength(1));
		expect(sent.opening[0]).toMatchObject({
			id: 'ob1',
			req: { kind: 'full', method: 'upi', amount_paise: 50_000 }
		});
		expect(sent.order).toEqual([]);
	});
});
