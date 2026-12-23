import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	archiveSavedView,
	chooseDefaultSavedView,
	createSavedView,
	listSavedViews,
	updateSavedView
} from '../../../../src/lib/features/saved-views/api.ts';
import { SavedViewDto } from '#lib/api/generated/contract/saved-views.ts';
import { fake } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const ID = '0190b3f4-1111-7222-8333-944455556666';
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const item = fake(SavedViewDto, {
	id: ID,
	name: 'Short stock',
	visibility: 'team',
	mine: true,
	is_default: false,
	payload: { v: 1, layout: 'list', url: { stock: ['short'] } },
	created_by_membership_id: ID,
	updated_at: '2026-12-20T10:00:00Z'
});

describe('saved views gateway', () => {
	it('reads one list, creates, changes, archives and chooses a default', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(json({ items: [item], has_more: false }))
			.mockResolvedValueOnce(json({ id: ID }, 201))
			.mockResolvedValueOnce(new Response(null, { status: 204 }))
			.mockResolvedValueOnce(new Response(null, { status: 204 }))
			.mockResolvedValueOnce(json({ items: [], has_more: false }));
		vi.stubGlobal('fetch', fetchMock);

		const views = await listSavedViews('orders.orders');
		expect(views[0]?.payload.url).toEqual({ stock: ['short'] });
		await createSavedView({
			list_key: 'orders.orders',
			name: 'x',
			visibility: 'private',
			payload: { v: 1, layout: 'list' }
		});
		await updateSavedView(ID, { name: 'y' });
		await archiveSavedView(ID);
		await chooseDefaultSavedView('orders.orders', null);

		expect(fetchMock.mock.calls.map((c) => `${c[1].method} ${c[0]}`)).toEqual([
			'GET /api/v1/saved-views?list_key=orders.orders',
			'POST /api/v1/saved-views',
			`PATCH /api/v1/saved-views/${ID}`,
			`POST /api/v1/saved-views/${ID}/archivals`,
			'PUT /api/v1/saved-view-defaults'
		]);
		expect(JSON.parse(fetchMock.mock.calls[4]![1].body)).toEqual({
			list_key: 'orders.orders',
			view_id: null
		});
	});

	it('reads a payload it does not understand as an empty view', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(json({ items: [{ ...item, payload: { v: 9 } }], has_more: false }))
		);
		expect((await listSavedViews('orders.orders'))[0]?.payload).toEqual({ v: 1, layout: 'list' });
	});
});
