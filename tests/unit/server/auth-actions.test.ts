import { afterEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../../../src/hooks.server.ts';
import { actions as signinActions } from '../../../src/routes/(auth)/signin/+page.server.ts';
import { actions as forgotActions } from '../../../src/routes/(auth)/forgot-password/+page.server.ts';
import { actions as resetActions } from '../../../src/routes/(auth)/reset-password/+page.server.ts';
import { actions as mustChangeActions } from '../../../src/routes/(app)/must-change-password/+page.server.ts';
import { actions as securityActions } from '../../../src/routes/(app)/settings/account/security/+page.server.ts';
import { clearAuthCookies } from '#lib/server/cookies.ts';
import { clearOperatorScope } from '#lib/server/scope.ts';

// These tests are about how Go's answers map to form copy. That the form comes from the page of the
// SAME person and context is the subject of self-service-actions.test.ts, with the real scope code:
// here every form carries a fingerprint (the field is required) and the comparison is stubbed true.
vi.mock('#lib/server/scope-context.ts', () => ({
	pageShowsContext: () => true,
	pageShowsCurrentContext: () => true
}));

// Kit's `sequence` needs a live request store; run the handles in order instead.
vi.mock('@sveltejs/kit/hooks', () => ({
	sequence:
		(...handles: Array<(i: { event: unknown; resolve: (e: unknown) => unknown }) => unknown>) =>
		({ event, resolve }: { event: unknown; resolve: (e: unknown) => unknown }) => {
			const step = (i: number, ev: unknown): unknown =>
				i === handles.length
					? resolve(ev)
					: handles[i]({ event: ev, resolve: (e) => step(i + 1, e ?? ev) });
			return step(0, event);
		}
}));

afterEach(() => vi.unstubAllGlobals());

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json', ...headers }
	});
const goError = (status: number, error: string) =>
	json(status, { type: 'x', title: 't', status, error, message: '' });

function jar(values: Record<string, string> = {}) {
	const store = new Map(Object.entries(values));
	return {
		get: (n: string) => store.get(n),
		set: vi.fn((n: string, v: string) => void store.set(n, v)),
		delete: vi.fn((n: string) => void store.delete(n)),
		getAll: () => [],
		serialize: () => ''
	};
}
const form = (fields: Record<string, string>) =>
	new Request('http://x/', {
		method: 'POST',
		body: new URLSearchParams({ scope_context: 'page-fingerprint', ...fields })
	});
type Fail = { status: number; data: Record<string, unknown> };
const run = (fn: unknown, event: object) =>
	(fn as (e: never) => Promise<unknown>)(event as never) as Promise<unknown>;
const asFail = (r: unknown) => r as Fail;
const stubFetch = (impl: (url: string, init: RequestInit) => Promise<Response>) => {
	const fn = vi.fn(impl);
	vi.stubGlobal('fetch', fn);
	return fn;
};
const sentBody = (fn: ReturnType<typeof stubFetch>) =>
	JSON.parse(String(fn.mock.calls[0][1].body)) as Record<string, unknown>;
const redirected = async (p: Promise<unknown>) => {
	try {
		await p;
	} catch (e) {
		return e as { status: number; location: string };
	}
	throw new Error('expected a redirect');
};

const TOKENS = { access_token: 'a', refresh_token: 'r' };
const NEW_PW = 'Sh1ny.NewOne.Strong!';

