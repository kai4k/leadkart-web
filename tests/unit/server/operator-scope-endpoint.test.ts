import { error } from '@sveltejs/kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type * as ScopeModule from '#lib/server/scope.ts';

const loadCapabilities = vi.hoisted(() => vi.fn());
const goFetch = vi.hoisted(() => vi.fn());
const setOperatorScope = vi.hoisted(() => vi.fn());
const assertCsrf = vi.hoisted(() => vi.fn((): Response | null => null));
const endHeldImpersonation = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const stepUp = vi.hoisted(() => vi.fn());

vi.mock('#lib/server/auth-refresh.ts', () => ({ stepUp }));

vi.mock('#lib/server/capabilities.ts', () => ({ loadCapabilities }));
vi.mock('#lib/server/go-fetch.ts', () => ({ goFetch, endHeldImpersonation }));
vi.mock('#lib/server/csrf.ts', () => ({ assertCsrf }));
vi.mock('#lib/server/cookies.ts', () => ({
	ACCESS_COOKIE: () => 'lk_access',
	// no refresh cookie in this suite: the session is over exactly when the access cookie is gone
	sessionEnded: (c: { get(n: string): string | undefined }) => !c.get('lk_access')
}));
vi.mock('#lib/server/scope.ts', async (importOriginal) => ({
	// the real comparison: "own" must be decided exactly as the cookie code decides it
	sameTenant: (await importOriginal<typeof ScopeModule>()).sameTenant,
	setOperatorScope,
	clearOperatorScope: vi.fn(),
	readOperatorScope: () => ({ state: 'valid' }),
	scopeFingerprint: () => 'fp-entered'
}));

import { POST } from '../../../src/routes/api/operator/scope/+server.ts';
import { caps } from '../../support/go-personas.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

const TENANT = { id: '00000000-0000-4000-8000-000000000001', slug: 'acme', display_name: 'Acme' };
// the operator's own company is not the one being opened ('acme'): a reason is asked for any other
const PLATFORM = caps(['platform.tenants.view'], {
	is_platform: true,
	permissions: [],
	tenant_slug: 'platform'
});
const TENANT_ADMIN = caps(['tenant.admin', 'identity.users.view'], {
	permissions: ['tenant.admin']
});

const REASON = 'Customer support request: ticket 4412';

function post(
	opts: { access?: boolean; body?: Record<string, unknown>; headers?: Record<string, string> } = {}
) {
	const jar = new Map<string, string>(opts.access === false ? [] : [['lk_access', 'token']]);
	return POST(
		eventFrom({
			request: new Request('http://x/api/operator/scope', {
				method: 'POST',
				headers: opts.headers,
				body: JSON.stringify(opts.body ?? { slug: 'acme', reason: REASON })
			}),
			cookies: cookiesFrom({ get: (n: string) => jar.get(n) }),
			locals: { correlationId: CORRELATION_ID }
		})
	);
}

