/**
 * The Supplier payments list on the shared list framework: Go's sorts, filters and search ride the query as Go names
 * them, the sort Go applied is read back, a filter alone says nothing matches (with Clear filters), and the figures the
 * list and the payment carry (credit available on a payable, a payment recorded by LeadKart support) are said.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { flushSync } from 'svelte';

const h = vi.hoisted(() => ({ goto: undefined as unknown as Mock }));
vi.mock('#lib/features/saved-views/index.ts', async () => ({
	SavedViewsMenu: (await import('../../stubs/Empty.svelte')).default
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
	return { page: createReactiveUrlPage(new URL('http://localhost/purchase/payments')) };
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
				effective_permissions: [...(globalThis as never as { __held: Set<string> }).__held],
				is_super_user: false
			};
		},
		canAny: (...p: string[]) =>
			p.some((x) => (globalThis as never as { __held: Set<string> }).__held.has(x)),
		can: (x: string) => (globalThis as never as { __held: Set<string> }).__held.has(x),
		principal: { membershipId: 'me' }
	}
}));

import type { ListSortSpec } from '#lib/components/data/list-config.ts';
import { page as kitPage } from '$app/state';
import { P } from '#lib/features/auth/index.ts';
import PurchaseApp from '#lib/features/purchase/components/PurchaseApp.svelte';
import {
	paymentListParams,
	SUPPLIER_PAYMENTS_LIST,
	supplierPaymentFields
} from '#lib/features/purchase/list-config.ts';
import { payableRow, paymentRow } from '#lib/features/purchase/view-models.ts';
import { fakePayable, fakePurchasePayment } from '../../../support/fake/vitest.ts';
import { cleanup, mountIn, resetWorld, world } from './purchase-queries-stand-in.ts';

const page = kitPage as unknown as { url: URL };
const g = globalThis as never as { __held: Set<string> };
const SUPPLIER = '00000000-0000-4000-8000-0000000000aa';

beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	resetWorld();
	world.held = new Set([P.purchasePaymentsRead]);
	g.__held = world.held;
	page.url = new URL('http://localhost/purchase/payments');
	h.goto.mockClear();
});
afterEach(cleanup);

describe('the config', () => {
	it('offers Go’s four sorts, newest paid first', () => {
		const spec = SUPPLIER_PAYMENTS_LIST.sort as ListSortSpec;
		expect(spec.options.map((o) => o.value)).toEqual([
			'date:desc',
			'date:asc',
			'amount:desc',
			'amount:asc'
		]);
	});

	it('is the web’s own key, filters on status, method, the paid days and the supplier', () => {
		expect(SUPPLIER_PAYMENTS_LIST.key).toBe('purchase.supplier_payments');
		expect(Object.keys(SUPPLIER_PAYMENTS_LIST.url)).toEqual([
			'status',
			'method',
			'paid_from',
			'paid_to',
			'supplier_id'
		]);
		expect(
			supplierPaymentFields().find((f) => f.key === 'method') &&
				(
					supplierPaymentFields().find((f) => f.key === 'method') as {
						options: { value: string }[];
					}
				).options.map((o) => o.value)
		).toEqual(['neft', 'rtgs', 'upi', 'cheque', 'cash']);
	});

	it('takes only a supplier id in the address, whatever the supplier choices are', () => {
		const accept = SUPPLIER_PAYMENTS_LIST.accept!;
		expect(accept.supplier_id!(SUPPLIER)).toBe(true);
		expect(accept.supplier_id!('not-an-id')).toBe(false);
		expect(accept.paid_from!('2026-12-01')).toBe(true);
		expect(accept.paid_from!('yesterday')).toBe(false);
	});
});

describe('the query', () => {
	it('sends the sort, filters and search as Go names them, and nothing that is not set', () => {
		expect(
			paymentListParams(
				{
					status: ['unapplied'],
					method: ['neft', 'upi'],
					paid_from: '2026-12-01',
					supplier_id: SUPPLIER
				},
				'  PAY-4 ',
				'amount:asc'
			)
		).toEqual({
			sort: 'amount:asc',
			status: ['unapplied'],
			method: ['neft', 'upi'],
			paid_from: '2026-12-01',
			paid_to: undefined,
			supplier_id: SUPPLIER,
			q: 'PAY-4'
		});
	});

	it('does not search for one character, which Go would refuse', () => {
		expect(paymentListParams({}, 'z', 'date:desc').q).toBeUndefined();
	});
});

describe('the list page', () => {
	it('asks Go for the address’s sort and filters', () => {
		page.url = new URL(
			'http://localhost/purchase/payments?sort=amount%3Adesc&status=cancelled&method=cheque&paid_to=2026-12-31'
		);
		mountIn(PurchaseApp, { section: 'payments' });
		expect(world.asked.payments!()).toMatchObject({
			sort: 'amount:desc',
			status: ['cancelled'],
			method: ['cheque'],
			paid_to: '2026-12-31'
		});
	});

	it('asks for the default sort, paid last first, when the address has none', () => {
		mountIn(PurchaseApp, { section: 'payments' });
		expect(world.asked.payments!()).toMatchObject({ sort: 'date:desc' });
	});

	it('shows a sort menu and a search box', () => {
		const root = mountIn(PurchaseApp, { section: 'payments' });
		expect(root.querySelector('input[type="search"], [role="searchbox"]')).not.toBeNull();
		expect(root.textContent).toContain('Paid last first');
	});

	it('a filter alone says nothing matches and offers Clear filters; a bare empty list does not', () => {
		world.data.rows = [];
		let root = mountIn(PurchaseApp, { section: 'payments' });
		expect(root.textContent).not.toContain('Clear filters');
		cleanup();
		page.url = new URL('http://localhost/purchase/payments?status=cancelled');
		root = mountIn(PurchaseApp, { section: 'payments' });
		expect(root.textContent).toContain('Nothing matches these filters');
		const clear = [...root.querySelectorAll('button')].find((b) =>
			b.textContent?.includes('Clear filters')
		);
		expect(clear).toBeDefined();
		clear!.click();
		flushSync();
		expect(h.goto).toHaveBeenCalled();
	});

	it('keeps a repeated filter on every record link', () => {
		page.url = new URL('http://localhost/purchase/payments?method=neft&method=upi');
		world.data.rows = [
			{
				id: '00000000-0000-4000-8000-000000000001',
				title: 'PAY-1',
				sub: '',
				meta: '',
				badge: { label: 'Settled', variant: 'success' }
			}
		];
		const root = mountIn(PurchaseApp, { section: 'payments' });
		expect(
			root.querySelector<HTMLAnchorElement>('[data-testid="purchase-list"] a')!.getAttribute('href')
		).toBe('/purchase/payments/00000000-0000-4000-8000-000000000001?method=neft&method=upi');
	});
});

describe('what the rows say', () => {
	it('a payable says the credit the supplier holds, beside the due day', () => {
		const row = payableRow(fakePayable({ invoice_no: 'INV-9', supplier_credit_paise: 25_000 }));
		expect(row.sub).toContain('₹250.00 credit available');
		expect(row.sub).toContain('Invoice INV-9');
	});

	it('a payable with no credit says nothing of it', () => {
		expect(payableRow(fakePayable({ supplier_credit_paise: 0 })).sub).not.toContain('credit');
	});

	it('a cancelled payment is struck through', () => {
		expect(paymentRow(fakePurchasePayment({ cancelled_at: '2026-12-01T10:00:00Z' })).struck).toBe(
			true
		);
	});
});