describe('signin action', () => {
	const signin = (email = 'u@x.co', url = 'http://x/signin') =>
		run(signinActions.default, {
			request: form({ email, password: 'pw' }),
			cookies: jar(),
			url: new URL(url)
		});

	it('423 -> account locked with the Retry-After seconds', async () => {
		stubFetch(() =>
			Promise.resolve(json(423, { error: 'account_locked' }, { 'retry-after': '90' }))
		);
		const r = asFail(await signin());
		expect(r.status).toBe(423);
		expect(r.data.formErrorKey).toBe('auth.errors.accountLocked');
		expect(r.data.retryAfterSeconds).toBe(90);
	});

	it('429 -> rate limited, 401 -> one invalid-credentials copy', async () => {
		stubFetch(() => Promise.resolve(goError(429, 'rate_limited')));
		expect(asFail(await signin()).data.formErrorKey).toBe('auth.errors.rateLimited');
		stubFetch(() => Promise.resolve(goError(401, 'invalid_credentials')));
		const r = asFail(await signin());
		expect(r.status).toBe(401);
		expect(r.data.formErrorKey).toBe('auth.errors.invalidCredentials');
	});

	/**
	 * Every answer of Go's login handler (leadkart-go 44ff2b16 internal/identity/ports/http.go
	 * handleLogin, lines 487-535; the 429 of the per-route limiter is internal/common/httpmw/ratelimit.go:197).
	 * status, code, Retry-After -> status the form gets, banner key, seconds for the countdown.
	 */
	it.each([
		// http.go:524 / :528 (BFF_API_CHANGES row 36): the company's members cannot sign in. Own sentences, no countdown.
		[403, 'tenant_suspended', undefined, 403, 'auth.errors.tenantSuspended', undefined],
		[403, 'tenant_not_active', undefined, 403, 'auth.errors.tenantNotActive', undefined],
		// BFF_API_CHANGES 4p A-2: the person's own sign-in is off (deactivated or globally suspended),
		// answered only after the password verified. The form's suspended screen, no countdown.
		[403, 'account_suspended', undefined, 403, 'auth.errors.accountSuspended', undefined],
		// a Retry-After on a company refusal is not a wait: nothing is retried
		[403, 'tenant_suspended', '30', 403, 'auth.errors.tenantSuspended', undefined],
		// any other 403 stays the status-class line (never the operator-scope sentence)
		[403, 'forbidden', undefined, 403, 'auth.errors.forbidden', undefined],
		[403, undefined, undefined, 403, 'auth.errors.forbidden', undefined],
		// http.go:446 and ratelimit.go:197 (rows 12, 27): 429 rate_limited + Retry-After
		[429, 'rate_limited', '7', 429, 'auth.errors.rateLimitedWait', 7],
		[429, 'rate_limited', undefined, 429, 'auth.errors.rateLimited', undefined],
		[429, 'rate_limited', '0', 429, 'auth.errors.rateLimited', undefined],
		[429, 'rate_limited', 'soon', 429, 'auth.errors.rateLimited', undefined],
		// http.go:438 (row 13): 503 service_busy + Retry-After: 2
		[503, 'service_busy', '2', 503, 'auth.errors.serviceBusyWait', 2],
		[503, 'service_busy', undefined, 503, 'errors.code.service_busy', undefined],
		// a 503 that is not Go's busy answer is not explained as one
		[503, undefined, '2', 503, 'auth.errors.unexpected', undefined],
		// unchanged: http.go:500 / :520 one sentence for every wrong-credentials case, :567 the lockout
		[401, 'invalid_credentials', undefined, 401, 'auth.errors.invalidCredentials', undefined],
		[401, 'invalid_credentials', '9', 401, 'auth.errors.invalidCredentials', undefined],
		[423, 'account_locked', '90', 423, 'auth.errors.accountLocked', 90],
		[423, 'account_locked', undefined, 423, 'auth.errors.accountLocked', undefined]
	] as const)(
		'Go %i %s (Retry-After %s) -> %i %s, wait %s',
		async (status, code, retryAfter, formStatus, key, seconds) => {
			const f = stubFetch(() =>
				Promise.resolve(
					json(
						status,
						code === undefined ? {} : { type: 'x', title: 't', status, error: code, message: '' },
						retryAfter === undefined ? {} : { 'retry-after': retryAfter }
					)
				)
			);
			const cookies = jar();
			const r = asFail(
				await run(signinActions.default, {
					request: form({ email: 'u@x.co', password: 'pw' }),
					cookies,
					url: new URL('http://x/signin')
				})
			);
			expect([r.status, r.data.formErrorKey, r.data.retryAfterSeconds]).toEqual([
				formStatus,
				key,
				seconds
			]);
			// one call: nothing is retried on its own, and no refusal writes a cookie
			expect(f).toHaveBeenCalledTimes(1);
			expect(cookies.set).not.toHaveBeenCalled();
			// the email is kept, the password never is
			expect(r.data.values).toEqual({ email: 'u@x.co' });
		}
	);

	/**
	 * BFF_API_CHANGES 4p A-3: Go's 401 invalid_credentials carries `attempts_left` (1..9) for EVERY
	 * address, so passing it on tells nothing Go did not. Anything else Go could never mean (0, over 9,
	 * a fraction, a string, null) is dropped, and the form draws the plain line.
	 */
	it.each([
		[9, 9],
		[1, 1],
		[0, undefined],
		[10, undefined],
		[-1, undefined],
		[2.5, undefined],
		['3', undefined],
		[null, undefined],
		[undefined, undefined]
	] as const)('401 attempts_left %j -> attemptsLeft %j', async (sent, passed) => {
		stubFetch(() =>
			Promise.resolve(
				json(401, {
					type: 'x',
					title: 't',
					status: 401,
					error: 'invalid_credentials',
					...(sent === undefined ? {} : { attempts_left: sent })
				})
			)
		);
		const r = asFail(await signin());
		expect([r.status, r.data.formErrorKey]).toEqual([401, 'auth.errors.invalidCredentials']);
		expect('attemptsLeft' in r.data, 'present only when Go sent a usable number').toBe(
			passed !== undefined
		);
		expect(r.data.attemptsLeft).toBe(passed);
		expect(r.data.values).toEqual({ email: 'u@x.co' });
	});

	it('a 401 with an unreadable body is still the one invalid-credentials line', async () => {
		stubFetch(() => Promise.resolve(new Response('not json', { status: 401 })));
		const r = asFail(await signin());
		expect([r.status, r.data.formErrorKey]).toEqual([401, 'auth.errors.invalidCredentials']);
		expect('attemptsLeft' in r.data).toBe(false);
	});

	it('a refusal after the password never reads the operator-scope sentence', async () => {
		for (const code of ['tenant_suspended', 'tenant_not_active', 'account_suspended']) {
			stubFetch(() => Promise.resolve(goError(403, code)));
			expect(String(asFail(await signin()).data.formErrorKey)).not.toMatch(/^errors\.code\./);
		}
	});

	it('a successful sign-in clears a stale sign-in notice', async () => {
		stubFetch(() => Promise.resolve(json(200, TOKENS)));
		const cookies = jar({ lk_signin_notice: 'session_expired' });
		await redirected(
			run(signinActions.default, {
				request: form({ email: 'u@x.co', password: 'pw' }),
				cookies,
				url: new URL('http://x/signin')
			})
		);
		expect(cookies.get('lk_signin_notice')).toBeUndefined();
	});

	it.each([502, 504])('Go %i -> same status, generic copy', async (status) => {
		stubFetch(() => Promise.resolve(new Response('', { status })));
		const r = asFail(await signin());
		expect(r.status).toBe(status);
		expect(r.data.formErrorKey).toBe('auth.errors.unexpected');
	});

	it('transport failure -> upstream unavailable; timeout -> 504', async () => {
		stubFetch(() => Promise.reject(new TypeError('fetch failed')));
		const down = asFail(await signin());
		expect([down.status, down.data.formErrorKey]).toEqual([502, 'auth.errors.upstreamUnavailable']);
		stubFetch(() => Promise.reject(new DOMException('t', 'TimeoutError')));
		expect(asFail(await signin()).status).toBe(504);
	});

	it('a 200 without a usable token pair is a 502, no cookie written', async () => {
		stubFetch(() => Promise.resolve(json(200, { access_token: 'a' })));
		const cookies = jar();
		const r = asFail(
			await run(signinActions.default, {
				request: form({ email: 'u@x.co', password: 'pw' }),
				cookies,
				url: new URL('http://x/signin')
			})
		);
		expect(r.status).toBe(502);
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it('sends a trimmed address Go accepts but a strict check would not (josé@example.com)', async () => {
		const f = stubFetch(() => Promise.resolve(goError(401, 'invalid_credentials')));
		await signin('  josé@example.com ');
		expect(sentBody(f).email).toBe('josé@example.com');
	});

	it('a malformed address is sent to Go and answered like an unknown one (no extra tell)', async () => {
		const f = stubFetch(() => Promise.resolve(goError(401, 'invalid_credentials')));
		const r = asFail(await signin('not-an-email'));
		expect(f).toHaveBeenCalledTimes(1);
		expect(r.data.formErrorKey).toBe('auth.errors.invalidCredentials');
	});

	it('next survives a forced password change', async () => {
		stubFetch(() => Promise.resolve(json(200, { ...TOKENS, must_change_password: true })));
		const r = await redirected(signin('u@x.co', 'http://x/signin?next=%2Fleads%2F42'));
		expect(r.status).toBe(303);
		expect(r.location).toBe('/must-change-password?next=%2Fleads%2F42');
	});

	it('without next, a forced change goes to the bare page; a normal login goes to next', async () => {
		stubFetch(() => Promise.resolve(json(200, { ...TOKENS, must_change_password: true })));
		expect((await redirected(signin())).location).toBe('/must-change-password');
		stubFetch(() => Promise.resolve(json(200, TOKENS)));
		expect((await redirected(signin('u@x.co', 'http://x/signin?next=%2Fleads'))).location).toBe(
			'/leads'
		);
	});
});

describe('forgot-password action', () => {
	const forgot = (email: string) => run(forgotActions.default, { request: form({ email }) });

	// The answer echoes what was typed (never what Go knows), so "Check your email" names it without JavaScript too;
	// it is the same for every address, registered or not (no enumeration).
	it('sends a trimmed, Go-valid address and answers submitted, echoing what was typed', async () => {
		const f = stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));
		expect(await forgot(' josé@example.com ')).toEqual({
			submitted: true,
			values: { email: ' josé@example.com ' }
		});
		expect(sentBody(f).email).toBe('josé@example.com');
	});

	it('a malformed address is not rejected (the answer is the same as for an unknown one)', async () => {
		const f = stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));
		expect(await forgot('not-an-email')).toEqual({
			submitted: true,
			values: { email: 'not-an-email' }
		});
		expect(f).toHaveBeenCalledTimes(1);
	});

	it('empty -> 422 and Go is not called', async () => {
		const f = stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));
		expect(asFail(await forgot('  ')).status).toBe(422);
		expect(f).not.toHaveBeenCalled();
	});

	it('429 -> rate limited; 5xx -> generic; transport -> upstream unavailable', async () => {
		stubFetch(() => Promise.resolve(goError(429, 'rate_limited')));
		expect(asFail(await forgot('a@b.co')).data.formErrorKey).toBe('auth.errors.rateLimited');
		stubFetch(() => Promise.resolve(new Response('', { status: 503 })));
		const r = asFail(await forgot('a@b.co'));
		expect([r.status, r.data.formErrorKey]).toEqual([503, 'auth.errors.unexpected']);
		stubFetch(() => Promise.reject(new TypeError('fetch failed')));
		expect(asFail(await forgot('a@b.co')).data.formErrorKey).toBe(
			'auth.errors.upstreamUnavailable'
		);
	});

	/**
	 * BFF_API_CHANGES 4p A-4: the reset request's 429 carries Retry-After (whole seconds, at most 12).
	 * The action passes the wait on for the resend pause; no number (absent, zero, not seconds) is
	 * no key, and a runaway value is held to the shared 24 h ceiling of parseRetryAfter.
	 */
	it.each([
		['7', 7],
		['12', 12],
		['999999', 86_400],
		['0', undefined],
		['soon', undefined],
		[undefined, undefined]
	] as const)('429 Retry-After %s -> retryAfterSeconds %s', async (header, seconds) => {
		stubFetch(() =>
			Promise.resolve(
				json(
					429,
					{ type: 'x', title: 't', status: 429, error: 'rate_limited' },
					header === undefined ? {} : { 'retry-after': header }
				)
			)
		);
		const r = asFail(await forgot('a@b.co'));
		// with Go's number the line counts it (the words sign-in uses); without one it is the plain line
		expect([r.status, r.data.formErrorKey]).toEqual([
			429,
			seconds === undefined ? 'auth.errors.rateLimited' : 'auth.errors.rateLimitedWait'
		]);
		expect('retryAfterSeconds' in r.data).toBe(seconds !== undefined);
		expect(r.data.retryAfterSeconds).toBe(seconds);
		expect(r.data.values).toEqual({ email: 'a@b.co' });
	});

	it('a Retry-After on a 5xx is not a resend pause', async () => {
		stubFetch(() =>
			Promise.resolve(new Response('', { status: 503, headers: { 'retry-after': '5' } }))
		);
		const r = asFail(await forgot('a@b.co'));
		expect([r.status, 'retryAfterSeconds' in r.data]).toEqual([503, false]);
	});
});

