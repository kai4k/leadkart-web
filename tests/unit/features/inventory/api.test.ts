/**
 * Inventory gateway: Go's paths and query names, the generated shapes at the boundary, and the answers a write gives
 * (the product, or 204 as `null`; ids for creates).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	addBatch,
	createProduct,
	deactivateProduct,
	fillBatch,
	getProduct,
	listAllBatches,
	listBatchMovements,
	listBatches,
	listCategories,
	listFefoBatches,
	listProductMovements,
	listProducts,
	listScheduleClasses,
	logMovement,
	reactivateProduct,
	updateProduct
} from '#lib/features/inventory/api.ts';
import { ConflictError } from '#lib/api/api-errors.ts';
import { batch, GST_12, movement, product, U } from './inventory-record-factories';

import { fake } from '../../../support/fake/vitest.ts';
import {
	AddBatchResponse,
	CompanyScheduleClassDto,
	CompanyScheduleClassesDto,
	LogMovementResponse
} from '../../../../src/lib/api/generated/openapi-zod.ts';

afterEach(() => vi.unstubAllGlobals());

function answer(body: unknown, status = 200) {
	const fetchMock = vi.fn().mockImplementation(() =>
		Promise.resolve(
			status === 204
				? new Response(null, { status })
				: new Response(JSON.stringify(body), {
						status,
						headers: { 'content-type': 'application/json' }
					})
		)
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const urlOf = (f: ReturnType<typeof answer>) => String(f.mock.calls[0]![0]);
const initOf = (f: ReturnType<typeof answer>) => f.mock.calls[0]![1] as RequestInit;
const bodyOf = (f: ReturnType<typeof answer>) => JSON.parse(String(initOf(f).body));

describe('products', () => {
	it('lists with Go names: status, search, category, low_stock, expiring_within_days, page_size', async () => {
		const f = answer({
			items: [product()],
			has_more: true,
			next_cursor: 'abc_-1',
			sort: 'created:desc'
		});
		const page = await listProducts({
			status: 'active',
			search: 'para',
			category: ['Analgesic'],
			dosage_form: ['Tablet'],
			low_stock: true,
			expiring_within_days: 90,
			cursor: 'cur_1',
			page_size: 50
		});
		const url = new URL(urlOf(f), 'http://x');
		expect(url.pathname).toBe('/api/v1/inventory/products');
		expect(Object.fromEntries(url.searchParams)).toEqual({
			status: 'active',
			search: 'para',
			category: 'Analgesic',
			dosage_form: 'Tablet',
			low_stock: 'true',
			expiring_within_days: '90',
			cursor: 'cur_1',
			page_size: '50'
		});
		expect(page).toMatchObject({ has_more: true, next_cursor: 'abc_-1' });
		expect(page.items[0]?.name).toBe('Paracip 500');
	});

	it('low_stock false is not sent (Go: absent is no filter)', async () => {
		const f = answer({ items: [], has_more: false, sort: 'created:desc' });
		await listProducts({ low_stock: false });
		expect(urlOf(f)).toBe('/api/v1/inventory/products');
	});

	it('a product that drifted from the contract is a SchemaError, not a half-drawn row', async () => {
		answer({ items: [{ ...product(), stock_on_hand: 'many' }], has_more: false });
		await expect(listProducts()).rejects.toMatchObject({ name: 'SchemaError' });
	});

	it('reads one product by id', async () => {
		const f = answer(product());
		await getProduct(U(1));
		expect(urlOf(f)).toBe(`/api/v1/inventory/products/${U(1)}`);
	});

	it('create answers the new id (201)', async () => {
		const f = answer({ product_id: U(2) }, 201);
		const out = await createProduct({
			sku: 'AZE-250',
			name: 'Azee 250',
			dosage_form: 'Tablet',
			pack_size: '1 x 6',
			hsn_code: '30042019',
			gst_rate_id: GST_12
		});
		expect(initOf(f).method).toBe('POST');
		expect(urlOf(f)).toBe('/api/v1/inventory/products');
		expect(bodyOf(f)).toMatchObject({ sku: 'AZE-250', gst_rate_id: GST_12 });
		expect(out).toEqual({ product_id: U(2) });
	});

	it('edit, deactivate and reactivate answer the product (ADR 0074) or null on 204', async () => {
		const f = answer(product({ name: 'Paracip 650' }));
		expect((await updateProduct(U(1), { name: 'Paracip 650' }))?.name).toBe('Paracip 650');
		expect(initOf(f).method).toBe('PATCH');
		expect(urlOf(f)).toBe(`/api/v1/inventory/products/${U(1)}`);

		const g = answer(product({ is_active: false }));
		expect((await deactivateProduct(U(1)))?.is_active).toBe(false);
		expect(urlOf(g)).toBe(`/api/v1/inventory/products/${U(1)}/deactivate`);

		const h = answer(null, 204);
		expect(await reactivateProduct(U(1))).toBeNull();
		expect(urlOf(h)).toBe(`/api/v1/inventory/products/${U(1)}/reactivate`);
	});
});

describe('batches and stock movements', () => {
	it('reads every page of a product’s batches, so a picker loses none', async () => {
		const pages = [
			{ items: [batch()], has_more: true, next_cursor: 'c1' },
			{ items: [batch({ id: U(9) })], has_more: false }
		];
		const f = vi.fn().mockImplementation(() =>
			Promise.resolve(
				new Response(JSON.stringify(pages.shift()), {
					headers: { 'content-type': 'application/json' }
				})
			)
		);
		vi.stubGlobal('fetch', f);
		const all = await listAllBatches(U(1), { include_expired: true });
		expect(all.items).toHaveLength(2);
		expect(all.truncated).toBe(false);
		const second = new URL(String(f.mock.calls[1]![0]), 'http://x');
		expect(Object.fromEntries(second.searchParams)).toEqual({
			include_expired: 'true',
			cursor: 'c1',
			page_size: '200'
		});
	});

	it('lists the batches of a product; expired ones only when asked for', async () => {
		const f = answer({ items: [batch()], has_more: false });
		await listBatches(U(1), { include_expired: true });
		const url = new URL(urlOf(f), 'http://x');
		expect(url.pathname).toBe(`/api/v1/inventory/products/${U(1)}/batches`);
		expect(url.searchParams.get('include_expired')).toBe('true');

		const g = answer({ items: [], has_more: false });
		await listBatches(U(1));
		expect(urlOf(g)).toBe(`/api/v1/inventory/products/${U(1)}/batches`);
	});

	it('FEFO is its own read: the live batches with stock, soonest expiry first, unpaged', async () => {
		const f = answer({ items: [batch(), batch({ id: U(51) })] });
		const out = await listFefoBatches(U(1));
		expect(urlOf(f)).toBe(`/api/v1/inventory/products/${U(1)}/fefo-batches`);
		expect(out).toHaveLength(2);
	});

	it('a batch is made with its opening stock in one request', async () => {
		const f = answer(
			fake(AddBatchResponse, { batch_id: U(50), warnings: ['past_sellable_cutoff'] }),
			201
		);
		const out = await addBatch(
			U(1),
			{
				batch_number: 'PCM-2211',
				manufacture_date: '2026-03-01T00:00:00+05:30',
				expiry_month: '2027-09',
				manufacturer_name: 'Zenith Remedies',
				manufacturing_licence_number: 'HP/MNB/2019/0457',
				mrp_paise: 5200,
				purchase_price_paise: 3100,
				initial_quantity: 1240
			},
			'c1'
		);
		expect(urlOf(f)).toBe(`/api/v1/inventory/products/${U(1)}/batches`);
		expect(bodyOf(f)).toMatchObject({ expiry_month: '2027-09', initial_quantity: 1240 });
		expect(out.warnings).toEqual(['past_sellable_cutoff']);
	});

	it('a batch an import left incomplete is filled with a PATCH: Go answers the batch, or 204 as null', async () => {
		const f = answer(batch({ expiry_month: '2027-09' }));
		const out = await fillBatch(U(50), { expiry: '2027-09' });
		expect(urlOf(f)).toBe(`/api/v1/inventory/batches/${U(50)}`);
		expect(initOf(f).method).toBe('PATCH');
		expect(bodyOf(f)).toEqual({ expiry: '2027-09' });
		expect(out?.expiry_month).toBe('2027-09');
		answer(null, 204);
		expect(await fillBatch(U(50), { mrp_paise: 5200 })).toBeNull();
	});

	// review M-1: Go's neutral `already_exists` on the batch number becomes the batch's own code, so the fill sheet's
	// field says it in batch words and every other `already_exists` reads the neutral line
	it('a number another batch of the medicine has is refused on batch_number as batch_number_taken', async () => {
		answer(
			{ error: 'already_exists', message: 'GO TEXT', errors: { batch_number: ['already_exists'] } },
			409
		);
		const err = await fillBatch(U(50), { batch_number: 'PCM2299' }).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ConflictError);
		expect((err as ConflictError).fields).toEqual({ batch_number: 'batch_number_taken' });
		expect((err as ConflictError).code).toBe('already_exists');
	});

	it('holding back and releasing are movement types on the batch, not routes of their own', async () => {
		const f = answer(
			fake(LogMovementResponse, {
				movement_id: U(70),
				quantity_on_hand_after: 1220
			}),
			201
		);
		const out = await logMovement(
			U(50),
			{
				type: 'quarantine',
				quantity: 20,
				reason: 'Water damage'
			},
			'c1'
		);
		expect(initOf(f).method).toBe('POST');
		expect(urlOf(f)).toBe(`/api/v1/inventory/batches/${U(50)}/movements`);
		expect(bodyOf(f)).toEqual({ type: 'quarantine', quantity: 20, reason: 'Water damage' });
		expect(out.quantity_on_hand_after).toBe(1220);
	});

	it('the ledger of a batch is paged', async () => {
		const f = answer({ items: [movement()], has_more: true, next_cursor: 'nx_1' });
		const page = await listBatchMovements(U(50), { cursor: 'cur_9' });
		expect(urlOf(f)).toBe(`/api/v1/inventory/batches/${U(50)}/movements?cursor=cur_9`);
		expect(page.next_cursor).toBe('nx_1');
	});

	it('the ledger of a product is the drafted C-5 path, each line naming its batch', async () => {
		const f = answer({
			items: [{ ...movement(), batch_number: 'PCM-2211' }],
			has_more: false
		});
		const page = await listProductMovements(U(1));
		expect(urlOf(f)).toBe(`/api/v1/inventory/products/${U(1)}/movements`);
		expect(page.items[0]?.batch_number).toBe('PCM-2211');
	});

	it('a product ledger line without its batch number is not what C-5 drafts: a SchemaError', async () => {
		answer({ items: [movement()], has_more: false });
		await expect(listProductMovements(U(1))).rejects.toMatchObject({ name: 'SchemaError' });
	});
});

describe('reference data', () => {
	it('categories: the names from { items: [{ category }] }', async () => {
		const f = answer({
			items: [{ category: 'Analgesic' }, { category: 'Antibiotic' }],
			has_more: false
		});
		expect(await listCategories()).toEqual(['Analgesic', 'Antibiotic']);
		expect(urlOf(f)).toBe('/api/v1/inventory/product-categories');
	});

	it('drug schedule classes and the mode of the field', async () => {
		const f = answer(
			fake(CompanyScheduleClassesDto, {
				policy_version: 4,
				mode: 'optional',
				items: [fake(CompanyScheduleClassDto, { id: U(8), label: 'Schedule H', active: true })]
			})
		);
		const out = await listScheduleClasses();
		expect(urlOf(f)).toBe('/api/v1/company/drug-schedule-classes');
		expect(out.mode).toBe('optional');
		expect(out.items[0]?.label).toBe('Schedule H');
	});

	it('Go has no product types, category rates or computed prices: those calls are gone', async () => {
		const gateway = await import('#lib/features/inventory/api.ts');
		for (const gone of [
			'listTypes',
			'getGstDefaults',
			'getComputedPrices',
			'writeOffBatch',
			'quarantineBatch'
		])
			expect(gone in gateway).toBe(false);
	});
});
