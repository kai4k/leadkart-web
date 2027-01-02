import { afterEach, describe, expect, it, vi } from 'vitest';
import { actions as signinActions } from '../../../src/routes/(auth)/signin/+page.server.ts';
import {
	actions as verifyActions,
	load as verifyLoad
} from '../../../src/routes/(auth)/signin/verify/+page.server.ts';
import {
	actions as setupActions,
	load as setupLoad
} from '../../../src/routes/(auth)/signin/setup/+page.server.ts';
import { continueSignIn } from '#lib/server/signin-continuation.ts';
import { deviceCookieName } from '#lib/server/device.ts';
import { clearAuthCookies } from '#lib/server/cookies.ts';
import {
	CompanyChoiceDto,
	CompanyOptionDto,
	LoginResponse,
	MfaSecretResponse
} from '#lib/api/generated/contract/auth.ts';
import { fake } from '../../support/fake/vitest.ts';
import { eventFrom, cookiesFrom } from '../../support/server-event-fakes.ts';

afterEach(() => vi.unstubAllGlobals());

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json', ...headers }
	});
const goError = (status: number, error: string, more: object = {}, headers = {}) =>
	json(status, { type: 'x', title: 't', status, error, message: '', ...more }, headers);

function jar(values: Record<string, string> = {}) {
	const store = new Map(Object.entries(values));
	return cookiesFrom({
		store,
		get: (n: string) => store.get(n),
		set: vi.fn((n: string, v: string) => void store.set(n, v)),
		delete: vi.fn((n: string) => void store.delete(n)),
		getAll: () => [],
		serialize: () => ''
	});
}
type Jar = ReturnType<typeof jar>;
const form = (fields: Record<string, string>) =>
	new Request('http://x/', { method: 'POST', body: new URLSearchParams(fields) });
type Fail = { status: number; data: Record<string, unknown> };
const run = async <E>(fn: (event: E) => unknown, event: Parameters<typeof eventFrom<E>>[0]) =>
	await fn(eventFrom<E>(event));
const asFail = (r: unknown) => r as Fail;
const stubFetch = (impl: (url: string, init: RequestInit) => Promise<Response>) => {
	const fn = vi.fn(impl);
	vi.stubGlobal('fetch', fn);
	return fn;
};
const redirected = async (p: Promise<unknown>) => {
	try {
		await p;
	} catch (e) {
		return e as { status: number; location: string };
	}
	throw new Error('expected a redirect');
};

const TOKENS = fake(
	LoginResponse,
	{ access_token: 'a', refresh_token: 'r', must_change_password: false },
	{ seed: 'mfa-actions-tokens' }
);
const DEVICE_TOKEN = `v1.${'a'.repeat(22)}.1.${'b'.repeat(43)}`;
const expiresAt = () => new Date(Date.now() + 300_000).toISOString();
const CHALLENGE = () => ({ mfa_token: 'chal', expires_at: expiresAt() });
const CODES = Array.from({ length: 10 }, (_, i) => `abcde-fgh${(i % 6) + 2}${(i % 6) + 2}`);
const CHOICE = () =>
	fake(
		CompanyChoiceDto,
		{
			company_choice_token: 'choice-token',
			expires_at: expiresAt(),
			companies: [fake(CompanyOptionDto, { company_name: 'A' }, { seed: 'mfa-actions-company' })]
		},
		{ seed: 'mfa-actions-choice' }
	);

const at = (cookies: Jar, fields?: Record<string, string>, url = 'http://x/signin/verify') => ({
	request: form(fields ?? {}),
	cookies,
	url: new URL(url),
	setHeaders: vi.fn()
});