describe('reset-password action outages read like sign-in', () => {
	const reset = () =>
		run(resetActions.default, {
			request: form({ new_password: NEW_PW, confirm: NEW_PW }),
			url: new URL('http://x/reset-password?token=t')
		});

	it('transport failure -> upstream unavailable (not "unexpected")', async () => {
		stubFetch(() => Promise.reject(new TypeError('fetch failed')));
		const r = asFail(await reset());
		expect([r.status, r.data.formErrorKey]).toEqual([502, 'auth.errors.upstreamUnavailable']);
	});

	it('429 -> rate limited', async () => {
		stubFetch(() => Promise.resolve(goError(429, 'rate_limited')));
		const r = asFail(await reset());
		expect([r.status, r.data.formErrorKey]).toEqual([429, 'auth.errors.rateLimited']);
	});
});

describe.each([
	[
		'must-change-password',
		mustChangeActions.default,
		{ current_password: 'Old.Pass.123!', new_password: NEW_PW, confirm: NEW_PW },
		{ confirm: 'x' }
	],
	[
		'security changePassword',
		securityActions.changePassword,
		{ current_password: 'Old.Pass.123!', new_password: NEW_PW, confirm_password: NEW_PW },
		{ confirm_password: 'x' }
	]
])('%s action outages', (_name, action, fields, mismatch) => {
	const submit = (cookies = jar({ lk_access: 'tok' }), body = fields) =>
		run(action, { request: form(body), cookies, url: new URL('http://x/') });

	it('transport failure is a form error, not a 500 page', async () => {
		stubFetch(() => Promise.reject(new TypeError('fetch failed')));
		const r = asFail(await submit());
		expect([r.status, r.data.formErrorKey]).toEqual([502, 'auth.errors.upstreamUnavailable']);
	});

	it('a refresh outage (access cookie gone, refresh cookie kept) keeps the form: 503, not /signin', async () => {
		stubFetch(() => Promise.resolve(new Response('', { status: 503 })));
		const r = asFail(await submit(jar({ lk_refresh: 'rt-outage' })));
		expect([r.status, r.data.formErrorKey]).toEqual([503, 'auth.errors.upstreamUnavailable']);
	});

	it('429 -> rate limited', async () => {
		stubFetch(() => Promise.resolve(goError(429, 'rate_limited')));
		const r = asFail(await submit());
		expect([r.status, r.data.formErrorKey]).toEqual([429, 'auth.errors.rateLimited']);
	});

	it('mismatched confirmation is caught before Go is called', async () => {
		const f = stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));
		const r = asFail(await submit(jar({ lk_access: 'tok' }), { ...fields, ...mismatch }));
		expect(r.status).toBe(422);
		expect(r.data.fieldKeys).toEqual({
			confirm: 'account.security.changePassword.errors.mismatch'
		});
		expect(f).not.toHaveBeenCalled();
	});
});

