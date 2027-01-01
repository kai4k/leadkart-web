/**
 * The Orders app's customer search (LB-10, RW4-M9): Go searches a customer's name from three characters, so a shorter
 * text sends nothing (the list shows every record, not a 400); a longer one reaches Go as `customer`, for orders and
 * quotations alike; Go's `customer_query_too_broad` is said in words. A customer link that is no id is not sent.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { ValidationError } from '#lib/api/api-errors.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

const h = vi.hoisted(() => ({
	params: {} as Record<string, (() => unknown) | undefined>,
	error: null as unknown
}));

vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	return {
		page: createReactiveUrlPage(new URL('http://localhost/orders/orders?customer_lead_id=abc'))
	};
});
vi.mock('$app/paths', async () => ({
	resolve: (await import('../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goto: vi.fn(() => Promise.resolve())
}));
const list = (kind: 'orders' | 'quotations') => (getParams: () => unknown) => {
	h.params[kind] = getParams;
	return fakeInfiniteList({
		items: [],
		get state() {
			return h.error ? 'error' : 'empty';
		},
		query: {
			isPending: false,
			get isError() {
				return Boolean(h.error);
			},
			get error() {
				return h.error;
			},
			refetch: vi.fn()
		},
		hasNextPage: false,
		isFetchingNextPage: false,
		truncated: false
	});
};
vi.mock('#lib/features/orders/queries.ts', () => ({
	ordersList: list('orders'),
	quotationsList: list('quotations')
}));
vi.mock('#lib/features/auth/index.ts', async () => {
	const { ACTION, P } = await import('#lib/features/auth/permissions.ts');
	return { ACTION, P, session: { canAny: () => true, can: () => true } };
});
vi.mock('#lib/features/saved-views/index.ts', async () => ({
	SavedViewsMenu: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/users/index.ts', () => ({ nameMemberFilters: () => {} }));
for (const c of ['OrderDetail', 'QuotationDetail', 'QuotationFormSheet'])
	vi.doMock(`#lib/features/orders/components/${c}.svelte`, async () => ({
		default: (await import('../stubs/Empty.svelte')).default
	}));

const { default: MemberFieldStub } = await import('../stubs/MemberFieldStub.svelte');
const { default: OrdersApp } = await import('#lib/features/orders/components/OrdersApp.svelte');

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.error = null;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function open(kind: 'orders' | 'quotations') {
	component = mount(OrdersApp, { target, props: { kind, memberField: MemberFieldStub } });
	flushSync();
}
function search(text: string) {
	const box = target.querySelector<HTMLInputElement>('input[type="search"]')!;
	box.value = text;
	box.dispatchEvent(new Event('input', { bubbles: true }));
	box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
	flushSync();
}
const sent = (kind: 'orders' | 'quotations') => h.params[kind]!() as Record<string, unknown>;

describe('the customer search', () => {
	it('sends nothing under three characters', () => {
		open('orders');
		search('Gu');
		expect(sent('orders')).not.toHaveProperty('customer');
	});

	it('reaches Go as `customer` from three characters, for orders and quotations', () => {
		open('orders');
		search('Gupta');
		expect(sent('orders').customer).toBe('Gupta');
		unmount(component!);
		open('quotations');
		search('  Gup ');
		expect(sent('quotations').customer).toBe('Gup');
	});

	it('sends a document number as `number`, never also as a name', () => {
		open('orders');
		search('SO-1042');
		expect(sent('orders')).toMatchObject({ number: 'SO-1042' });
		expect(sent('orders')).not.toHaveProperty('customer');
	});

	it('does not send a customer link that is no id', () => {
		open('orders');
		expect(sent('orders')).not.toHaveProperty('customer_lead_id');
		expect(target.textContent).not.toContain('One customer');
	});

	it("says Go's customer_query_too_broad in words", () => {
		h.error = Object.assign(new ValidationError({}, 400), { code: 'customer_query_too_broad' });
		open('orders');
		expect(target.textContent).toContain('That matches too many customers. Type more of the name.');
	});
});