const CORRELATION_ID = '7d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e6';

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
	// The two contexts are exclusive. The permission check and the lookup read the OPERATOR even while a session is
	// held (its token would answer as the company, which may not enter a scope); the held session ends (at Go, and its
	// cookie) only once the entry is made, so a refused entry keeps it.
	it('reads the capabilities and looks the company up as the operator, then ends a held session once the scope is set', async () => {
		loadCapabilities.mockResolvedValue(PLATFORM);
		goFetch.mockResolvedValue(Response.json({ tenants: [TENANT] }));
		endHeldImpersonation.mockImplementation(() => {
			expect(setOperatorScope).toHaveBeenCalledTimes(1);
			return Promise.resolve();
		});
		expect((await post()).status).toBe(200);
		expect(loadCapabilities).toHaveBeenCalledWith(expect.anything(), { asOperator: true });
		const [, , init] = goFetch.mock.calls[0]! as [unknown, string, Record<string, unknown>];
		expect(init).toMatchObject({ asOperator: true });
		expect(endHeldImpersonation).toHaveBeenCalledTimes(1);
	});

	it('a refused entry keeps the held session: ended session, CSRF, no access, a reason, no company, a lookup failure', async () => {
		await post({ access: false });
		assertCsrf.mockReturnValueOnce(new Response(null, { status: 403 }));
		await post();
		loadCapabilities.mockResolvedValue(TENANT_ADMIN);
		expect((await post()).status).toBe(403);
		loadCapabilities.mockResolvedValue(PLATFORM);
		expect((await post({ body: { slug: 'acme' } })).status).toBe(400);
		goFetch.mockResolvedValueOnce(Response.json({ tenants: [] }));
		expect((await post()).status).toBe(404);
		goFetch.mockResolvedValueOnce(Response.json({ error: 'boom' }, { status: 500 }));
		expect((await post()).status).toBe(502);
		expect(endHeldImpersonation).not.toHaveBeenCalled();
	});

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

	// Go's per-member limit on the capabilities read is no outage: logs and support must read "rate limited"
	it('relays a capabilities rate limit as rate_limited, not "Go API is unreachable"', async () => {
		loadCapabilities.mockRejectedValue(httpError(429, 'Too many requests'));
		expect(await json(await post())).toMatchObject({
			status: 429,
			body: { error: 'rate_limited', message: 'Too many requests' }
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
		expect(init).toEqual({ scoped: false, requireAuth: false, asOperator: true });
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

/**
 * Go (authn/tenant_scope.go) asks for X-Tenant-Scope-Reason only when X-Tenant-Id names a company
 * other than the caller's own (`sameID(id, claims.TenantID)`). The BFF decides "own" the same way,
 * from Go's answer about the signed-in caller (capabilities `tenant_id`) against the tenant the slug
 * resolved to, never from anything the browser sends.
 */
describe("POST /api/operator/scope: the operator's own company needs no reason", () => {
	const OWN = {
		id: '00000000-0000-4000-8000-0000000000aa',
		slug: 'leadkart',
		display_name: 'LeadKart'
	};
	const OPERATOR = { ...PLATFORM, tenant_id: OWN.id, tenant_slug: OWN.slug };
	const lookupFinds = (tenant: typeof OWN) =>
		goFetch.mockResolvedValue(Response.json({ tenants: [tenant] }));

	beforeEach(() => loadCapabilities.mockResolvedValue(OPERATOR));

	it('own company without a reason: 200, signed with no reason (null), after the slug lookup', async () => {
		lookupFinds(OWN);
		const res = await post({ body: { slug: OWN.slug } });
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ scope_context: 'fp-entered' });
		expect(goFetch).toHaveBeenCalledTimes(1);
		expect(setOperatorScope).toHaveBeenCalledWith(expect.anything(), OWN, null);
	});

	it.each([
		['a usable reason', REASON],
		['a blank reason', '   '],
		['an unusable reason (a line break)', 'ok\r\nX-Evil: 1']
	])('own company with %s: nothing is kept, so nothing is ever sent', async (_n, reason) => {
		lookupFinds(OWN);
		const res = await post({ body: { slug: OWN.slug, reason } });
		expect(res.status).toBe(200);
		expect(setOperatorScope).toHaveBeenCalledWith(expect.anything(), OWN, null);
	});

	it('own is compared like Go compares ids (canonical UUID, any case)', async () => {
		loadCapabilities.mockResolvedValue({ ...OPERATOR, tenant_id: OWN.id.toUpperCase() });
		lookupFinds(OWN);
		expect((await post({ body: { slug: OWN.slug } })).status).toBe(200);
		expect(setOperatorScope).toHaveBeenCalledWith(expect.anything(), OWN, null);
	});

	it('another company still needs the reason: 400 before any lookup, no cookie', async () => {
		lookupFinds(TENANT);
		const res = await post({ body: { slug: TENANT.slug } });
		expect(res.status).toBe(400);
		expect(await res.json()).toMatchObject({
			error: 'tenant_scope_reason_required',
			errors: { reason: ['required'] }
		});
		expect(goFetch).not.toHaveBeenCalled();
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('another company with a reason is signed with that reason', async () => {
		lookupFinds(TENANT);
		expect((await post({ body: { slug: TENANT.slug, reason: REASON } })).status).toBe(200);
		expect(setOperatorScope).toHaveBeenCalledWith(expect.anything(), TENANT, REASON);
	});

	it('tampering: a body or headers claiming "own" change nothing for another company', async () => {
		lookupFinds(TENANT);
		const res = await post({
			body: { slug: TENANT.slug, own: true, is_own: true, tenant_id: OWN.id, reason: null },
			headers: { 'x-tenant-id': OWN.id, 'x-own-company': '1' }
		});
		expect(res.status).toBe(400);
		expect(await res.json()).toMatchObject({ errors: { reason: ['required'] } });
		expect(goFetch).not.toHaveBeenCalled();
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('tampering: the own slug resolving to ANOTHER company is foreign: 400 after the lookup, no cookie', async () => {
		lookupFinds({ ...TENANT, slug: OWN.slug });
		const res = await post({ body: { slug: OWN.slug } });
		expect(res.status).toBe(400);
		expect(await res.json()).toEqual({
			error: 'tenant_scope_reason_required',
			message: expect.any(String),
			errors: { reason: ['required'] }
		});
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('the own slug resolving to another company with a usable reason enters it with that reason', async () => {
		const other = { ...TENANT, slug: OWN.slug };
		lookupFinds(other);
		expect((await post({ body: { slug: OWN.slug, reason: REASON } })).status).toBe(200);
		expect(setOperatorScope).toHaveBeenCalledWith(expect.anything(), other, REASON);
	});

	it('capabilities without a usable own tenant id never make a company "own"', async () => {
		loadCapabilities.mockResolvedValue({ ...PLATFORM, tenant_slug: OWN.slug });
		lookupFinds(OWN);
		const res = await post({ body: { slug: OWN.slug } });
		expect(res.status).toBe(400);
		expect(setOperatorScope).not.toHaveBeenCalled();
	});
});

/**
 * setOperatorScope refuses to sign in two ways: Go's tenant fails the scope schema (a ZodError), or
 * the caller's access token does not match the context (no person to bind to, or a reasonless entry
 * into a company the token does not name). Both fail closed with the same 502; the log line says
 * which, and never carries a value (no tenant, no reason, no error message).
 */
describe('POST /api/operator/scope: a scope the cookie code refuses to sign', () => {
	const logged = (spy: { mock: { calls: unknown[][] } }) => JSON.stringify(spy.mock.calls);
	/** The JSON lines written to stdout (log.ts). */
	const lines = (spy: { mock: { calls: unknown[][] } }) =>
		spy.mock.calls.map((c) => JSON.parse(String(c[0])) as Record<string, unknown>);

	beforeEach(() => {
		loadCapabilities.mockResolvedValue(PLATFORM);
		goFetch.mockResolvedValue(Response.json({ tenants: [TENANT] }));
	});

	it('a tenant that fails the scope schema: one JSON "shape mismatch" line with the paths only', async () => {
		const spy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
		setOperatorScope.mockImplementationOnce(() => {
			throw new z.ZodError([{ code: 'custom', path: ['display_name'], message: 'Too long' }]);
		});
		expect(await json(await post())).toMatchObject({
			status: 502,
			body: { error: 'tenant_lookup_failed' }
		});
		expect(lines(spy)).toHaveLength(1);
		expect(lines(spy)[0]).toMatchObject({
			level: 'error',
			msg: 'tenant lookup shape mismatch',
			correlation_id: CORRELATION_ID,
			route: 'api/operator/scope',
			status: 502,
			error_message: 'fields: display_name'
		});
		expect(logged(spy)).not.toContain('4412');
		spy.mockRestore();
	});

	it('the signed-in caller does not match the context: its own JSON line, no fields, no values', async () => {
		const spy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
		setOperatorScope.mockImplementationOnce(() => {
			throw new Error("only the caller's own company is entered without a reason");
		});
		expect(await json(await post())).toMatchObject({
			status: 502,
			body: { error: 'tenant_lookup_failed' }
		});
		expect(lines(spy)).toHaveLength(1);
		expect(lines(spy)[0]).toMatchObject({
			level: 'error',
			msg: 'scope cookie not signed: the signed-in caller does not match the context',
			correlation_id: CORRELATION_ID,
			route: 'api/operator/scope',
			status: 502
		});
		expect(lines(spy)[0]).not.toHaveProperty('error_message');
		const text = logged(spy);
		expect(text).not.toContain('shape mismatch');
		for (const value of ['4412', TENANT.id, TENANT.slug, TENANT.display_name, 'own company']) {
			expect(text).not.toContain(value);
		}
		spy.mockRestore();
	});
});

describe('POST /api/operator/scope: the second factor', () => {
	const MFA = { required: false, enrolled: true, step_up_at: null };
	const operator = (
		mfa: { step_up_at?: string | null; required?: boolean; enrolled?: boolean } = {}
	) => loadCapabilities.mockResolvedValue({ ...PLATFORM, mfa: { ...MFA, ...mfa } });
	beforeEach(() => {
		goFetch.mockResolvedValue(Response.json({ tenants: [TENANT] }));
		stepUp.mockResolvedValue({ ok: true });
	});

	it('another company without a fresh step-up answers step_up_required', async () => {
		operator({ step_up_at: new Date(Date.now() - 6 * 60_000).toISOString() });
		expect(await json(await post())).toMatchObject({
			status: 403,
			body: { error: 'step_up_required' }
		});
		expect(setOperatorScope).not.toHaveBeenCalled();
		expect(stepUp).not.toHaveBeenCalled();
	});

	it('asks again just before Go window closes, so the two clocks cannot cause a second prompt', async () => {
		operator({ step_up_at: new Date(Date.now() - (4 * 60_000 + 45_000)).toISOString() });
		expect(await json(await post())).toMatchObject({ body: { error: 'step_up_required' } });
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('a step-up of the last five minutes is enough', async () => {
		operator({ step_up_at: new Date(Date.now() - 60_000).toISOString() });
		expect((await post()).status).toBe(200);
		expect(stepUp).not.toHaveBeenCalled();
	});

	it('a code steps up then enters', async () => {
		operator();
		stepUp.mockImplementation(() => {
			expect(setOperatorScope).not.toHaveBeenCalled();
			return Promise.resolve({ ok: true });
		});
		expect((await post({ body: { slug: 'acme', reason: REASON, code: '123456' } })).status).toBe(
			200
		);
		expect(stepUp).toHaveBeenCalledWith(expect.anything(), '123456');
		expect(setOperatorScope).toHaveBeenCalledTimes(1);
	});

	it('a refused code is answered as Go said it and enters nothing', async () => {
		operator();
		const refusal = { error: 'mfa_code_invalid', attempts_left: 2 };
		stepUp.mockResolvedValue({ ok: false, response: Response.json(refusal, { status: 403 }) });
		expect(
			await json(await post({ body: { slug: 'acme', reason: REASON, code: '000000' } }))
		).toEqual({ status: 403, body: refusal });
		expect(setOperatorScope).not.toHaveBeenCalled();
	});

	it('own company needs none', async () => {
		operator();
		goFetch.mockResolvedValue(
			Response.json({ tenants: [{ ...TENANT, id: PLATFORM.tenant_id, slug: 'platform' }] })
		);
		expect((await post({ body: { slug: 'platform' } })).status).toBe(200);
	});

	it('unenrolled in optional (required=false, enrolled=false) enters without a code', async () => {
		operator({ required: false, enrolled: false });
		expect((await post()).status).toBe(200);
	});

	it('required and unenrolled is asked', async () => {
		operator({ required: true, enrolled: false });
		expect((await post()).status).toBe(403);
	});
});
