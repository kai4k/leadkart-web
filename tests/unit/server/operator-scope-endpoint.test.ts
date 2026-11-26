import { error } from '@sveltejs/kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loadCapabilities = vi.hoisted(() => vi.fn());
const goFetch = vi.hoisted(() => vi.fn());
const setOperatorScope = vi.hoisted(() => vi.fn());
const assertCsrf = vi.hoisted(() => vi.fn((): Response | null => null));

vi.mock('#lib/server/capabilities.ts', () => ({ loadCapabilities }));
vi.mock('#lib/server/go.ts', () => ({ goFetch }));
vi.mock('#lib/server/csrf.ts', () => ({ assertCsrf }));
vi.mock('#lib/server/cookies.ts', () => ({
	ACCESS_COOKIE: () => 'lk_access',
	// no refresh cookie in this suite: the session is over exactly when the access cookie is gone
	sessionEnded: (c: { get(n: string): string | undefined }) => !c.get('lk_access')
}));
vi.mock('#lib/server/scope.ts', () => ({
	setOperatorScope,
	clearOperatorScope: vi.fn(),
	readOperatorScope: () => ({ state: 'valid' }),
	scopeFingerprint: () => 'fp-entered'
}));

import { POST } from '../../../src/routes/api/operator/scope/+server.ts';

const TENANT = { id: '00000000-0000-4000-8000-000000000001', slug: 'acme', display_name: 'Acme' };
const PLATFORM = {
	is_platform: true,
	is_super_user: false,
	permissions: [],
	effective_permissions: ['platform.tenants.view']
};
const TENANT_ADMIN = {
	is_platform: false,
	is_super_user: false,
	permissions: ['tenant.admin'],
	effective_permissions: ['tenant.admin', 'identity.users.view']
};

const REASON = 'Customer support request: ticket 4412';

function post(opts: { access?: boolean; body?: Record<string, unknown> } = {}) {
	const jar = new Map<string, string>(opts.access === false ? [] : [['lk_access', 'token']]);
	return POST({
		request: new Request('http://x/api/operator/scope', {
			method: 'POST',
			body: JSON.stringify(opts.body ?? { slug: 'acme', reason: REASON })
		}),
		cookies: { get: (n: string) => jar.get(n) }
	} as never);
}

/** Kit's `error()` throws the HttpError; capture it to reject a mock with. */
function httpError(status: number, message: string): unknown {
	try {
		error(status, message);
	} catch (e) {
		return e;
	}
}

const json = async (r: Response) => ({ status: r.status, body: (await r.json()) as unknown });

beforeEach(() => vi.clearAllMocks());

