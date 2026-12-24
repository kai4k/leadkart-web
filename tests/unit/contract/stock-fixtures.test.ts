/**
 * The Stock specs run against a mock server, which proves nothing about Go. These are the answers those specs register,
 * checked here against the contract (strict: no path is exempt except the drafted product ledger, which is checked for
 * its own shape in the gateway test). A fixture Go could not send fails this test, not the heavy pass.
 */
import { describe, expect, it } from 'vitest';
import { validateFixture } from '../../e2e/helpers/contract.ts';
import {
	ACTOR_ID,
	EMPTY_STOCK_PAGE,
	GST_12_ID,
	SCHEDULE_H_ID,
	stockBatch,
	stockId,
	stockMovement,
	stockProduct
} from '../../e2e/helpers/stock-fixtures.ts';

const P = stockId(1);
const B = stockId(11);
const page = (...items: unknown[]) => ({ items, has_more: false });

const fixtures = [
	[
		'GET',
		'/api/v1/inventory/products',
		200,
		{ ...page(stockProduct(1), stockProduct(2)), sort: 'created:desc' }
	],
	['GET', '/api/v1/inventory/products', 200, EMPTY_STOCK_PAGE],
	['GET', `/api/v1/inventory/products/${P}`, 200, stockProduct(1)],
	['GET', `/api/v1/inventory/products/${P}`, 404, { error: 'not_found' }],
	['POST', '/api/v1/inventory/products', 201, { product_id: stockId(2) }],
	['POST', '/api/v1/inventory/products', 409, { error: 'product_sku_taken_by_inactive' }],
	['PATCH', `/api/v1/inventory/products/${P}`, 200, stockProduct(1, { name: 'Paracip 650' })],
	[
		'POST',
		`/api/v1/inventory/products/${P}/deactivate`,
		200,
		stockProduct(1, { is_active: false })
	],
	['GET', `/api/v1/inventory/products/${P}/fefo-batches`, 200, { items: [stockBatch(11, 1)] }],
	['GET', `/api/v1/inventory/products/${P}/batches`, 200, page(stockBatch(11, 1))],
	['POST', `/api/v1/inventory/products/${P}/batches`, 201, { batch_id: B, warnings: [] }],
	['GET', `/api/v1/inventory/batches/${B}/movements`, 200, page(stockMovement(21, 11, 1))],
	[
		'POST',
		`/api/v1/inventory/batches/${B}/movements`,
		201,
		{
			movement_id: stockId(30),
			quantity_on_hand_after: 1220,
			quantity_quarantined_after: 130,
			warnings: []
		}
	],
	['POST', `/api/v1/inventory/batches/${B}/movements`, 409, { error: 'insufficient_stock' }],
	[
		'GET',
		'/api/v1/inventory/product-categories',
		200,
		{ items: [{ category: 'Analgesic' }], has_more: false }
	],
	[
		'GET',
		'/api/v1/company/gst-rates',
		200,
		{
			policy_version: 3,
			has_more: false,
			items: [
				{
					id: GST_12_ID,
					rate_bps: 1800,
					label: '18%',
					confirmed_by: 'Asha Rao',
					confirmed_on: '2026-04-01',
					active: true
				}
			]
		}
	],
	[
		'GET',
		'/api/v1/company/drug-schedule-classes',
		200,
		{
			policy_version: 3,
			mode: 'optional',
			items: [{ id: SCHEDULE_H_ID, label: 'Schedule H', active: true }]
		}
	],
	[
		'GET',
		'/api/v1/users/names',
		200,
		{ names: [{ id: ACTOR_ID, display_name: 'Suresh Yadav', status: 'active' }] }
	]
] as const;

describe('the Stock fixtures are answers Go could send', () => {
	it.each(fixtures.map((f) => [`${f[0]} ${f[1]} ${f[2]}`, f] as const))('%s', (_name, f) => {
		expect(
			validateFixture({ method: f[0], path: f[1], status: f[2], body: f[3] }, { strict: true })
		).toBeNull();
	});

	it('the product-wide ledger is a Go route (C-5): its answer validates strictly, a made-up path does not', () => {
		const ledger = {
			method: 'GET',
			path: `/api/v1/inventory/products/${P}/movements`,
			status: 200,
			body: page({ ...stockMovement(20, 11, 1), batch_number: 'PCM-2211' })
		} as const;
		expect(validateFixture(ledger, { strict: true })).toBeNull();
		expect(
			validateFixture({ ...ledger, path: `/api/v1/inventory/products/${P}/computed-prices` })
		).toContain('not a route');
	});
});
