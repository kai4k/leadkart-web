import { beforeEach, describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({ goFetch: vi.fn(), shows: vi.fn(), renewing: vi.fn() }));
vi.mock('#lib/server/go-fetch.ts', () => ({ goFetch: server.goFetch }));
vi.mock('#lib/server/scope-context.ts', () => ({ pageShowsContext: server.shows }));
vi.mock('#lib/server/scope.ts', () => ({ readOperatorScope: () => null }));
vi.mock('#lib/server/cookies.ts', () => ({
	ACCESS_COOKIE: () => 'lk_at',
	sessionRenewalPending: server.renewing
}));

import { GET } from '../../../src/routes/open/[...path]/+server.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const id = '11111111-2222-4333-8444-555555555555';

function call(
	path: string,
	opts: { query?: string; session?: boolean; site?: string | null } = {}
) {
	const { query = 'ctx=c1', session = true, site = 'same-origin' } = opts;
	const url = new URL(`https://app.test/open/${path}?${query}`);
	const headers = new Headers();
	if (site !== null) headers.set('sec-fetch-site', site);
	return GET(
		eventFrom<Parameters<typeof GET>[0]>({
			params: { path },
			url,
			request: new Request(url, { headers }),
			cookies: cookiesFrom({ get: () => (session ? 'token' : undefined) })
		})
	) as Promise<Response>;
}

const image = (type = 'image/png') =>
	new Response('x', { headers: { 'content-type': type, 'set-cookie': 'x=1' } });

describe('GET /open/…', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		server.shows.mockReturnValue(true);
		server.renewing.mockReturnValue(false);
		server.goFetch.mockImplementation(() => Promise.resolve(image()));
	});

	it.each(['image/png', 'image/jpeg'])(
		'streams a stored %s from Go, sandboxed and never cached',
		async (type) => {
			server.goFetch.mockResolvedValue(image(type));
			const res = await call(`files/${id}/content`);
			expect(res.status).toBe(200);
			expect(server.goFetch.mock.calls[0]?.[1]).toBe(`/v1/files/${id}/contents`);
			expect(res.headers.get('content-type')).toBe(type);
			expect(res.headers.get('cache-control')).toBe('private, no-store');
			expect(res.headers.get('x-content-type-options')).toBe('nosniff');
			expect(res.headers.get('content-security-policy')).toBe("default-src 'none'; sandbox");
			expect(res.headers.get('set-cookie')).toBeNull();
		}
	);

	it.each([`documents/purchase-order/${id}`, 'files/not-an-id/content', `files/${id}`, 'users'])(
		'answers 404 for %s without calling Go',
		async (path) => {
			expect((await call(path)).status).toBe(404);
			expect(server.goFetch).not.toHaveBeenCalled();
		}
	);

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
		['no fingerprint', '', true],
		['a stale fingerprint', 'ctx=old', false]
	])('refuses %s', async (_name, query, shows) => {
		server.shows.mockReturnValue(shows);
		const res = await call(`files/${id}/content`, { query });
		expect(res.status).toBe(409);
		expect(await res.text()).toContain('out of date');
		expect(server.goFetch).not.toHaveBeenCalled();
	});

	it.each([
		[404, 404, 'not available'],
		[403, 403, 'don’t have access'],
		[500, 502, 'could not be fetched']
	])('words Go’s %i', async (status, answered, line) => {
		server.goFetch.mockResolvedValue(
			Response.json({ code: 'x', detail: 'secret detail' }, { status })
		);
		const res = await call(`files/${id}/content`);
		const body = await res.text();
		expect(res.status).toBe(answered);
		expect(body).toContain(line);
		expect(body).not.toContain('secret detail');
	});

	it.each(['text/html', 'image/svg+xml', 'application/pdf'])(
		'answers 502 when a file comes back as %s',
		async (type) => {
			server.goFetch.mockResolvedValue(
				new Response('<script>x</script>', { headers: { 'content-type': type } })
			);
			const res = await call(`files/${id}/content`);
			expect(res.status).toBe(502);
			expect(await res.text()).not.toContain('<script>');
		}
	);

	it('sends only the checked type, never what trails it', async () => {
		server.goFetch.mockResolvedValue(image('image/png; x=1, text/html'));
		const res = await call(`files/${id}/content`);
		expect(res.headers.get('content-type')).toBe('image/png');
	});

	it('answers a closed tab quietly, not as a failure', async () => {
		const closed = new AbortController();
		closed.abort();
		server.goFetch.mockRejectedValue(new DOMException('aborted', 'AbortError'));
		const url = new URL(`https://app.test/open/files/${id}/content?ctx=c1`);
		const res = (await GET(
			eventFrom<Parameters<typeof GET>[0]>({
				params: { path: `files/${id}/content` },
				url,
				request: new Request(url, { signal: closed.signal }),
				cookies: cookiesFrom({ get: () => 'token' })
			})
		)) as Response;
		expect(res.status).toBe(499);
	});
});
