import { beforeEach, describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({ goFetch: vi.fn(), shows: vi.fn(), forced: vi.fn() }));
vi.mock('#lib/server/go-fetch.ts', () => ({ goFetch: server.goFetch }));
vi.mock('#lib/server/scope-context.ts', () => ({ pageShowsContext: server.shows }));
vi.mock('#lib/server/scope.ts', () => ({ readOperatorScope: () => null }));
vi.mock('#lib/server/auth-refresh.ts', () => ({ assertRefreshReachable: () => {} }));
vi.mock('#lib/server/cookies.ts', () => ({
	ACCESS_COOKIE: () => 'lk_at',
	mustChangePassword: server.forced
}));

import { load } from '../../../src/routes/print/[kind]/[id]/+page.server.ts';
import { printOrder } from '../../support/print-order.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const id = '11111111-2222-4333-8444-555555555555';

function call(opts: { kind?: string; query?: string; session?: boolean } = {}) {
	const { kind = 'purchase-order', query = 'ctx=c1', session = true } = opts;
	return load(
		eventFrom<Parameters<typeof load>[0]>({
			params: { kind, id },
			url: new URL(`https://app.test/print/${kind}/${id}?${query}`),
			cookies: cookiesFrom({ get: () => (session ? 'token' : undefined) }),
			locals: {},
			setHeaders: () => {}
		})
	) as Promise<unknown>;
}

describe('load /print/[kind]/[id]', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		server.shows.mockReturnValue(true);
		server.forced.mockReturnValue(false);
		server.goFetch.mockImplementation(() => Promise.resolve(Response.json(printOrder)));
	});

	it('gives Go’s print data for the document', async () => {
		await expect(call()).resolves.toMatchObject({ document: { meta: { number: 'PO-0001' } } });
		expect(server.goFetch.mock.calls[0]?.[1]).toBe(`/v1/documents/purchase-order/${id}?`);
	});

	it('sends a visitor with no session to sign-in, and back here afterwards', async () => {
		await expect(call({ session: false })).rejects.toMatchObject({
			status: 303,
			location: `/signin?next=${encodeURIComponent(`/print/purchase-order/${id}?ctx=c1`)}`
		});
		expect(server.goFetch).not.toHaveBeenCalled();
	});

	it('sends a forced password change first', async () => {
		server.forced.mockReturnValue(true);
		await expect(call()).rejects.toMatchObject({
			status: 303,
			location: '/must-change-password'
		});
		expect(server.goFetch).not.toHaveBeenCalled();
	});

	it.each([
		['an unknown kind', { kind: 'users' }, 404],
		['a left-behind context', { query: '' }, 409],
		['a bad date', { query: 'ctx=c1&from=yesterday' }, 404]
	])('refuses %s without calling Go', async (_name, opts, status) => {
		await expect(call(opts)).rejects.toMatchObject({ status });
		expect(server.goFetch).not.toHaveBeenCalled();
	});
});
