/**
 * POST /api/auth/step-up { code }: the second factor of a session already signed in. It sends Go the operator's own
 * token and the known-browser token, sets the new access cookie on 200 and answers Go's refusal as it is.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StepUpResponse } from '#lib/api/generated/contract/auth.ts';
import { fake } from '../../support/fake/vitest.ts';

const assertCsrf = vi.hoisted(() => vi.fn((): Response | null => null));
vi.mock('#lib/server/csrf.ts', () => ({ assertCsrf }));

import { POST } from '../../../src/routes/api/auth/step-up/+server.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const go = vi.fn<typeof fetch>();

beforeEach(() => {
	vi.clearAllMocks();
	vi.stubGlobal('fetch', go);
});
afterEach(() => vi.unstubAllGlobals());

function post(body: unknown = { code: '123456' }, access: string | null = 'token') {
	const jar = new Map<string, string>(access === null ? [] : [['lk_access', access]]);
	const cookies = cookiesFrom({
		get: (n: string) => jar.get(n),
		set: vi.fn((n: string, v: string) => void jar.set(n, v)),
		delete: vi.fn()
	});
	const response = POST(
		eventFrom({
			request: new Request('http://x/api/auth/step-up', {
				method: 'POST',
				body: JSON.stringify(body)
			}),
			cookies,
			locals: {}
		})
	);
	return { response, cookies };
}

describe('POST /api/auth/step-up', () => {
	it('step-up endpoint: refuses without CSRF', async () => {
		assertCsrf.mockReturnValueOnce(new Response(null, { status: 403 }));
		expect((await post().response).status).toBe(403);
		expect(go).not.toHaveBeenCalled();
	});

	it('answers 401 session_expired without a session', async () => {
		const res = await post({ code: '123456' }, null).response;
		expect(res.status).toBe(401);
		expect(await res.json()).toMatchObject({ error: 'session_expired' });
		expect(go).not.toHaveBeenCalled();
	});

	it('refuses a body without a code, without calling Go', async () => {
		expect((await post({}).response).status).toBe(400);
		expect(go).not.toHaveBeenCalled();
	});

	it('200 from Go sets the new access cookie and answers 204', async () => {
		go.mockResolvedValue(Response.json(fake(StepUpResponse, { access_token: 'fresh' })));
		const { response, cookies } = post();
		expect((await response).status).toBe(204);
		expect(cookies.set).toHaveBeenCalledWith('lk_access', 'fresh', expect.anything());
		const [url, init] = go.mock.calls[0]!;
		expect(String(url)).toContain('/api/v1/auth/step-up');
		expect(init).toMatchObject({ body: JSON.stringify({ code: '123456' }) });
		expect((init!.headers as Record<string, string>)['authorization']).toBe('Bearer token');
	});

	it('step-up endpoint: a wrong code (403) reaches Go once and is answered as is', async () => {
		const refusal = { error: 'mfa_code_invalid', message: 'no', attempts_left: 3 };
		go.mockResolvedValue(Response.json(refusal, { status: 403 }));
		const { response, cookies } = post();
		const res = await response;
		expect(res.status).toBe(403);
		expect(await res.json()).toEqual(refusal);
		expect(go).toHaveBeenCalledTimes(1);
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it('passes Go problem+json content type through', async () => {
		go.mockResolvedValue(
			new Response(JSON.stringify({ error: 'mfa_code_invalid' }), {
				status: 403,
				headers: { 'content-type': 'application/problem+json' }
			})
		);
		const res = await post().response;
		expect(res.headers.get('content-type')).toBe('application/problem+json');
	});

	it('keeps Go wait of a 429', async () => {
		go.mockResolvedValue(
			Response.json({ error: 'rate_limited' }, { status: 429, headers: { 'retry-after': '30' } })
		);
		const res = await post().response;
		expect(res.status).toBe(429);
		expect(res.headers.get('retry-after')).toBe('30');
	});

	it('answers JSON when Go is unreachable', async () => {
		go.mockRejectedValue(new TypeError('fetch failed'));
		const res = await post().response;
		expect(res.status).toBe(502);
		expect(await res.json()).toMatchObject({ error: 'upstream_unavailable' });
	});
});
