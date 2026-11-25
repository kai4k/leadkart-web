import { afterEach, describe, expect, it, vi } from 'vitest';
import * as gateway from '#lib/features/inventory/api.ts';
import * as queries from '#lib/features/inventory/queries.ts';
import { listCategories, listGstRates } from '#lib/features/inventory/api.ts';

afterEach(() => vi.unstubAllGlobals());

function answer(body: unknown) {
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(JSON.stringify(body), {
			status: 200,
			headers: { 'content-type': 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

describe('inventory gateway: reference data', () => {
	it("categories: asks Go's /inventory/product-categories and maps items[].category to names", async () => {
		const fetchMock = answer({ items: [{ category: 'Antibiotics' }, { category: 'General' }] });
		const out = await listCategories();
		expect(String(fetchMock.mock.calls[0]![0])).toBe('/api/v1/inventory/product-categories');
		expect(out).toEqual({ items: ['Antibiotics', 'General'] });
	});

	it("GST: the company's own list from /company/gst-rates, each rate with its id", async () => {
		const fetchMock = answer({
			policy_version: 4,
			items: [
				{
					id: '11111111-1111-4111-8111-111111111111',
					rate_bps: 1200,
					label: '12%',
					confirmed_by: 'Asha Rao',
					confirmed_on: '2026-04-01',
					active: true
				}
			]
		});
		const out = await listGstRates();
		expect(String(fetchMock.mock.calls[0]![0])).toBe('/api/v1/company/gst-rates?active=true');
		expect(out.items[0]).toMatchObject({
			id: '11111111-1111-4111-8111-111111111111',
			rate_bps: 1200
		});
	});

	it('Go has no product types or category rates: those calls are gone', () => {
		expect('listTypes' in gateway).toBe(false);
		expect('getGstDefaults' in gateway).toBe(false);
		expect('typesQuery' in queries).toBe(false);
		expect('gstDefaultsQuery' in queries).toBe(false);
	});
});
