import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '#lib/api/bff-client.ts';
import { filterAccept } from '#lib/components/data/index.ts';
import { listEntitlements } from '#lib/features/operator/supply/api.ts';
import {
	CONTACT_FILTER_FIELDS,
	CONTACT_URL_FILTERS,
	PILOT_FILTER_FIELDS,
	PILOT_URL_FILTERS
} from '#lib/features/operator/supply/filter-fields.ts';
import { supplyKeys } from '#lib/features/operator/supply/queries.ts';
import { pilotListParams } from '#lib/features/operator/supply/view-models.ts';

afterEach(() => vi.restoreAllMocks());

describe('the Contacts city filter', () => {
	it('is offered and held in the URL', () => {
		expect(CONTACT_FILTER_FIELDS.map((f) => f.key)).toContain('city');
		expect(Object.keys(CONTACT_URL_FILTERS)).toContain('city');
	});

	it('takes no more than the 100 characters Go does (longer is a 400)', () => {
		const accept = filterAccept(CONTACT_FILTER_FIELDS);
		expect(accept.city?.('a'.repeat(100))).toBe(true);
		expect(accept.city?.('a'.repeat(101))).toBe(false);
	});
});

describe('the Pilots filters', () => {
	it('offers how a company buys and whether its end date passed', () => {
		expect(PILOT_FILTER_FIELDS.map((f) => f.key)).toEqual(['mode', 'ended']);
		expect(Object.keys(PILOT_URL_FILTERS)).toEqual(['mode', 'ended']);
		const accept = filterAccept(PILOT_FILTER_FIELDS);
		expect(accept.mode?.('paid')).toBe(true);
		expect(accept.mode?.('bogus')).toBe(false);
	});

	it('sends only what is picked', () => {
		expect(pilotListParams({}, ' a ', undefined)).toEqual({});
		expect(pilotListParams({ mode: ['paid'], ended: 'true' }, 'Acme', 'ends_on:asc')).toEqual({
			mode: ['paid'],
			ended: true,
			q: 'Acme',
			sort: 'ends_on:asc'
		});
	});

	it('reaches Go, under a key of its own', async () => {
		const get = vi.spyOn(api, 'get').mockResolvedValue({ items: [], has_more: false });
		await listEntitlements({ mode: ['complimentary'], ended: true });
		expect(get.mock.calls[0]?.[2]).toMatchObject({
			query: { mode: ['complimentary'], ended: true }
		});
		expect(supplyKeys.pilots({ ended: true })).not.toEqual(supplyKeys.pilots({}));
	});
});
