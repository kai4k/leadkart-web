import { describe, expect, it } from 'vitest';
import { validateFixture } from '../../e2e/helpers/contract';
import { createBuiltIns } from '../../e2e/mock-server/built-ins.mjs';

/** The mock answers these with no fixture, so the registration guard never sees them: they are held to Go here. */
describe('the mock built-in answers are answers Go could send', () => {
	const builtIns = createBuiltIns();

	const check = (method: string, path: string, body?: unknown) => {
		const url = new URL(path, 'http://mock');
		const answer = builtIns.handle(method, url.pathname, url.searchParams, JSON.stringify(body));
		expect(answer, `${method} ${path} is not answered`).not.toBeNull();
		expect(
			validateFixture({ method, path: url.pathname, ...answer! } as Parameters<
				typeof validateFixture
			>[0])
		).toBeNull();
		return answer!.status;
	};

	for (const { method, example } of builtIns.routes)
		it(`${method} ${example.path}`, () => {
			check(method, example.path, example.body);
		});

	it('the saved-view refusals', () => {
		builtIns.reset();
		const view = { list_key: 'leads', name: 'Mine', visibility: 'private', payload: {} };
		expect(check('POST', '/api/v1/saved-views', view)).toBe(201);
		expect(check('POST', '/api/v1/saved-views', view)).toBe(409);
		const none = '00000000-0000-4000-8000-000000000099';
		expect(check('PATCH', `/api/v1/saved-views/${none}`, { name: 'x' })).toBe(404);
		expect(check('POST', `/api/v1/saved-views/${none}/archivals`)).toBe(404);
		expect(check('PUT', '/api/v1/saved-view-defaults', { list_key: 'leads', view_id: none })).toBe(
			404
		);
	});
});
