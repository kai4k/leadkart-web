import { describe, expect, it } from 'vitest';
import { createBuiltIns } from '../../e2e/mock-server/built-ins.mjs';

const LIST = 'orders.quotations';
const q = (s = '') => new URLSearchParams(s);
const make = (
	mock: ReturnType<typeof createBuiltIns>,
	name: string,
	payload: object = { v: 1, layout: 'table' }
) =>
	mock.handle(
		'POST',
		'/api/v1/saved-views',
		q(),
		JSON.stringify({ list_key: LIST, name, visibility: 'private', payload })
	);
const list = (mock: ReturnType<typeof createBuiltIns>, key = LIST) =>
	mock.handle('GET', '/api/v1/saved-views', q(`list_key=${key}`), '')?.body as {
		items: Array<{ id: string; name: string; mine: boolean; is_default: boolean }>;
	};

const idOf = (response: { body?: unknown } | null | undefined) =>
	(response?.body as { id?: string } | undefined)?.id ?? '';

describe('e2e mock: saved views', () => {
	it('creates a view and lists it under its list only', () => {
		const mock = createBuiltIns();
		const made = make(mock, 'Mine');
		expect(made?.status).toBe(201);
		const id = idOf(made);
		expect(list(mock).items).toEqual([
			expect.objectContaining({
				id,
				name: 'Mine',
				visibility: 'private',
				mine: true,
				is_default: false,
				payload: { v: 1, layout: 'table' }
			})
		]);
		expect(list(mock, 'orders.orders').items).toEqual([]);
	});

	it('refuses a live name twice, whatever the case', () => {
		const mock = createBuiltIns();
		make(mock, 'Mine');
		expect(make(mock, 'MINE')).toMatchObject({ status: 409, body: { error: 'view_name_taken' } });
	});

	it('renames, sets the default and archives', () => {
		const mock = createBuiltIns();
		const id = idOf(make(mock, 'Mine'));
		make(mock, 'Other');
		const patch = (name: string) =>
			mock.handle('PATCH', `/api/v1/saved-views/${id}`, q(), JSON.stringify({ name }));
		expect(patch('other')).toMatchObject({ status: 409, body: { error: 'view_name_taken' } });
		expect(patch('Renamed')?.status).toBe(204);
		const set = mock.handle(
			'PUT',
			'/api/v1/saved-view-defaults',
			q(),
			JSON.stringify({ list_key: LIST, view_id: id })
		);
		expect(set?.status).toBe(200);
		expect(list(mock).items[0]).toMatchObject({ name: 'Renamed', is_default: true });
		const archive = () => mock.handle('POST', `/api/v1/saved-views/${id}/archivals`, q(), '');
		expect(archive()?.status).toBe(204);
		expect(archive()?.status).toBe(204);
		expect(list(mock).items.map((v) => v.name)).toEqual(['Other']);
	});

	it('answers 404 for a view it does not have', () => {
		const mock = createBuiltIns();
		expect(mock.handle('PATCH', '/api/v1/saved-views/nope', q(), '{"name":"x"}')).toMatchObject({
			status: 404,
			body: { error: 'view_not_found' }
		});
	});

	it('approves every request a bulk approve names', () => {
		const mock = createBuiltIns();
		expect(
			mock.handle(
				'POST',
				'/api/v1/orders/approvals/bulk-approve',
				q(),
				JSON.stringify({ approval_ids: ['a', 'b'] })
			)
		).toEqual({ status: 200, body: { approved: 2, skipped: [] } });
	});

	it('forgets everything on reset and leaves other routes alone', () => {
		const mock = createBuiltIns();
		make(mock, 'Mine');
		mock.reset();
		expect(list(mock).items).toEqual([]);
		expect(mock.handle('GET', '/api/v1/users', q(), '')).toBeNull();
	});
});
