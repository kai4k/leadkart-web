/**
 * The Purchase gateway end to end over a stubbed `fetch`: every function asks Go's path with the right verb and body, reads a
 * keyset page as `{ items, hasMore }`, parses the answer against the generated contract, and a write answers the record
 * (200), the new id (201) or nothing (204 -> null).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import { ConflictError } from '#lib/api/errors.ts';
import * as gw from '#lib/features/purchase/api.ts';
import {
	OpeningPayableDto,
	PurchaseAgeing,
	PurchaseBalances,
	PurchaseBill,
	PurchaseBillPage,
	PurchaseChallan,
	PurchaseChallanPage,
	PurchaseCreditApplicationPage,
	PurchaseDebitNote,
	PurchaseDebitNotePage,
	PurchaseGoodsReceipt,
	PurchaseGoodsReceiptPage,
	PurchaseItc04,
	PurchaseLedgerPage,
	PurchaseMaterial,
	PurchaseMaterialOptions,
	PurchaseMaterialPage,
	PurchaseMovementPage,
	PurchaseOrder,
	PurchaseOrderPage,
	PurchasePayablePage,
	PurchasePayment,
	PurchasePaymentPage,
	PurchaseSupplier,
	PurchaseSupplierOptions,
	PurchaseSupplierPage
} from '#lib/api/generated/index.ts';
import { fake, fakeCreatedNumber } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const ID = '00000000-0000-4000-8000-000000000042';
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function stub(response: () => Response) {
	const f = vi.fn().mockImplementation(() => Promise.resolve(response()));
	vi.stubGlobal('fetch', f);
	return () => {
		const [input, init] = f.mock.calls.at(-1) as [string, RequestInit | undefined];
		return {
			url: new URL(String(input), 'http://x'),
			method: init?.method ?? 'GET',
			body: init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined
		};
	};
}

const page = <S extends z.ZodType>(schema: S) => fake(schema, { has_more: false } as never);

describe('lists: a keyset page of the plural noun', () => {
	const lists: Array<
		[string, (p?: Record<string, string>) => Promise<unknown>, string, z.ZodType]
	> = [
		['suppliers', gw.listSuppliers, '/api/v1/purchase/suppliers', PurchaseSupplierPage],
		['materials', gw.listMaterials, '/api/v1/purchase/materials', PurchaseMaterialPage],
		['orders', gw.listOrders, '/api/v1/purchase/orders', PurchaseOrderPage],
		['receipts', gw.listReceipts, '/api/v1/purchase/goods-receipts', PurchaseGoodsReceiptPage],
		['bills', gw.listBills, '/api/v1/purchase/bills', PurchaseBillPage],
		['payments', gw.listPayments, '/api/v1/purchase/payments', PurchasePaymentPage],
		['payables', gw.listPayables, '/api/v1/purchase/payables', PurchasePayablePage],
		['debit notes', gw.listDebitNotes, '/api/v1/purchase/debit-notes', PurchaseDebitNotePage],
		['challans', gw.listChallans, '/api/v1/purchase/job-work-challans', PurchaseChallanPage]
	];

	it.each(lists)(
		'%s: the path, the filters and the cursor ride the query',
		async (_n, list, path, schema) => {
			const last = stub(() => json(page(schema)));
			const got = (await list({ cursor: 'c1', q: 'abc' })) as {
				items: unknown[];
				has_more: boolean;
			};
			const { url, method } = last();
			expect(method).toBe('GET');
			expect(url.pathname).toBe(path);
			expect(url.searchParams.get('cursor')).toBe('c1');
			expect(url.searchParams.get('q')).toBe('abc');
			expect(Array.isArray(got.items)).toBe(true);
			expect(got.has_more).toBe(false);
		}
	);

	it('a page that has more carries the cursor for the next', async () => {
		stub(() => json(fake(PurchaseOrderPage, { has_more: true, next_cursor: 'next-1' })));
		const got = await gw.listOrders();
		expect(got.has_more).toBe(true);
		expect(got.next_cursor).toBe('next-1');
	});

	it('a ledger and a movement list sit under their record', async () => {
		const last = stub(() => json(page(PurchaseLedgerPage)));
		await gw.listSupplierLedger(ID, { cursor: 'x' });
		expect(last().url.pathname).toBe(`/api/v1/purchase/suppliers/${ID}/ledger-entries`);
		const moves = stub(() => json(page(PurchaseMovementPage)));
		await gw.listMaterialMovements(ID);
		expect(moves().url.pathname).toBe(`/api/v1/purchase/materials/${ID}/movements`);
	});
});

describe('what a payment was set against', () => {
	const applicationPage = (cursor: string | null) =>
		json({
			...fake(PurchaseCreditApplicationPage, { has_more: cursor !== null }),
			...(cursor ? { next_cursor: cursor } : {})
		});

	it('follows next_cursor, so a payment set against many bills shows every one', async () => {
		const pages = ['c1', 'c2', null];
		const calls: string[] = [];
		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation((input: string) => {
				calls.push(new URL(String(input), 'http://x').searchParams.get('cursor') ?? '');
				return Promise.resolve(applicationPage(pages[calls.length - 1]!));
			})
		);
		const all = await gw.listPaymentApplications(ID);
		expect(calls).toEqual(['', 'c1', 'c2']);
		expect(all.length).toBeGreaterThan(0);
	});

	it('stops after a bounded number of pages, however many the server offers', async () => {
		const f = vi.fn().mockImplementation(() => Promise.resolve(applicationPage('more')));
		vi.stubGlobal('fetch', f);
		await gw.listPaymentApplications(ID);
		expect(f.mock.calls.length).toBeLessThanOrEqual(20);
		expect(f.mock.calls.length).toBeGreaterThan(1);
	});

	it('reads the credit applications whose source is the payment, as its items', async () => {
		const last = stub(() => json({ items: [], has_more: false }));
		await expect(gw.listPaymentApplications(ID)).resolves.toEqual([]);
		expect(last().url.pathname).toBe('/api/v1/purchase/credit-applications');
		expect(last().url.searchParams.get('source_id')).toBe(ID);
	});
});

describe('reads of one record', () => {
	const details: Array<[string, (id: string) => Promise<unknown>, string, z.ZodType]> = [
		['supplier', gw.getSupplier, 'suppliers', PurchaseSupplier],
		['material', gw.getMaterial, 'materials', PurchaseMaterial],
		['order', gw.getOrder, 'orders', PurchaseOrder],
		['receipt', gw.getReceipt, 'goods-receipts', PurchaseGoodsReceipt],
		['bill', gw.getBill, 'bills', PurchaseBill],
		['payment', gw.getPayment, 'payments', PurchasePayment],
		['debit note', gw.getDebitNote, 'debit-notes', PurchaseDebitNote],
		['challan', gw.getChallan, 'job-work-challans', PurchaseChallan],
		// what the company owed a supplier at the cut-over (lane OA): its own resource, never a bill
		['opening payable', gw.getOpeningPayable, 'opening-payables', OpeningPayableDto]
	];
	it.each(details)('%s: GET its path and parses it', async (_n, get, noun, schema) => {
		const last = stub(() => json(fake(schema)));
		const got = (await get(ID)) as { id: string };
		expect(last().url.pathname).toBe(`/api/v1/purchase/${noun}/${ID}`);
		expect(typeof got.id).toBe('string');
	});

	it('an id with a slash cannot leave its path segment', async () => {
		const last = stub(() => json(fake(PurchaseSupplier)));
		await gw.getSupplier('a/../b');
		expect(last().url.pathname).not.toContain('/../');
	});

	it('an answer that is not the contract is refused, not shown', async () => {
		stub(() => json({ id: 'nope' }));
		await expect(gw.getOrder(ID)).rejects.toThrow();
	});
});

describe('option lists and derived views', () => {
	it('supplier and material options are the bare items', async () => {
		let last = stub(() => json(fake(PurchaseSupplierOptions)));
		const suppliers = await gw.supplierOptions();
		expect(last().url.pathname).toBe('/api/v1/purchase/suppliers/options');
		expect(Array.isArray(suppliers)).toBe(true);
		last = stub(() => json(fake(PurchaseMaterialOptions)));
		const materials = await gw.materialOptions();
		expect(last().url.pathname).toBe('/api/v1/purchase/materials/options');
		expect(Array.isArray(materials)).toBe(true);
	});

	it('ageing, balances and the ITC-04 return are read from their own paths', async () => {
		let last = stub(() => json(fake(PurchaseAgeing)));
		await gw.payablesAgeing();
		expect(last().url.pathname).toBe('/api/v1/purchase/payables/ageing-buckets');
		last = stub(() => json(fake(PurchaseBalances)));
		expect(Array.isArray(await gw.jobWorkBalances())).toBe(true);
		expect(last().url.pathname).toBe('/api/v1/purchase/job-work-balances');
		last = stub(() => json(fake(PurchaseItc04)));
		await gw.itc04('2026-04-01', '2026-06-30');
		expect(last().url.searchParams.get('from')).toBe('2026-04-01');
		expect(last().url.searchParams.get('to')).toBe('2026-06-30');
		expect(last().url.searchParams.get('format')).toBeNull();
	});
});

describe('writes', () => {
	const created = () => json(fakeCreatedNumber({ id: ID, number: 'X-1' }), 201);
	const creates: Array<[string, (b: never) => Promise<unknown>, string]> = [
		['createSupplier', gw.createSupplier as never, '/api/v1/purchase/suppliers'],
		['createMaterial', gw.createMaterial as never, '/api/v1/purchase/materials'],
		['createOrder', gw.createOrder as never, '/api/v1/purchase/orders'],
		['postReceipt', gw.postReceipt as never, '/api/v1/purchase/goods-receipts'],
		['postBill', gw.postBill as never, '/api/v1/purchase/bills'],
		['recordPayment', gw.recordPayment as never, '/api/v1/purchase/payments'],
		['issueDebitNote', gw.issueDebitNote as never, '/api/v1/purchase/debit-notes'],
		['sendChallan', gw.sendChallan as never, '/api/v1/purchase/job-work-challans']
	];
	it.each(creates)('%s POSTs the body and answers the new id', async (_n, create, path) => {
		const last = stub(created);
		const got = await create({ marker: 1 } as never);
		expect(got).toMatchObject({ id: ID, number: 'X-1' });
		expect(last()).toMatchObject({ method: 'POST', body: { marker: 1 } });
		expect(last().url.pathname).toBe(path);
	});

	type Step = [string, () => Promise<unknown>, string, string, z.ZodType, unknown?];
	const steps: Step[] = [
		[
			'updateSupplier',
			() => gw.updateSupplier(ID, { x: 1 } as never),
			'PATCH',
			`suppliers/${ID}`,
			PurchaseSupplier,
			{ x: 1 }
		],
		[
			'deactivateSupplier',
			() => gw.deactivateSupplier(ID),
			'POST',
			`suppliers/${ID}/deactivate`,
			PurchaseSupplier,
			{}
		],
		[
			'reactivateSupplier',
			() => gw.reactivateSupplier(ID),
			'POST',
			`suppliers/${ID}/reactivate`,
			PurchaseSupplier,
			{}
		],
		[
			'updateMaterial',
			() => gw.updateMaterial(ID, { x: 1 } as never),
			'PATCH',
			`materials/${ID}`,
			PurchaseMaterial,
			{ x: 1 }
		],
		[
			'deactivateMaterial',
			() => gw.deactivateMaterial(ID),
			'POST',
			`materials/${ID}/deactivate`,
			PurchaseMaterial,
			{}
		],
		[
			'reactivateMaterial',
			() => gw.reactivateMaterial(ID),
			'POST',
			`materials/${ID}/reactivate`,
			PurchaseMaterial,
			{}
		],
		[
			'adjustMaterial',
			() => gw.adjustMaterial(ID, { delta: -2 } as never),
			'POST',
			`materials/${ID}/adjustments`,
			PurchaseMaterial,
			{ delta: -2 }
		],
		[
			'editOrder',
			() => gw.editOrder(ID, { x: 1 } as never),
			'PATCH',
			`orders/${ID}`,
			PurchaseOrder,
			{ x: 1 }
		],
		['placeOrder', () => gw.placeOrder(ID), 'POST', `orders/${ID}/placements`, PurchaseOrder, {}],
		[
			'cancelOrder',
			() => gw.cancelOrder(ID, 'Wrong supplier'),
			'POST',
			`orders/${ID}/cancel`,
			PurchaseOrder,
			{ reason: 'Wrong supplier' }
		],
		[
			'shortCloseOrder',
			() => gw.shortCloseOrder(ID, 'Supplier stopped'),
			'POST',
			`orders/${ID}/short-closures`,
			PurchaseOrder,
			{ reason: 'Supplier stopped' }
		],
		[
			'acceptVariance',
			() => gw.acceptVariance(ID),
			'POST',
			`bills/${ID}/variance-acceptances`,
			PurchaseBill,
			{}
		],
		[
			'recordCreditNote',
			() => gw.recordCreditNote(ID, { credit_ref: 'CN-1' } as never),
			'POST',
			`debit-notes/${ID}/credit-notes`,
			PurchaseDebitNote,
			{ credit_ref: 'CN-1' }
		],
		[
			'retryReceipt',
			() => gw.retryReceipt(ID),
			'POST',
			`goods-receipts/${ID}/retry`,
			PurchaseGoodsReceipt,
			{}
		],
		[
			'retryDebitNote',
			() => gw.retryDebitNote(ID),
			'POST',
			`debit-notes/${ID}/retry`,
			PurchaseDebitNote,
			{}
		],
		[
			'receiveChallan',
			() => gw.receiveChallan(ID, { fg_qty: 3 } as never),
			'POST',
			`job-work-challans/${ID}/receipts`,
			PurchaseChallan,
			{ fg_qty: 3 }
		],
		// an opening bill an import landed without its number takes one, once (lane OA, BFF 5ab)
		[
			'fillOpeningPayableBillNumber',
			() => gw.fillOpeningPayableBillNumber(ID, { bill_number: 'INV-77' }),
			'PATCH',
			`opening-payables/${ID}`,
			OpeningPayableDto,
			{ bill_number: 'INV-77' }
		]
	];
	it.each(steps)(
		'%s answers the record (200) as the verb and body say',
		async (_n, run, method, path, schema, body) => {
			const last = stub(() => json(fake(schema)));
			const got = (await run()) as { id: string };
			expect(typeof got.id).toBe('string');
			expect(last().method).toBe(method);
			expect(last().url.pathname).toBe(`/api/v1/purchase/${path}`);
			expect(last().body).toEqual(body);
		}
	);

	it.each(steps)('%s answers null on 204 (may write, may not read)', async (_n, run) => {
		stub(() => new Response(null, { status: 204 }));
		expect(await run()).toBeNull();
	});

	it('a create that Go answers 204 is null too', async () => {
		stub(() => new Response(null, { status: 204 }));
		expect(await gw.createOrder({ supplier_id: ID, lines: [] })).toBeNull();
	});

	it.each([
		['retryReceipt', () => gw.retryReceipt(ID)],
		['retryDebitNote', () => gw.retryDebitNote(ID)]
	])(
		'%s on a document Inventory already answered is a typed conflict, not_pending',
		async (_n, run) => {
			stub(() =>
				json({ type: 'about:blank', title: 'Conflict', status: 409, error: 'not_pending' }, 409)
			);
			const err = await run().catch((e: unknown) => e);
			expect(err).toBeInstanceOf(ConflictError);
			expect((err as ConflictError).code).toBe('not_pending');
		}
	);

	it('a create answers its status, so the toast can say it is taking stock in', async () => {
		stub(() => json({ id: ID, number: 'GRN-1', status: 'pending' }, 201));
		expect(await gw.postReceipt({} as never)).toMatchObject({ status: 'pending' });
	});

	it('a refusal from Go reaches the caller as an error, not as data', async () => {
		stub(() =>
			json({ type: 'about:blank', title: 'Conflict', status: 409, code: 'conflict' }, 409)
		);
		await expect(gw.placeOrder(ID)).rejects.toMatchObject({ status: 409 });
	});
});

describe('the ITC-04 file', () => {
	it('is one named table of the same period as CSV, a blob', async () => {
		const last = stub(() => new Response('a,b\n', { headers: { 'content-type': 'text/csv' } }));
		const blob = await gw.itc04Csv('2026-04-01', '2026-06-30', '5A');
		expect(last().url.searchParams.get('format')).toBe('csv');
		expect(last().url.searchParams.get('table')).toBe('5A');
		expect(await blob.text()).toBe('a,b\n');
	});
});