describe('continueSignIn', () => {
	it('maps 200, company choice, mfa_required, mfa_enrolment_required, 423, 429, 503 service_busy, mfa_code_invalid and mfa_challenge_expired', async () => {
		const go = (resp: Response, cookies = jar()) =>
			continueSignIn({ cookies, url: new URL('http://x/signin') }, resp, {
				next: null
			});

		let cookies = jar({ lk_mfa: 'chal' });
		expect(await redirected(go(json(200, TOKENS), cookies))).toMatchObject({ location: '/home' });
		expect(cookies.store.get('lk_access')).toBe('a');
		expect(cookies.store.has('lk_mfa')).toBe(false);

		cookies = jar();
		expect(
			await redirected(go(goError(403, 'company_choice_required', CHOICE()), cookies))
		).toMatchObject({ location: '/choose-company' });
		expect(cookies.store.get('lk_company_choice')).toBe('choice-token');

		for (const [code, location] of [
			['mfa_required', '/signin/verify'],
			['mfa_enrolment_required', '/signin/setup']
		]) {
			cookies = jar();
			expect(await redirected(go(goError(403, code, CHALLENGE()), cookies))).toMatchObject({
				location
			});
			expect(cookies.store.get('lk_mfa')).toBe('chal');
			expect(cookies.store.has('lk_access')).toBe(false);
		}

		const wait = { 'retry-after': '30' };
		for (const [status, code, key] of [
			[423, 'account_locked', 'auth.errors.accountLocked'],
			[429, 'rate_limited', 'auth.errors.rateLimitedWait'],
			[503, 'service_busy', 'auth.errors.serviceBusyWait']
		] as const) {
			const r = asFail(await go(goError(status, code, {}, wait)));
			expect([r.status, r.data.formErrorKey, r.data.retryAfterSeconds]).toEqual([status, key, 30]);
		}

		const wrong = asFail(await go(goError(401, 'mfa_code_invalid', { attempts_left: 4 })));
		expect([wrong.status, wrong.data.attemptsLeft]).toEqual([400, 4]);

		cookies = jar({ lk_mfa: 'chal' });
		expect(await redirected(go(goError(401, 'mfa_challenge_expired'), cookies))).toMatchObject({
			location: '/signin'
		});
		expect(cookies.store.has('lk_mfa')).toBe(false);
		expect(cookies.store.get('lk_signin_notice')).toBe('mfa_expired');
	});
});

describe('signin with a second factor', () => {
	const signin = (cookies: Jar) =>
		run(signinActions.default, {
			...at(cookies, { email: 'u@x.co', password: 'pw' }, 'http://x/signin?next=%2Fleads')
		});

	it('signin: mfa_required parks the challenge and goes to verify', async () => {
		stubFetch(() => Promise.resolve(goError(403, 'mfa_required', CHALLENGE())));
		const cookies = jar();
		expect(await redirected(signin(cookies))).toMatchObject({
			status: 303,
			location: '/signin/verify?next=%2Fleads'
		});
		expect(cookies.store.get('lk_mfa')).toBe('chal');
		expect(cookies.store.has('lk_mfa_ref')).toBe(true);
	});

	it('signin: mfa_enrolment_required parks the challenge and goes to setup', async () => {
		stubFetch(() => Promise.resolve(goError(403, 'mfa_enrolment_required', CHALLENGE())));
		const cookies = jar();
		expect(await redirected(signin(cookies))).toMatchObject({
			location: '/signin/setup?next=%2Fleads'
		});
		expect(cookies.store.get('lk_mfa')).toBe('chal');
	});
});

describe('verify', () => {
	const verify = (cookies: Jar, code = '123456') =>
		run(verifyActions.default, at(cookies, { code }));
	const parked = () => jar({ lk_mfa: 'chal' });

	it('verify: right code establishes the session and clears the challenge', async () => {
		const f = stubFetch(() => Promise.resolve(json(200, TOKENS)));
		const cookies = parked();
		expect(await redirected(verify(cookies, ' 123 456 '))).toMatchObject({ location: '/home' });
		expect(JSON.parse(String(f.mock.calls[0][1].body))).toEqual({
			mfa_token: 'chal',
			code: '123456'
		});
		expect(cookies.store.get('lk_access')).toBe('a');
		expect(cookies.store.has('lk_mfa')).toBe(false);
	});

	it('sends the device token of the email that signed in', async () => {
		let sent: Headers | undefined;
		stubFetch(() => Promise.resolve(goError(403, 'mfa_required', CHALLENGE())));
		const cookies = jar();
		await redirected(run(signinActions.default, at(cookies, { email: 'u@x.co', password: 'pw' })));
		const hash = cookies.store.get('lk_mfa_ref')!.split('.')[0];
		cookies.store.set(deviceCookieName(hash), DEVICE_TOKEN);
		stubFetch((_url, init) => {
			sent = new Headers(init.headers);
			return Promise.resolve(json(200, TOKENS));
		});
		await redirected(verify(cookies));
		expect(sent?.get('x-device-token')).toBe(DEVICE_TOKEN);
	});

	it('refuses a code of neither shape without calling Go', async () => {
		const f = stubFetch(() => Promise.resolve(json(200, TOKENS)));
		const r = asFail(await verify(parked(), '12'));
		expect(r.status).toBe(422);
		expect(f).not.toHaveBeenCalled();
		expect(JSON.stringify(r.data)).not.toContain('"12"');
	});

	it('verify: wrong code shows attempts left', async () => {
		stubFetch(() => Promise.resolve(goError(401, 'mfa_code_invalid', { attempts_left: 3 })));
		const r = asFail(await verify(parked()));
		expect([r.status, r.data.attemptsLeft]).toEqual([400, 3]);
		expect(r.data.formErrorKey).toBe('errors.code.mfa_code_invalid');
	});

	it('verify: a locked account shows the countdown', async () => {
		stubFetch(() => Promise.resolve(goError(423, 'account_locked', {}, { 'retry-after': '90' })));
		const r = asFail(await verify(parked()));
		expect([r.status, r.data.retryAfterSeconds]).toEqual([423, 90]);
	});

	it('verify: must-change lands on /must-change-password', async () => {
		stubFetch(() => Promise.resolve(json(200, { ...TOKENS, must_change_password: true })));
		expect(await redirected(verify(parked()))).toMatchObject({
			location: '/must-change-password'
		});
	});

	it('verify: expired challenge sets the sign-in notice', async () => {
		stubFetch(() => Promise.resolve(goError(401, 'mfa_challenge_expired')));
		const cookies = parked();
		expect(await redirected(verify(cookies))).toMatchObject({ location: '/signin' });
		expect(cookies.store.get('lk_signin_notice')).toBe('mfa_expired');
		expect(cookies.store.has('lk_mfa')).toBe(false);
	});

	it('verify: no challenge goes back to sign-in', async () => {
		const f = stubFetch(() => Promise.resolve(json(200, TOKENS)));
		expect(
			await redirected(Promise.resolve().then(() => run(verifyLoad, at(jar()))))
		).toMatchObject({ location: '/signin' });
		expect(await redirected(verify(jar()))).toMatchObject({ location: '/signin' });
		expect(f).not.toHaveBeenCalled();
	});
});