/**
 * Owner's ruling: after a password change the person signs in again. Go answers 204 and has revoked
 * EVERY session of the person, the caller's own included (leadkart-go 44ff2b16
 * internal/identity/app/command/change_password.go; docs/BFF_API_CHANGES.md row 24: "After 204 do NOT
 * refresh: sign in again"). The cookies this browser holds are dead, so they are cleared the way
 * sign-out clears them and the sign-in page is told why.
 */
describe.each([
	[
		'must-change-password',
		mustChangeActions.default,
		{ current_password: 'Old.Pass.123!', new_password: NEW_PW, confirm: NEW_PW }
	],
	[
		'security changePassword',
		securityActions.changePassword,
		{ current_password: 'Old.Pass.123!', new_password: NEW_PW, confirm_password: NEW_PW }
	]
])('%s: after the 204 the person signs in again', (_name, action, fields) => {
	const SESSION = { lk_access: 'tok', lk_refresh: 'r', lk_csrf: 'c', lk_mcp: '1' };
	const submit = (cookies: ReturnType<typeof jar>, url = 'http://x/') =>
		run(action, { request: form(fields), cookies, url: new URL(url) });
	/** What sign-out clears (the logout endpoint's two calls), recorded on a jar of its own. */
	const signOutDeletes = () => {
		const j = jar(SESSION);
		clearAuthCookies(j as never);
		clearOperatorScope(j as never);
		return j.delete.mock.calls;
	};

	it('the session cookies are cleared exactly as sign-out clears them, and the notice says password_changed', async () => {
		const f = stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));
		const cookies = jar(SESSION);
		const r = await redirected(submit(cookies));
		expect(r).toMatchObject({ status: 303, location: '/signin' });
		expect(cookies.delete.mock.calls).toEqual(signOutDeletes());
		expect(cookies.set.mock.calls).toEqual([
			[
				'lk_signin_notice',
				'password_changed',
				{ path: '/signin', maxAge: 120, sameSite: 'lax', secure: false, httpOnly: true }
			]
		]);
		for (const name of Object.keys(SESSION)) expect(cookies.get(name), name).toBeUndefined();
		// one call to Go: the change itself. No refresh, no second attempt.
		expect(f.mock.calls.map((c) => String(c[0]).split('/api')[1])).toEqual([
			'/v1/auth/change-password'
		]);
	});

	it.each([
		[401, 'incorrect_current_password'],
		[422, 'password_breached'],
		[429, 'rate_limited'],
		[503, 'service_busy'],
		[500, 'internal_error']
	])('a refused change (%i %s) ends nothing: no cookie is touched', async (status, code) => {
		stubFetch(() => Promise.resolve(goError(status, code)));
		const cookies = jar(SESSION);
		const r = asFail(await submit(cookies));
		expect(r.status).toBe(status);
		expect(cookies.delete).not.toHaveBeenCalled();
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it('an outage ends nothing either', async () => {
		stubFetch(() => Promise.reject(new TypeError('fetch failed')));
		const cookies = jar(SESSION);
		expect(asFail(await submit(cookies)).status).toBe(502);
		expect(cookies.delete).not.toHaveBeenCalled();
		expect(cookies.set).not.toHaveBeenCalled();
	});
});

