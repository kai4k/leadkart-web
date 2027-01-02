/**
 * The Purchase app frame: each section lists its documents as rows that link to the record, offers only the sections the
 * caller may read, shows the one create action only to someone who may do it (and opens its sheet), opens a record beside
 * the list, and shows a section's summary while none is open.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { flushSync } from 'svelte';

const h = vi.hoisted(() => ({
	goto: undefined as unknown as Mock
}));
vi.mock('#lib/features/purchase/queries.ts', async (importOriginal) =>
	(await import('./purchase-queries-stand-in.ts')).queriesStub(
		await importOriginal<{ purchaseKeys: unknown }>()
	)
);
vi.mock('#lib/features/purchase/queries', async (importOriginal) =>
	(await import('./purchase-queries-stand-in.ts')).queriesStub(
		await importOriginal<{ purchaseKeys: unknown }>()
	)
);
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/purchase/orders')) };
});
vi.mock('$app/navigation', async (importOriginal) => {
	h.goto = vi.fn(() => Promise.resolve());
	return {
		...(await importOriginal<Record<string, unknown>>()),
		goto: h.goto,
		pushState: vi.fn(),
		beforeNavigate: vi.fn()
	};
});
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		get capabilities() {
			return {
				effective_permissions: [...globalThis.__held],
				is_super_user: false
			};
		},
		canAny: (...p: string[]) => p.some((x) => globalThis.__held.has(x)),
		can: (x: string) => globalThis.__held.has(x),
		principal: { membershipId: 'me' }
	}
}));

import { page as kitPage } from '$app/state';
import { P } from '#lib/features/auth/index.ts';
import PurchaseApp from '#lib/features/purchase/components/PurchaseApp.svelte';
import {
	fakeOpeningPayable,
	fakePurchaseOrder,
	fakePurchaseSupplier,
	fake
} from '../../../support/fake/vitest.ts';
import { PurchaseAgeing } from '#lib/api/generated/index.ts';
import {
	button,
	choose,
	cleanup,
	fill,
	mountIn,
	resetWorld,
	world
} from './purchase-queries-stand-in.ts';
import { shown, until } from '../../helpers/wait.ts';

// the mocked page of `reactive-page.svelte.ts`: its url is writable
const page = kitPage as unknown as { url: URL };
const g = globalThis;
const ID = '00000000-0000-4000-8000-000000000001';
const hold = (...perms: string[]) => {
	world.held = new Set(perms);
	g.__held = world.held;
};
const ALL_READ = [
	P.purchaseOrdersRead,
	P.purchaseBillsRead,
	P.purchasePaymentsRead,
	P.purchaseSuppliersRead,
	P.purchaseMaterialsRead,
	P.purchaseJobworkRead
];
const row = (id: string, over: Record<string, unknown> = {}) => ({
	id,
	title: 'PO-1 · Alpha Labs',
	sub: 'Expected 10 Dec 2026',
	meta: '3 Dec 2026',
	amount: '₹1,000.00',
	badge: { label: 'Placed', variant: 'info' },
	...over
});

beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	resetWorld();
	g.__held = world.held;
	(page as { url: URL }).url = new URL('http://localhost/purchase/orders');
	h.goto.mockClear();
});
afterEach(cleanup);

describe('the list', () => {
	it('shows each document as a row with its line, date, amount and state, linking to the record', () => {
		hold(...ALL_READ);
		world.data.rows = [
			row(ID),
			row('00000000-0000-4000-8000-000000000002', { title: 'PO-2 · Beta', amount: undefined })
		];
		const root = mountIn(PurchaseApp, { section: 'orders' });
		const links = [...root.querySelectorAll<HTMLAnchorElement>('[data-testid="purchase-list"] a')];
		expect(links.map((a) => a.getAttribute('href'))).toEqual([
			`/purchase/orders/${ID}`,
			'/purchase/orders/00000000-0000-4000-8000-000000000002'
		]);
		expect(links[0]!.textContent).toContain('PO-1 · Alpha Labs');
		expect(links[0]!.textContent).toContain('₹1,000.00');
		expect(links[0]!.textContent).toContain('Placed');
		expect(links[1]!.textContent).not.toContain('₹');
	});

	it('says when Go listed only part of what needs ordering', () => {
		hold(...ALL_READ);
		world.data.rows = [row(ID)];
		world.data.meta = { truncated: true };
		const root = mountIn(PurchaseApp, { section: 'reorder' });
		expect(root.textContent).toContain('More items need ordering than are listed here');
	});

	it('says what the section is for when it is empty', () => {
		hold(...ALL_READ);
		world.data.rows = [];
		const root = mountIn(PurchaseApp, { section: 'suppliers' });
		expect(root.querySelector('[data-testid="purchase-list"]')).not.toBeNull();
		expect(document.title).toContain('Suppliers');
	});

	it('a filter in the address says nothing matches, not that the section is empty', () => {
		hold(...ALL_READ);
		(page as { url: URL }).url = new URL('http://localhost/purchase/suppliers?active=inactive');
		world.data.rows = [];
		const root = mountIn(PurchaseApp, { section: 'suppliers' });
		expect(root.textContent).toContain('Nothing matches these filters');
	});

	it('keeps the open filters on every record link of the section', () => {
		hold(...ALL_READ);
		(page as { url: URL }).url = new URL('http://localhost/purchase/suppliers?active=inactive');
		world.data.rows = [row(ID)];
		const root = mountIn(PurchaseApp, { section: 'suppliers' });
		const href = root
			.querySelector<HTMLAnchorElement>('[data-testid="purchase-list"] a')!
			.getAttribute('href')!;
		expect(href).toBe(`/purchase/suppliers/${ID}?active=inactive`);
	});
});

describe('the sections', () => {
	it('lists only the sections the caller may read', () => {
		hold(P.purchaseOrdersRead, P.purchaseSuppliersRead);
		world.data.rows = [];
		const root = mountIn(PurchaseApp, { section: 'orders' });
		const nav = [
			...root.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Purchase sections"] a')
		].map((a) => a.getAttribute('href'));
		// goods in is read with the orders it is booked against, and so are the reorder suggestions
		expect(nav).toEqual([
			'/purchase/orders',
			'/purchase/receipts',
			'/purchase/suppliers',
			'/purchase/reorder'
		]);
		expect(nav).not.toContain('/purchase/bills');
	});

	it('a section the caller may not read (a typed link) is answered like one that does not exist', () => {
		hold(P.purchaseOrdersRead);
		const root = mountIn(PurchaseApp, { section: 'bills' });
		expect(root.textContent).toContain("This list isn't available");
		expect(root.querySelector('[data-testid="purchase-list"]')).toBeNull();
	});
});

describe('the create action', () => {
	it('is offered only to someone who may do it, worded for the section', () => {
		hold(...ALL_READ);
		world.data.rows = [];
		let root = mountIn(PurchaseApp, { section: 'orders' });
		expect(button(root, 'New order')).toBeUndefined();
		cleanup();
		hold(...ALL_READ, P.purchaseOrdersManage);
		root = mountIn(PurchaseApp, { section: 'orders' });
		expect(button(root, 'New order')).toBeDefined();
	});

	it('opens the sheet, and a record made there is opened in its own section', async () => {
		hold(...ALL_READ, P.purchaseSuppliersManage);
		world.data.rows = [];
		(page as { url: URL }).url = new URL('http://localhost/purchase/suppliers');
		const root = mountIn(PurchaseApp, { section: 'suppliers' });
		button(root, 'New supplier')!.click();
		const form = await shown<HTMLFormElement>('[role="dialog"] #supplier-form');
		fill(document, 'name', 'Alpha Labs');
		choose(document, 'state_code', '27');
		form.requestSubmit();
		await until(() => expect(h.goto).toHaveBeenCalledWith('/purchase/suppliers/new-id'));
	});

	it('?new=1 (from the New menu) opens the sheet at once and drops the one-shot from the address', async () => {
		hold(...ALL_READ, P.purchaseMaterialsManage);
		world.data.rows = [];
		(page as { url: URL }).url = new URL('http://localhost/purchase/materials?new=1');
		mountIn(PurchaseApp, { section: 'materials' });
		await vi.waitFor(() => expect(document.body.textContent).toContain('New packing material'));
		// once, as the page runs (createNewParam): a reload or Back does not open it again
		await until(() =>
			expect(h.goto).toHaveBeenCalledWith(
				'/purchase/materials',
				expect.objectContaining({ shallow: true, replace: true })
			)
		);
	});

	it('paying from Payables is the section’s action, shown beside the summary', () => {
		hold(...ALL_READ, P.purchasePaymentsRecord);
		world.data.rows = [];
		world.data.ageing = fake(PurchaseAgeing);
		world.data.supplierOptions = {
			truncated: false,
			items: [{ id: ID, name: 'Alpha', is_active: true }]
		};
		(page as { url: URL }).url = new URL('http://localhost/purchase/payables');
		const root = mountIn(PurchaseApp, { section: 'payables' });
		expect(button(root, 'Pay supplier')).toBeDefined();
	});
});

describe('the record pane', () => {
	it('a section with a summary shows it until a record is opened', () => {
		hold(...ALL_READ);
		world.data.rows = [];
		world.data.ageing = fake(PurchaseAgeing);
		(page as { url: URL }).url = new URL('http://localhost/purchase/payables');
		const root = mountIn(PurchaseApp, { section: 'payables' });
		expect(root.querySelector('[data-testid="payables-overview"]')).not.toBeNull();
	});

	it('a section without one asks for a record to be picked', () => {
		hold(...ALL_READ);
		world.data.rows = [];
		const root = mountIn(PurchaseApp, { section: 'orders' });
		expect(root.querySelector('[data-testid="payables-overview"]')).toBeNull();
		expect(root.querySelector('[data-testid="purchase-order-detail"]')).toBeNull();
	});

	it('an open record shows its own detail, with its row marked current', () => {
		hold(...ALL_READ);
		world.data.rows = [row(ID)];
		world.data.order = fakePurchaseOrder({
			id: ID,
			number: 'PO-1',
			supplier_name: 'Alpha Labs',
			state: 'placed',
			lines: [],
			receipts: []
		});
		(page as { url: URL }).url = new URL(`http://localhost/purchase/orders/${ID}`);
		const root = mountIn(PurchaseApp, { section: 'orders', id: ID });
		expect(root.querySelector('[data-testid="purchase-order-detail"]')).not.toBeNull();
		expect(root.querySelector('[data-testid="purchase-list"] a[aria-current]')).not.toBeNull();
	});

	// lane OA: a payables row of the old books is its own resource, opened at /purchase/payables/opening/{id}
	it('an opening payable links to and opens as its own record, never a bill', () => {
		hold(...ALL_READ);
		world.data.rows = [row(ID, { title: 'OB-3 · Alpha Labs', opening: true })];
		(page as { url: URL }).url = new URL('http://localhost/purchase/payables');
		const root = mountIn(PurchaseApp, { section: 'payables' });
		expect(root.querySelector('[data-testid="purchase-list"] a')?.getAttribute('href')).toBe(
			`/purchase/payables/opening/${ID}`
		);
		cleanup();
		world.data.openingPayable = fakeOpeningPayable({ id: ID, missing_fields: [] });
		(page as { url: URL }).url = new URL(`http://localhost/purchase/payables/opening/${ID}`);
		const opened = mountIn(PurchaseApp, { section: 'payables', id: ID, opening: true });
		expect(opened.querySelector('[data-testid="opening-payable-detail"]')).not.toBeNull();
		expect(opened.querySelector('[data-testid="purchase-bill-detail"]')).toBeNull();
	});

	it('a supplier opens as a supplier', () => {
		hold(...ALL_READ);
		world.data.rows = [];
		world.data.supplier = fakePurchaseSupplier({ name: 'Alpha Labs' });
		(page as { url: URL }).url = new URL(`http://localhost/purchase/suppliers/${ID}`);
		const root = mountIn(PurchaseApp, { section: 'suppliers', id: ID });
		expect(root.querySelector('[data-testid="supplier-detail"]')).not.toBeNull();
		flushSync();
	});
});