describe('setup', () => {
	const parked = () => jar({ lk_mfa: 'chal' });
	const confirm = (cookies: Jar) =>
		run(setupActions.confirm, at(cookies, { code: '123456' }, 'http://x/signin/setup'));
	const confirmed = (body: object) =>
		stubFetch(() => Promise.resolve(json(200, { recovery_codes: CODES, ...body })));

	it('setup load: same challenge twice → same secret and no-store', async () => {
		const go = stubFetch(() =>
			Promise.resolve(
				json(200, fake(MfaSecretResponse, { secret: 'JBSWY3DP', otpauth_uri: 'otpauth://totp/x' }))
			)
		);
		const cookies = parked();
		const first = at(cookies);
		const a = await run(setupLoad, first);
		const b = await run(setupLoad, at(cookies));
		// the load is repeatable only because it sends Go nothing but the challenge: Go keys the one pending factor on it
		expect(go.mock.calls.map(([url, init]) => [new URL(url).pathname, init.body])).toEqual(
			Array(2).fill(['/api/v1/auth/login/mfa/enrolment', JSON.stringify({ mfa_token: 'chal' })])
		);
		expect(a).toEqual(b);
		expect(a).toEqual({ state: 'enrol', secret: 'JBSWY3DP', otpauthUri: 'otpauth://totp/x' });
		expect(first.setHeaders).toHaveBeenCalledWith({ 'cache-control': 'no-store' });
	});

	it('setup confirmation: a session is consumed server-side and the action data is exactly { recoveryCodes, next }', async () => {
		confirmed({ session: TOKENS });
		const cookies = parked();
		expect(await confirm(cookies)).toEqual({ recoveryCodes: CODES, next: '/home' });
		expect(cookies.store.get('lk_access')).toBe('a');
	});

	it('setup confirmation: company choice → codes and next /choose-company, company-choice cookie set', async () => {
		confirmed({ company_choice: CHOICE() });
		const cookies = parked();
		expect(await confirm(cookies)).toEqual({ recoveryCodes: CODES, next: '/choose-company' });
		expect(cookies.store.get('lk_company_choice')).toBe('choice-token');
		expect(cookies.store.has('lk_access')).toBe(false);
	});

	it('setup confirmation: must change → next /must-change-password', async () => {
		confirmed({ session: { ...TOKENS, must_change_password: true } });
		expect(await confirm(parked())).toEqual({
			recoveryCodes: CODES,
			next: '/must-change-password'
		});
	});

	it('setup confirmation: the action data never carries a token', async () => {
		confirmed({ session: { ...TOKENS, device_token: 'dt-secret' } });
		const text = JSON.stringify(await confirm(parked()));
		for (const secret of ['"a"', '"r"', 'dt-secret', 'token', 'chal']) {
			expect(text).not.toContain(secret);
		}
	});

	it('setup confirmation: reload does not show the codes again', async () => {
		confirmed({ session: TOKENS });
		const cookies = parked();
		await confirm(cookies);
		const f = stubFetch(() => Promise.resolve(json(200, {})));
		expect(await run(setupLoad, at(cookies))).toEqual({ state: 'done', next: '/home' });
		expect(f).not.toHaveBeenCalled();
	});

	it('clearAuthCookies deletes lk_mfa', () => {
		const cookies = parked();
		clearAuthCookies(cookies);
		expect(cookies.delete).toHaveBeenCalledWith('lk_mfa', { path: '/signin' });
	});
});
