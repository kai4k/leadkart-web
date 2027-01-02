import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecordSearchResponse } from '#lib/api/generated/openapi-zod.ts';
import { omniSearch, searchRecords } from '#lib/features/search/api.ts';
import { fake } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

describe('search gateway', () => {
	it('sends q, limit and a single comma-joined include (search_http.go splitCSV)', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(
				JSON.stringify({
					persons: [],
					tenants: [],
					has_partial: false,
					persons_has_more: false,
					tenants_has_more: false
				}),
				{
					status: 200,
					headers: { 'content-type': 'application/json' }
				}
			)
		);
		vi.stubGlobal('fetch', fetchMock);
		const kinds = ['persons', 'tenants'];
		await omniSearch({ q: 'acme', limit: 5, include: kinds.join(',') });
		expect(fetchMock.mock.calls[0]![0]).toBe(
			'/api/v1/search?q=acme&limit=5&include=persons%2Ctenants'
		);
	});
});

describe('record search gateway', () => {
	it('asks /search/records for q, five to a kind', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(JSON.stringify(fake(RecordSearchResponse, { groups: [], has_partial: false })), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', fetchMock);
		await searchRecords('INV/1');
		expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/search/records?q=INV%2F1&limit=5');
	});
});
