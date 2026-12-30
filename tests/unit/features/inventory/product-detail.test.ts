/**
 * One medicine in the Stock app (RW2-I8, M17). Its batches and ledger need `inventory.stock.read|manage` (Go), so a
 * catalog-only reader (the app's own access rule) gets the medicine's facts and no batch tab, no batch read; a stock
 * reader gets real tabs whose panels exist (`aria-controls` points at a tabpanel), with the open tab in the URL.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { product } from './inventory-record-factories';

const held = vi.hoisted(() => ({ set: new Set<string>() }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => held.set.has(x)),
		can: (x: string) => held.set.has(x),
		principal: { membershipId: 'me' }
	}
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/inventory/medicines/x')) };
});
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goto: vi.fn(() => Promise.resolve())
}));

const reads = vi.hoisted(() => ({
	fefo: [] as boolean[],
	all: [] as boolean[],
	ledger: [] as boolean[]
}));
const q = vi.hoisted(() => (data: unknown) => ({
	isPending: false,
	isError: false,
	error: null,
	data,
	refetch: () => {}
}));
const list = vi.hoisted(() => () => ({
	items: [],
	state: 'empty',
	hasNextPage: false,
	isFetchingNextPage: false,
	truncated: false,
	query: { isPending: false, isError: false, error: null, refetch: () => {} },
	sentinelRef: null,
	rootRef: null,
	loadMore: () => {}
}));
const mutation = vi.hoisted(() => () => ({
	isPending: false,
	isError: false,
	mutate: () => {},
	mutateAsync: async () => {},
	reset: () => {}
}));
const h = vi.hoisted(() => ({ product: undefined as unknown }));
vi.mock('#lib/features/inventory/queries.ts', () => ({
	correctProductMutation: () => ({ reset: () => {}, mutateAsync: () => Promise.resolve(null) }),
	productQuery: () => q(h.product),
	fefoBatchesQuery: (_id: () => string, enabled: () => boolean) => {
		reads.fefo.push(enabled());
		return q([]);
	},
	batchesList: (_id: () => string, _x: () => boolean, enabled: () => boolean) => {
		reads.all.push(enabled());
		return list();
	},
	productLedger: (_id: () => string, enabled: () => boolean) => {
		reads.ledger.push(enabled());
		return list();
	},
	batchLedger: () => list(),
	deactivateProductMutation: mutation,
	reactivateProductMutation: mutation
}));
for (const c of ['ProductEditSheet', 'AddBatchSheet', 'LedgerTable'])
	vi.doMock(`#lib/features/inventory/components/${c}.svelte`, async () => ({
		default: (await import('../../stubs/Empty.svelte')).default
	}));

const { default: ProductDetail } =
	await import('#lib/features/inventory/components/ProductDetail.svelte');
const { P } = await import('#lib/features/auth/permissions.ts');

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.product = product();
	reads.fefo = [];
	reads.all = [];
	reads.ledger = [];
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});
function open() {
	component = mount(ProductDetail, { target, props: { id: product().id } });
	flushSync();
}

describe('a catalog-only reader', () => {
	it('sees the medicine on its facts, with no batch tab and no batch read', () => {
		held.set = new Set([P.inventoryCatalogRead]);
		open();
		expect(target.textContent).toContain('Paracip 500');
		expect(target.querySelectorAll('[role="tab"]')).toHaveLength(0);
		expect(reads.fefo.every((on) => !on)).toBe(true);
		expect(reads.all.every((on) => !on)).toBe(true);
		expect(reads.ledger.every((on) => !on)).toBe(true);
	});
});

describe('a stock reader', () => {
	it('gets real tabs: every trigger controls a tabpanel that exists', () => {
		held.set = new Set([P.inventoryCatalogRead, P.inventoryStockRead]);
		open();
		const tabs = [...target.querySelectorAll('[role="tab"]')];
		expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Sell first', 'All batches', 'Ledger']);
		const selected = tabs.find((t) => t.getAttribute('aria-selected') === 'true')!;
		const panel = document.getElementById(selected.getAttribute('aria-controls') ?? '');
		expect(panel?.getAttribute('role')).toBe('tabpanel');
		expect(reads.fefo.at(-1)).toBe(true);
		// only the open panel is read
		expect(reads.all.every((on) => !on)).toBe(true);
		expect(reads.ledger.every((on) => !on)).toBe(true);
	});
});