describe('must-change-password: where the person was going survives the sign-in', () => {
	const change = (url: string) => {
		stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));
		return redirected(
			run(mustChangeActions.default, {
				request: form({ current_password: 'Old.Pass.123!', new_password: NEW_PW, confirm: NEW_PW }),
				cookies: jar({ lk_access: 'tok', lk_refresh: 'r', lk_csrf: 'c', lk_mcp: '1' }),
				url: new URL(url)
			})
		);
	};

	it.each([
		['http://x/must-change-password', '/signin'],
		['http://x/must-change-password?next=%2Fhome', '/signin'],
		['http://x/must-change-password?next=%2Fleads%2F42', '/signin?next=%2Fleads%2F42'],
		['http://x/must-change-password?next=%2F%2Fevil.example', '/signin'],
		['http://x/must-change-password?next=https%3A%2F%2Fevil.example%2F', '/signin']
	])('%s -> %s', async (url, location) => {
		expect((await change(url)).location).toBe(location);
	});
});

describe('security changeEmail action', () => {
	const change = (email: string, cookies = jar({ lk_access: 'tok' })) =>
		run(securityActions.changeEmail, { request: form({ new_email: email }), cookies });

	it('sends a trimmed address Go accepts (josé@example.com)', async () => {
		const f = stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));
		const r = (await change(' josé@example.com ')) as { submitted: boolean };
		expect(r.submitted).toBe(true);
		expect(sentBody(f).new_email).toBe('josé@example.com');
	});

	it('Go 400 invalid_email -> the field message', async () => {
		stubFetch(() => Promise.resolve(goError(400, 'invalid_email')));
		const r = asFail(await change('a@b.co'));
		expect(r.status).toBe(400);
		expect(r.data.fieldKeys).toEqual({ email: 'auth.changeEmail.errors.invalid' });
	});

	it('empty or shapeless input -> 422, Go not called', async () => {
		const f = stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));
		expect(asFail(await change('')).status).toBe(422);
		expect(asFail(await change('nope')).status).toBe(422);
		expect(f).not.toHaveBeenCalled();
	});

	it('transport failure -> form error, not a 500 page', async () => {
		stubFetch(() => Promise.reject(new TypeError('fetch failed')));
		const r = asFail(await change('a@b.co'));
		expect([r.status, r.data.formErrorKey]).toEqual([502, 'auth.errors.upstreamUnavailable']);
	});
});

