import { beforeEach, describe, expect, it } from 'vitest';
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

	const views = '/api/v1/saved-views';
	const view = (name: string) => ({ list_key: 'leads', name, visibility: 'private', payload: {} });
	/** The first view a reset mock makes: the one the examples of the routes on one view name. */
	const FIRST = `${views}/00000000-0000-4000-8000-000000000001`;

	beforeEach(() => {
		builtIns.reset();
		expect(check('POST', views, view('Held'))).toBe(201);
	});

	for (const { method, example } of builtIns.routes)
		it(`${method} ${example.path} answers it`, () => {
			const status = check(method, example.path, example.body);
			// Go without a captcha key refuses the challenge: the one built-in that is a refusal
			if (example.path.endsWith('/login/challenges')) expect(status).toBe(404);
			else expect(status).toBeLessThan(400);
		});

	it('a taken name is refused, on create and on rename', () => {
		expect(check('POST', views, view('Held'))).toBe(409);
		expect(check('POST', views, view('Other'))).toBe(201);
		expect(check('PATCH', FIRST, { name: 'other' })).toBe(409);
	});

	it('an archived view is gone', () => {
		expect(check('POST', `${FIRST}/archivals`)).toBe(204);
		expect(check('PATCH', FIRST, { name: 'x' })).toBe(404);
	});

	it('a view that does not exist is refused', () => {
		const none = '00000000-0000-4000-8000-000000000099';
		expect(check('PATCH', `${views}/${none}`, { name: 'x' })).toBe(404);
		expect(check('POST', `${views}/${none}/archivals`)).toBe(404);
		expect(check('PUT', '/api/v1/saved-view-defaults', { list_key: 'leads', view_id: none })).toBe(
			404
		);
	});
});
