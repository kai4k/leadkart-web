import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CSRF_COOKIE, REFRESH_COOKIE } from '#lib/server/cookies.ts';

const goAuthFetch = vi.hoisted(() =>
	vi.fn(() => Promise.resolve(new Response(null, { status: 204 })))
);
const order = vi.hoisted(() => [] as string[]);
const endHeldImpersonation = vi.hoisted(() =>
	vi.fn((cookies: { get(n: string): string | undefined }) => {
		// it runs while the operator's access cookie is still there (the DELETE needs the operator's token)
		order.push(`end:${cookies.get('lk_access') ?? 'none'}`);
		return Promise.resolve();
	})
);
vi.mock('#lib/server/go-fetch.ts', () => ({ goAuthFetch, endHeldImpersonation }));
const log = vi.hoisted(() => vi.fn());
vi.mock('#lib/server/log.ts', () => ({ log }));

import { POST } from '../../../src/routes/auth/logout/+server.ts';
import { eventFrom, cookiesFrom } from '../../support/server-event-fakes.ts';

function jar(initial: Record<string, string>) {
	const store = new Map(Object.entries(initial));
	return cookiesFrom({
		get: (n: string) => store.get(n),
		set: (n: string, v: string) => void store.set(n, v),
		delete: vi.fn((n: string) => void store.delete(n)),
		has: (n: string) => store.has(n)
	});
}

function call(opts: { header?: string; field?: string | null; cookie?: string; json?: boolean }) {
	const cookies = jar({
		[CSRF_COOKIE]: opts.cookie ?? 'tok',
		[REFRESH_COOKIE]: 'rt',
		lk_access: 'operator-access'
	});
	const headers: Record<string, string> = {};
	if (opts.header !== undefined) headers['x-csrf-token'] = opts.header;
	let body: BodyInit | undefined;
	if (opts.json) {
		headers['content-type'] = 'application/json';
		body = '{}';
	} else {
		headers['content-type'] = 'application/x-www-form-urlencoded';
		body = new URLSearchParams(opts.field == null ? {} : { csrf: opts.field });
	}
	const request = new Request('http://x/auth/logout', { method: 'POST', headers, body });
	return {
		cookies,
		result: POST(eventFrom({ request, cookies }))
	};
}

beforeEach(() => {
	goAuthFetch.mockClear();
	log.mockClear();
	endHeldImpersonation.mockClear();
	order.length = 0;
	goAuthFetch.mockImplementation(() => {
		order.push('logout');
		return Promise.resolve(new Response(null, { status: 204 }));
	});
});

describe('POST /auth/logout', () => {
	it('ends a held impersonation session at Go first, as the operator, then signs out', async () => {
		const { result } = call({ header: 'tok', json: true });
		expect((await result).status).toBe(200);
		expect(endHeldImpersonation).toHaveBeenCalledTimes(1);
		expect(order).toEqual(['end:operator-access', 'logout']);
	});

	it('signs out with the header and answers JSON (the existing JS path)', async () => {
		const { result, cookies } = call({ header: 'tok', json: true });
		const resp = await result;
		expect(resp.status).toBe(200);
		expect(await resp.json()).toEqual({ ok: true });
		expect(cookies.has(CSRF_COOKIE)).toBe(false);
	});

	it('logs a revoke Go refused, and still signs out locally', async () => {
		goAuthFetch.mockResolvedValueOnce(new Response(null, { status: 429 }));
		const { result, cookies } = call({ header: 'tok', json: true });
		expect((await result).status).toBe(200);
		expect(cookies.has(REFRESH_COOKIE)).toBe(false);
		expect(log).toHaveBeenCalledWith('warn', 'sign-out revoke refused', { status: 429 });
	});

	it('no JavaScript: a form field equal to the cookie, with no header, signs out and sends the browser to /signin', async () => {
		const { result, cookies } = call({ field: 'tok' });
		await expect(result).rejects.toMatchObject({ status: 303, location: '/signin' });
		expect(goAuthFetch).toHaveBeenCalledTimes(1);
		expect(cookies.has(CSRF_COOKIE)).toBe(false);
		expect(cookies.has(REFRESH_COOKIE)).toBe(false);
	});

	it.each([
		['a field that differs from the cookie', { field: 'other' }],
		['no field and no header', { field: null }],
		['an empty field', { field: '' }]
	])('403 and nothing cleared for %s', async (_n, opts) => {
		const { result, cookies } = call(opts);
		const resp = await result;
		expect(resp.status).toBe(403);
		expect(goAuthFetch).not.toHaveBeenCalled();
		expect(endHeldImpersonation).not.toHaveBeenCalled();
		expect(cookies.has(CSRF_COOKIE)).toBe(true);
	});

	it('a wrong header never falls back to a correct field', async () => {
		const cookies = jar({ [CSRF_COOKIE]: 'tok' });
		const request = new Request('http://x/auth/logout', {
			method: 'POST',
			headers: { 'x-csrf-token': 'wrong', 'content-type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({ csrf: 'tok' })
		});
		const resp = await POST(eventFrom({ request, cookies }));
		expect(resp.status).toBe(403);
	});

	it('a JSON body without the header is refused (the field is read for form posts only)', async () => {
		const { result } = call({ json: true });
		expect((await result).status).toBe(403);
	});
});
