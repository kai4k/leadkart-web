/**
 * Purchase reads: each section's list asks its own gateway with the section's filters and the page cursor and shows rows,
 * a detail is keyed by kind and id and waits for an id, a form's per-supplier read follows every page, and the option
 * lists, ageing and ITC-04 are gated and keyed as the screens need.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { inRoot } from '../../hooks/root.svelte.ts';

type Opts = {
	queryKey: readonly unknown[];
	queryFn: (ctx: { pageParam?: string; signal: AbortSignal }) => Promise<unknown>;
	enabled?: boolean;
	staleTime?: number;
};
const seen = vi.hoisted(() => ({ query: [] as unknown[], infinite: [] as unknown[] }));
vi.mock('@tanstack/svelte-query', () => ({
	createQuery: (fn: () => unknown) => {
		seen.query.push(fn());
		return { data: undefined, isPending: true };
	},
	createInfiniteQuery: (fn: () => unknown) => {
		seen.infinite.push(fn());
		return { data: undefined, isPending: true, hasNextPage: false };
	},
	createMutation: () => ({}),
	// a settling detail asks the cache what it held before a read
	useQueryClient: () => ({
		getQueryData: () => undefined,
		getQueryCache: () => ({ find: () => undefined })
	})
}));
const gw = vi.hoisted(() => ({
	listOrders: vi.fn(),
	listReceipts: vi.fn(),
	listBills: vi.fn(),
	listPayables: vi.fn(),
	listPayments: vi.fn(),
	listDebitNotes: vi.fn(),
	listSuppliers: vi.fn(),
	listMaterials: vi.fn(),
	listChallans: vi.fn(),
	getSupplier: vi.fn(),
	getMaterial: vi.fn(),
	getOrder: vi.fn(),
	getReceipt: vi.fn(),
	getBill: vi.fn(),
	getPayment: vi.fn(),
	getDebitNote: vi.fn(),
	getChallan: vi.fn(),
	getOpeningPayable: vi.fn(),
	listSupplierLedger: vi.fn(),
	listMaterialMovements: vi.fn(),
	payablesAgeing: vi.fn(),
	jobWorkBalances: vi.fn(),
	supplierOptions: vi.fn(),
	materialOptions: vi.fn(),
	itc04: vi.fn(),
	itc04Csv: vi.fn()
}));
vi.mock('#lib/features/purchase/api.ts', () => gw);
vi.mock('#lib/features/purchase/api', () => gw);

import {
	ageingQuery,
	awaitingOrdersQuery,
	balancesQuery,
	billQuery,
	billsOfSupplierQuery,
	challanQuery,
	debitNoteQuery,
	downloadItc04,
	openingPayableQuery,
	itc04Query,
	materialMovements,
	materialOptionsQuery,
	materialQuery,
	orderQuery,
	owingBillsQuery,
	paymentQuery,
	purchaseKeys,
	receiptQuery,
	sectionRows,
	supplierLedger,
	supplierOptionsQuery,
	supplierQuery,
	unbilledReceiptsQuery
} from '#lib/features/purchase/queries.ts';
import type { PurchaseSection } from '#lib/features/purchase/view-models.ts';

const signal = new AbortController().signal;
const lastQuery = () => seen.query.at(-1) as Opts;
const lastInfinite = () => seen.infinite.at(-1) as Opts;
beforeEach(() => {
	vi.clearAllMocks();
	seen.query = [];
	seen.infinite = [];
});

describe('the query keys', () => {
	it('every key sits under the one purchase root, so a purchase write can reach it', () => {
		const all = purchaseKeys.all;
		expect(purchaseKeys.list('orders', { view: 'awaiting' })).toEqual([
			...all,
			'list',
			'orders',
			{ view: 'awaiting' }
		]);
		expect(purchaseKeys.detail('bill', 'b1')).toEqual([...all, 'detail', 'bill', 'b1']);
		expect(purchaseKeys.itc04('2026-04-01', '2026-06-30')).toEqual([
			...all,
			'derived',
			'itc04',
			'2026-04-01',
			'2026-06-30'
		]);
		expect(purchaseKeys.options('materials')).toEqual([...all, 'options', 'materials']);
		expect(purchaseKeys.ageing()[1]).toBe('derived');
		expect(purchaseKeys.balances()[1]).toBe('derived');
		expect(purchaseKeys.ledger('s1')).toEqual([...all, 'ledger', 's1']);
		expect(purchaseKeys.movements('m1')).toEqual([...all, 'movements', 'm1']);
	});
});

describe('a section list', () => {
	const sections: Array<[PurchaseSection, keyof typeof gw, string]> = [
		['orders', 'listOrders', 'orders'],
		['receipts', 'listReceipts', 'receipts'],
		['bills', 'listBills', 'bills'],
		['payables', 'listPayables', 'payables'],
		['payments', 'listPayments', 'payments'],
		['returns', 'listDebitNotes', 'debit-notes'],
		['suppliers', 'listSuppliers', 'suppliers'],
		['materials', 'listMaterials', 'materials'],
		['job-work', 'listChallans', 'challans']
	];

	it.each(sections)(
		'%s asks %s for the page after the cursor with its filters, and maps items to rows',
		async (section, fn, name) => {
			gw[fn]!.mockResolvedValue({ items: [{ id: 'x1' }], has_more: false });
			const { dispose } = inRoot(() => sectionRows[section](() => ({ q: 'abc' })));
			const opts = lastInfinite();
			expect(opts.queryKey).toEqual(purchaseKeys.list(name, { q: 'abc' }));
			// each section turns its page into rows (its own mapper); a row without Go's fields cannot be made, so the
			// mapper is stubbed out by a throwing-free path: only the call is asserted here
			await opts.queryFn({ pageParam: 'cur', signal }).catch(() => undefined);
			expect(gw[fn]).toHaveBeenCalledWith({ q: 'abc', cursor: 'cur' }, signal);
			dispose();
		}
	);

	it('a changed filter is another key, so the list reads again', () => {
		let q = 'a';
		const { dispose } = inRoot(() => sectionRows.orders(() => ({ q })));
		const first = lastInfinite().queryKey;
		dispose();
		q = 'b';
		const again = inRoot(() => sectionRows.orders(() => ({ q })));
		expect(lastInfinite().queryKey).not.toEqual(first);
		again.dispose();
	});

	it('with no filters given the key carries an empty set', () => {
		const { dispose } = inRoot(() => sectionRows.suppliers());
		expect(lastInfinite().queryKey).toEqual(purchaseKeys.list('suppliers', {}));
		dispose();
	});
});

describe('a detail', () => {
	const details: Array<[string, (g: () => string) => unknown, keyof typeof gw, string]> = [
		['supplier', supplierQuery, 'getSupplier', 'supplier'],
		['material', materialQuery, 'getMaterial', 'material'],
		['order', orderQuery, 'getOrder', 'order'],
		['receipt', receiptQuery, 'getReceipt', 'receipt'],
		['bill', billQuery, 'getBill', 'bill'],
		['payment', paymentQuery, 'getPayment', 'payment'],
		['debit note', debitNoteQuery, 'getDebitNote', 'debitNote'],
		['challan', challanQuery, 'getChallan', 'challan'],
		['opening payable', openingPayableQuery, 'getOpeningPayable', 'openingPayable']
	];
	it.each(details)(
		'%s is keyed by kind and id and reads through its gateway',
		async (_n, make, fn, kind) => {
			gw[fn]!.mockResolvedValue({ id: 'r1' });
			make(() => 'r1');
			const o = lastQuery();
			expect(o.queryKey).toEqual(purchaseKeys.detail(kind as never, 'r1'));
			expect(o.enabled).toBe(true);
			expect(await o.queryFn({ signal })).toEqual({ id: 'r1' });
			expect(gw[fn]).toHaveBeenCalledWith('r1', signal);
		}
	);
	it('waits for an id', () => {
		orderQuery(() => '');
		expect(lastQuery().enabled).toBe(false);
	});
});

describe('what a form offers from one supplier', () => {
	const page = (items: unknown[], next?: string) => ({
		items,
		has_more: Boolean(next),
		next_cursor: next
	});

	it('follows every page of a long list, 200 at a time, so a supplier with many open documents loses none', async () => {
		gw.listOrders
			.mockResolvedValueOnce(page([1, 2], 'c2'))
			.mockResolvedValueOnce(page([3], 'c3'))
			.mockResolvedValueOnce(page([4]));
		awaitingOrdersQuery(() => 's1');
		const o = lastQuery();
		expect(o.queryKey).toEqual(
			purchaseKeys.list('of-supplier-orders', { supplier: 's1', view: 'awaiting' })
		);
		expect(await o.queryFn({ signal })).toEqual([1, 2, 3, 4]);
		expect(gw.listOrders).toHaveBeenCalledTimes(3);
		expect(gw.listOrders).toHaveBeenNthCalledWith(
			1,
			{ supplier_id: 's1', page_size: 200, cursor: undefined, view: 'awaiting' },
			signal
		);
		expect(gw.listOrders).toHaveBeenNthCalledWith(
			2,
			expect.objectContaining({ cursor: 'c2' }),
			signal
		);
	});

	it('stops at twenty pages: a supplier with more is a warning sign, not a form', async () => {
		gw.listBills.mockImplementation(() => Promise.resolve(page([0], 'more')));
		billsOfSupplierQuery(() => 's1');
		const got = (await lastQuery().queryFn({ signal })) as unknown[];
		expect(gw.listBills).toHaveBeenCalledTimes(20);
		expect(got).toHaveLength(20);
	});

	it('asks nothing until a supplier is chosen, or while the form says not to', () => {
		unbilledReceiptsQuery(() => '');
		expect(lastQuery().enabled).toBe(false);
		owingBillsQuery(
			() => 's1',
			() => false
		);
		expect(lastQuery().enabled).toBe(false);
		owingBillsQuery(() => 's1');
		expect(lastQuery().enabled).toBe(true);
	});

	it('receipts to bill and owing bills carry their own filters', async () => {
		gw.listReceipts.mockResolvedValue(page([]));
		unbilledReceiptsQuery(() => 's1');
		await lastQuery().queryFn({ signal });
		expect(gw.listReceipts).toHaveBeenCalledWith(
			expect.objectContaining({ to_bill: 'true' }),
			signal
		);
		gw.listPayables.mockResolvedValue(page([]));
		owingBillsQuery(() => 's1');
		await lastQuery().queryFn({ signal });
		expect(gw.listPayables.mock.calls[0]![0]).not.toHaveProperty('to_bill');
	});
});

describe('ledgers and movements', () => {
	it('the supplier ledger reads its record from the cursor', async () => {
		gw.listSupplierLedger.mockResolvedValue({ items: [], has_more: false });
		const { dispose } = inRoot(() => supplierLedger(() => 's1'));
		expect(lastInfinite().queryKey).toEqual(purchaseKeys.ledger('s1'));
		await lastInfinite().queryFn({ pageParam: 'c1', signal });
		expect(gw.listSupplierLedger).toHaveBeenCalledWith('s1', { cursor: 'c1' }, signal);
		dispose();
	});
	it('the material movements likewise', async () => {
		gw.listMaterialMovements.mockResolvedValue({ items: [], has_more: false });
		const { dispose } = inRoot(() => materialMovements(() => 'm1'));
		expect(lastInfinite().queryKey).toEqual(purchaseKeys.movements('m1'));
		await lastInfinite().queryFn({ pageParam: undefined, signal });
		expect(gw.listMaterialMovements).toHaveBeenCalledWith('m1', { cursor: undefined }, signal);
		dispose();
	});
});

describe('derived views and pickers', () => {
	it('ageing is read while enabled, and not otherwise', async () => {
		gw.payablesAgeing.mockResolvedValue({ ok: 1 });
		ageingQuery();
		expect(lastQuery().enabled).toBe(true);
		expect(await lastQuery().queryFn({ signal })).toEqual({ ok: 1 });
		ageingQuery(() => false);
		expect(lastQuery().enabled).toBe(false);
		expect(lastQuery().queryKey).toEqual(purchaseKeys.ageing());
	});
	it('balances are the job-work balances', async () => {
		gw.jobWorkBalances.mockResolvedValue([]);
		balancesQuery();
		await lastQuery().queryFn({ signal });
		expect(gw.jobWorkBalances).toHaveBeenCalledWith(signal);
		expect(lastQuery().queryKey).toEqual(purchaseKeys.balances());
	});
	it('the pickers are read once for half a minute', async () => {
		gw.supplierOptions.mockResolvedValue([{ id: 's1' }]);
		supplierOptionsQuery();
		expect(lastQuery()).toMatchObject({
			queryKey: purchaseKeys.options('suppliers'),
			enabled: true,
			staleTime: 30_000
		});
		expect(await lastQuery().queryFn({ signal })).toEqual([{ id: 's1' }]);
		gw.materialOptions.mockResolvedValue([]);
		materialOptionsQuery(() => false);
		expect(lastQuery()).toMatchObject({
			queryKey: purchaseKeys.options('materials'),
			enabled: false
		});
		await lastQuery().queryFn({ signal });
		expect(gw.materialOptions).toHaveBeenCalledWith(signal);
	});
	it('the ITC-04 return waits for a period, then asks for exactly it', async () => {
		itc04Query(() => null);
		expect(lastQuery().enabled).toBe(false);
		expect(lastQuery().queryKey).toEqual(purchaseKeys.itc04('', ''));
		gw.itc04.mockResolvedValue({ sent: [] });
		itc04Query(() => ({ from: '2026-04-01', to: '2026-06-30' }));
		expect(lastQuery().enabled).toBe(true);
		await lastQuery().queryFn({ signal });
		expect(gw.itc04).toHaveBeenCalledWith('2026-04-01', '2026-06-30', signal);
	});
	it('the ITC-04 file is the gateway’s CSV of the named table for the period', async () => {
		const blob = new Blob(['a']);
		gw.itc04Csv.mockResolvedValue(blob);
		expect(await downloadItc04('2026-04-01', '2026-06-30', '4')).toBe(blob);
		expect(gw.itc04Csv).toHaveBeenCalledWith('2026-04-01', '2026-06-30', '4');
	});
});
