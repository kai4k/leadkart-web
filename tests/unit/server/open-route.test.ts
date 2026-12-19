import { beforeEach, describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({ goFetch: vi.fn(), shows: vi.fn(), renewing: vi.fn() }));
vi.mock('#lib/server/go.ts', () => ({ goFetch: server.goFetch }));
vi.mock('#lib/server/scope-context.ts', () => ({ pageShowsContext: server.shows }));
vi.mock('#lib/server/scope.ts', () => ({ readOperatorScope: () => null }));
vi.mock('#lib/server/cookies.ts', () => ({
	ACCESS_COOKIE: () => 'lk_at',
	sessionRenewalPending: server.renewing
}));

import { GET } from '../../../src/routes/open/[...path]/+server.ts';

const id = '11111111-2222-4333-8444-555555555555';

function call(
	path: string,
	opts: { query?: string; session?: boolean; site?: string | null } = {}
) {
	const { query = 'ctx=c1', session = true, site = 'same-origin' } = opts;
	const url = new URL(`https://app.test/open/${path}?${query}`);
	const headers = new Headers();
	if (site !== null) headers.set('sec-fetch-site', site);
	return GET({
		params: { path },
		url,
		request: new Request(url, { headers }),
		cookies: { get: () => (session ? 'token' : undefined) }
	} as unknown as Parameters<typeof GET>[0]) as Promise<Response>;
}

const pdf = () =>
	new Response('%PDF', {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': 'inline; filename="PO-1.pdf"',
			'set-cookie': 'x=1'
		}
	});

describe('GET /open/…', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		server.shows.mockReturnValue(true);
		server.renewing.mockReturnValue(false);
		server.goFetch.mockImplementation(() => Promise.resolve(pdf()));
	});

	it('streams the PDF with Go’s type and name, never cached', async () => {
		const res = await call(`documents/purchase-order/${id}`, {
			query: 'variant=share&disposition=attachment&ctx=c1&extra=1'
		});
		expect(res.status).toBe(200);
		expect(res.headers.get('content-type')).toBe('application/pdf');
		expect(res.headers.get('content-disposition')).toContain('PO-1.pdf');
		expect(res.headers.get('cache-control')).toBe('private, no-store');
		expect(res.headers.get('set-cookie')).toBeNull();
		expect(server.goFetch.mock.calls[0]?.[1]).toBe(
			`/v1/documents/purchase-order/${id}?variant=share&disposition=attachment`
		);
	});

	it('reads a stored image from Go’s contents path', async () => {
		await call(`files/${id}/content`);
		expect(server.goFetch.mock.calls[0]?.[1]).toBe(`/v1/files/${id}/contents`);
	});

	it.each([
		`documents/invoice-x/${  id}`,
		'documents/purchase-order/not-an-id',
		`documents/purchase-order/${id}/share-links`,
		`files/${id}`,
		'users'
	])('answers 404 for %s without calling Go', async (path) => {
		expect((await call(path)).status).toBe(404);
		expect(server.goFetch).not.toHaveBeenCalled();
	});

	it('refuses an unknown variant', async () => {
		const res = await call(`documents/purchase-order/${id}`, { query: 'variant=x&ctx=c1' });
		expect(res.status).toBe(404);
		expect(server.goFetch).not.toHaveBeenCalled();
	});

	it('sends a visitor without a session to sign in', async () => {
		await expect(call(`files/${id}/content`, { session: false })).rejects.toMatchObject({
			status: 303,
			location: '/signin'
		});
	});

	it('refuses a request another site started', async () => {
		expect((await call(`files/${id}/content`, { site: 'cross-site' })).status).toBe(403);
		expect(server.goFetch).not.toHaveBeenCalled();
	});

	it.each([
		['no fingerprint', 'variant=print', true],
		['a stale fingerprint', 'ctx=old', false]
	])('refuses %s', async (_name, query, shows) => {
		server.shows.mockReturnValue(shows);
		const res = await call(`documents/purchase-order/${id}`, { query });
		expect(res.status).toBe(409);
		expect(await res.text()).toContain('out of date');
		expect(server.goFetch).not.toHaveBeenCalled();
	});

	it.each([
		[404, 'document_not_found', 404, 'not available'],
		[409, 'document_not_ready', 409, 'not ready'],
		[503, 'renderer_unavailable', 503, 'busy'],
		[500, 'internal', 502, 'could not be fetched']
	])('words Go’s %i %s', async (status, code, answered, line) => {
		server.goFetch.mockResolvedValue(
			new Response(JSON.stringify({ code, detail: 'secret detail' }), {
				status,
				headers: { 'retry-after': '5' }
			})
		);
		const res = await call(`documents/purchase-order/${id}`);
		const body = await res.text();
		expect(res.status).toBe(answered);
		expect(body).toContain(line);
		expect(body).not.toContain('secret detail');
		expect(res.headers.get('retry-after')).toBe(answered === 503 ? '5' : null);
	});
});