describe('an action reached with an expired access cookie goes through the hook refresh', () => {
	it('the hook renews the cookies first, so the action calls Go with the new Bearer', async () => {
		const cookies = jar({ lk_refresh: 'rt-hook', lk_csrf: 'c' });
		const calls: Array<{ url: string; auth?: string }> = [];
		stubFetch((url, init) => {
			const headers = (init.headers ?? {}) as Record<string, string>;
			calls.push({ url, auth: headers.authorization });
			return Promise.resolve(
				url.endsWith('/auth/refresh')
					? json(200, { access_token: 'fresh-access', refresh_token: 'rt-next' })
					: new Response(null, { status: 204 })
			);
		});
		const event = {
			cookies,
			url: new URL('http://x/settings/account/security'),
			route: { id: '/(app)/settings/account/security' },
			locals: {} as Record<string, unknown>,
			request: form({ new_email: 'a@b.co' })
		};
		const res = await handle({
			event: event as never,
			resolve: async () => {
				await run(securityActions.changeEmail, event);
				return new Response('ok');
			}
		});
		expect(res.status).toBe(200);
		expect(event.locals.refreshOutcome).toBe('renewed');
		expect(calls.map((c) => c.url.split('/api')[1])).toEqual([
			'/v1/auth/refresh',
			'/v1/auth/request-email-change'
		]);
		expect(calls[1].auth).toBe('Bearer fresh-access');
	});
});