describe('POST /api/operator/scope', () => {
	it('answers 401 session_expired without an access cookie', async () => {
		expect(await json(await post({ access: false }))).toEqual({
			status: 401,
			body: { error: 'session_expired', message: expect.any(String) }
		});
	});

	it('answers 403 forbidden for a tenant-tier user and never looks the tenant up', async () => {
		loadCapabilities.mockResolvedValue(TENANT_ADMIN);
		expect(await json(await post())).toEqual({
			status: 403,
			body: { error: 'forbidden', message: expect.any(String) }
		});
		expect(goFetch).not.toHaveBeenCalled();
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('answers 401 session_expired when capabilities cannot be read', async () => {
		loadCapabilities.mockResolvedValue(null);
		const res = await json(await post());
		expect(res).toMatchObject({ status: 401, body: { error: 'session_expired' } });
		expect(goFetch).not.toHaveBeenCalled();
	});

	it('relays a capabilities outage as JSON (status kept, never a redirect)', async () => {
		loadCapabilities.mockRejectedValue(httpError(504, 'Go API did not respond in time'));
		expect(await json(await post())).toMatchObject({
			status: 504,
			body: { error: 'upstream_timeout' }
		});
		loadCapabilities.mockRejectedValue(httpError(503, 'Service temporarily unavailable'));
		expect(await json(await post())).toMatchObject({
			status: 503,
			body: { error: 'upstream_unavailable' }
		});
	});

	it('answers 401 session_expired when Go rejects the lookup after refresh', async () => {
		loadCapabilities.mockResolvedValue(PLATFORM);
		goFetch.mockResolvedValue(new Response('{}', { status: 401 }));
		expect(await json(await post())).toMatchObject({
			status: 401,
			body: { error: 'session_expired' }
		});
	});

	it('answers 504 on an upstream timeout, including a body timeout', async () => {
		loadCapabilities.mockResolvedValue(PLATFORM);
		goFetch.mockRejectedValue(
			new TypeError('terminated', { cause: { code: 'UND_ERR_BODY_TIMEOUT' } })
		);
		expect(await json(await post())).toMatchObject({
			status: 504,
			body: { error: 'upstream_timeout' }
		});
	});

	it('refuses an operator who holds other platform permissions but not platform.tenants.view, before any lookup', async () => {
		loadCapabilities.mockResolvedValue({
			...PLATFORM,
			effective_permissions: ['platform.users.view', 'platform.roles.manage']
		});
		expect((await post()).status).toBe(403);
		expect(goFetch).not.toHaveBeenCalled();
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('maps Go refusing the slug lookup (403) to "no access" and sets no scope cookie', async () => {
		loadCapabilities.mockResolvedValue(PLATFORM);
		goFetch.mockResolvedValue(Response.json({ error: 'forbidden' }, { status: 403 }));
		expect(await json(await post())).toMatchObject({
			status: 403,
			body: { error: 'forbidden' }
		});
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('sets the scope for a platform user, with the reason they gave', async () => {
		loadCapabilities.mockResolvedValue(PLATFORM);
		goFetch.mockResolvedValue(Response.json({ tenants: [TENANT] }));
		const res = await post();
		expect(res.status).toBe(200);
		// the BFF's own answer to the change: the fingerprint the layout will commit
		expect(await res.json()).toEqual({ scope_context: 'fp-entered' });
		expect(setOperatorScope).toHaveBeenCalledWith(expect.anything(), TENANT, REASON);
	});
});

describe('POST /api/operator/scope: the reason (ADR 0076 P3)', () => {
	beforeEach(() => {
		loadCapabilities.mockResolvedValue(PLATFORM);
		goFetch.mockResolvedValue(Response.json({ tenants: [TENANT] }));
	});

	it.each([
		['no reason', { slug: 'acme' }, 'required'],
		['a blank reason', { slug: 'acme', reason: '  \n ' }, 'required'],
		['a non-string reason', { slug: 'acme', reason: 4412 }, 'required'],
		['a reason over 500 characters', { slug: 'acme', reason: 'x'.repeat(501) }, 'too_long'],
		[
			'a reason with a line break (header splitting)',
			{ slug: 'acme', reason: 'ok\r\nX-Tenant-Id: 00000000-0000-4000-8000-0000000000ff' },
			'invalid_characters'
		],
		[
			'a reason with a control character',
			{ slug: 'acme', reason: 'a\u0000b' },
			'invalid_characters'
		],
		['a non-ASCII reason', { slug: 'acme', reason: 'Prüfung' }, 'invalid_characters']
	])(
		'%s: 400 tenant_scope_reason_required on the reason field, before any lookup, no cookie',
		async (_name, body, problem) => {
			const res = await post({ body });
			expect(res.status).toBe(400);
			expect(res.headers.get('cache-control')).toBe('no-store');
			expect(await res.json()).toEqual({
				error: 'tenant_scope_reason_required',
				message: expect.any(String),
				errors: { reason: [problem] }
			});
			expect(goFetch).not.toHaveBeenCalled();
			expect(setOperatorScope).not.toHaveBeenCalled();
		}
	);

	it('a reason of exactly 500 characters is accepted', async () => {
		const res = await post({ body: { slug: 'acme', reason: 'x'.repeat(500) } });
		expect(res.status).toBe(200);
		expect(setOperatorScope).toHaveBeenCalledWith(expect.anything(), TENANT, 'x'.repeat(500));
	});

	it('the reason is trimmed before it is signed', async () => {
		await post({ body: { slug: 'acme', reason: `  ${REASON}\t` } });
		expect(setOperatorScope).toHaveBeenCalledWith(expect.anything(), TENANT, REASON);
	});

	it('the reason never reaches Go on the slug lookup (the lookup is unscoped) and is never echoed back', async () => {
		const res = await post();
		expect(goFetch).toHaveBeenCalledTimes(1);
		const [, path, init] = goFetch.mock.calls[0]! as [unknown, string, Record<string, unknown>];
		expect(path).toBe('/v1/tenants?slug=acme');
		expect(path).not.toContain('4412');
		expect(init).toEqual({ scoped: false, requireAuth: false });
		expect(JSON.stringify(await res.json())).not.toContain('4412');
	});

	it("maps Go's own 400 tenant_scope_reason_required to the same answer, with no cookie", async () => {
		goFetch.mockResolvedValue(
			Response.json({ error: 'tenant_scope_reason_required', message: 'x' }, { status: 400 })
		);
		const res = await post();
		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({
			error: 'tenant_scope_reason_required',
			message: expect.any(String),
			errors: { reason: ['required'] }
		});
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('any other 400 from the lookup is still a failed lookup', async () => {
		goFetch.mockResolvedValue(Response.json({ error: 'invalid_slug' }, { status: 400 }));
		expect(await json(await post())).toMatchObject({
			status: 502,
			body: { error: 'tenant_lookup_failed' }
		});
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('CSRF is still checked first: a failed check answers alone, before the permission check and the reason', async () => {
		const refused = Response.json({ error: 'csrf_mismatch' }, { status: 403 });
		assertCsrf.mockReturnValueOnce(refused);
		const res = await post({ body: { slug: 'acme' } }); // no reason either: CSRF still wins
		expect(res).toBe(refused);
		expect(loadCapabilities).not.toHaveBeenCalled();
		expect(goFetch).not.toHaveBeenCalled();
		expect(setOperatorScope).not.toHaveBeenCalled();
	});
});