describe('pre-auth input maxima (the body limit is 512 KB; Go hashes what it is given)', () => {
	const tooLong = 'p'.repeat(1025);
	const noGo = () => stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));

	it('signin: a password over 1024 characters is refused as a field key, Go is not called', async () => {
		const f = noGo();
		const r = asFail(
			await run(signinActions.default, {
				request: form({ email: 'u@x.co', password: tooLong }),
				cookies: jar(),
				url: new URL('http://x/signin')
			})
		);
		expect([r.status, r.data.fieldKeys]).toEqual([
			422,
			{ password: 'auth.errors.passwordTooLong' }
		]);
		expect(f).not.toHaveBeenCalled();
	});

	it('signin: empty fields are required keys; the email is echoed back', async () => {
		const f = noGo();
		const r = asFail(
			await run(signinActions.default, {
				request: form({ email: ' ', password: '' }),
				cookies: jar(),
				url: new URL('http://x/signin')
			})
		);
		expect(r.data.fieldKeys).toEqual({
			email: 'auth.errors.emailRequired',
			password: 'auth.errors.passwordRequired'
		});
		expect(r.data.values).toEqual({ email: ' ' });
		expect(f).not.toHaveBeenCalled();
	});

	it('forgot-password: an email over 254 characters is a key, Go is not called', async () => {
		const f = noGo();
		const r = asFail(
			await run(forgotActions.default, { request: form({ email: 'a'.repeat(255) }) })
		);
		expect(r.data.fieldKeys).toEqual({ email: 'auth.errors.emailTooLong' });
		expect(f).not.toHaveBeenCalled();
	});

	it('reset-password: a token over 512 characters is the invalid-link banner, Go is not called', async () => {
		const f = noGo();
		const r = asFail(
			await run(resetActions.default, {
				request: form({ new_password: NEW_PW, confirm: NEW_PW }),
				url: new URL(`http://x/reset-password?token=${'t'.repeat(513)}`)
			})
		);
		expect([r.status, r.data.formErrorKey]).toEqual([
			400,
			'auth.resetPassword.errors.invalidToken'
		]);
		expect(f).not.toHaveBeenCalled();
	});

	it('reset-password: a new password over 1024 characters is a key, Go is not called', async () => {
		const f = noGo();
		const r = asFail(
			await run(resetActions.default, {
				request: form({ new_password: tooLong, confirm: tooLong }),
				url: new URL('http://x/reset-password?token=t')
			})
		);
		expect(r.data.fieldKeys).toEqual({ new_password: 'auth.errors.passwordTooLong' });
		expect(f).not.toHaveBeenCalled();
	});

	it('change-password (forced and settings): over 1024 is a key, Go is not called', async () => {
		const f = noGo();
		const r = asFail(
			await run(mustChangeActions.default, {
				request: form({ current_password: tooLong, new_password: NEW_PW, confirm: NEW_PW }),
				cookies: jar({ lk_access: 'tok' }),
				url: new URL('http://x/must-change-password')
			})
		);
		expect(r.data.fieldKeys).toEqual({ current: 'auth.errors.passwordTooLong' });
		expect(f).not.toHaveBeenCalled();
	});
});

describe('every form action fails in ONE shape: { values, fieldKeys, fieldMessages, formErrorKey }', () => {
	const SHAPE = ['fieldKeys', 'fieldMessages', 'formErrorKey', 'values'];
	const keys = (r: unknown) =>
		Object.keys(asFail(r).data)
			.filter((k) => k !== 'which' && k !== 'retryAfterSeconds')
			.sort();

	it('sign-in, forgot, reset, forced change, settings password and email', async () => {
		stubFetch(() => Promise.resolve(goError(401, 'invalid_credentials')));
		const results = [
			await run(signinActions.default, {
				request: form({ email: 'u@x.co', password: 'pw' }),
				cookies: jar(),
				url: new URL('http://x/signin')
			}),
			await run(forgotActions.default, { request: form({ email: ' ' }) }),
			await run(resetActions.default, {
				request: form({ new_password: 'a', confirm: 'b' }),
				url: new URL('http://x/reset-password?token=t')
			}),
			await run(mustChangeActions.default, {
				request: form({ current_password: 'a', new_password: 'b', confirm: 'c' }),
				cookies: jar({ lk_access: 'tok' }),
				url: new URL('http://x/must-change-password')
			}),
			await run(securityActions.changePassword, {
				request: form({ current_password: 'a', new_password: 'b', confirm_password: 'c' }),
				cookies: jar({ lk_access: 'tok' })
			}),
			await run(securityActions.changeEmail, {
				request: form({ new_email: 'nope' }),
				cookies: jar({ lk_access: 'tok' })
			})
		];
		for (const r of results) expect(keys(r)).toEqual(SHAPE);
	});
});
