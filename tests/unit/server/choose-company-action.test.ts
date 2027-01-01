import type { z } from 'zod';
import type { Cookies } from '@sveltejs/kit';
/**
 * The company picker (ADR 0079, BFF_API_CHANGES 5m parts 2 and 3): after a right password of a person Active in more
 * than one company, and as "Switch company" from a session. The choice token is Go's, opaque, single-use, and lives
 * only in the httpOnly `lk_company_choice` cookie scoped to the picker; the session cookies are written only from
 * Go's login answer (`establishSession`), exactly as after a sign-in.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../../../src/hooks.server.ts';
import { actions, load } from '../../../src/routes/(auth)/choose-company/+page.server.ts';
import {
	CompanyChoiceListResponse,
	CompanyOptionDto,
	LoginResponse
} from '#lib/api/generated/contract/auth.ts';
import { CapabilitiesDto } from '#lib/api/generated/contract/capabilities.ts';
import { fake } from '../../support/fake/vitest.ts';
import { cookiesFrom, eventFrom } from '../../support/server-event-fakes.ts';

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

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const ACME = fake(CompanyOptionDto, { membership_id: A, company_name: 'Acme Pharma' });
const BETA = fake(CompanyOptionDto, { membership_id: B, company_name: 'Beta Labs' });

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': 'application/json', ...headers }
	});
const goError = (status: number, error: string, extra: Record<string, unknown> = {}) =>
	json(status, { type: 'x', title: 't', status, error, ...extra });

type SetCall = [string, string, Record<string, unknown>];
function jar(values: Record<string, string> = {}) {
	const store = new Map(Object.entries(values));
	return cookiesFrom({
		store,
		get: (n: string) => store.get(n),
		set: vi.fn((n: string, v: string, _o: Parameters<Cookies['set']>[2]) => void store.set(n, v)),
		delete: vi.fn((n: string, _o: Parameters<Cookies['delete']>[1]) => void store.delete(n))
	});
}
const setOf = (cookies: ReturnType<typeof jar>, name: string) =>
	(cookies.set.mock.calls as SetCall[]).find(([n]) => n === name);
const deleted = (cookies: ReturnType<typeof jar>, name: string) =>
	cookies.delete.mock.calls.some(([n]) => n === name);

/** Go, by path: each answer once per call; anything unlisted is a test bug. */
function go(answers: Record<string, () => Response>) {
	const fn = vi.fn((url: string, _init: RequestInit) => {
		const path = url.split('/api')[1];
		const answer = answers[path];
		if (!answer) throw new Error(`unexpected Go call ${path}`);
		return Promise.resolve(answer());
	});
	vi.stubGlobal('fetch', fn);
	return fn;
}
const callsTo = (fn: ReturnType<typeof go>, path: string) =>
	fn.mock.calls.filter(([url]) => url.endsWith(path));
const bodyOf = (call: [string, RequestInit]) =>
	JSON.parse(String(call[1].body)) as Record<string, unknown>;

const choose = (membershipId: string) =>
	new Request('http://x/choose-company', {
		method: 'POST',
		body: new URLSearchParams({ membership_id: membershipId })
	});
type Fail = { status: number; data: Record<string, unknown> };
const runLoad = (cookies: ReturnType<typeof jar>, url = 'http://x/choose-company') =>
	load(
		eventFrom({
			cookies,
			url: new URL(url),
			locals: {}
		})
	);
const runAction = (cookies: ReturnType<typeof jar>, id: string, url = 'http://x/choose-company') =>
	actions.default(
		eventFrom({
			cookies,
			request: choose(id),
			url: new URL(url),
			locals: {}
		})
	);
async function thrown(p: unknown) {
	try {
		await p;
	} catch (e) {
		return e as { status: number; location?: string };
	}
	throw new Error('expected a redirect or an error');
}

const PARKED = { lk_company_choice: 'choice-tok' };
const SIGNED_IN = { lk_access: 'acc-old', lk_refresh: 'ref-old', lk_csrf: 'c' };
const tokens = (mustChange = false) =>
	fake(LoginResponse, {
		access_token: 'acc-new',
		refresh_token: 'ref-new',
		must_change_password: mustChange
	});

describe('sign-in mode: the parked choice', () => {
	it('the picker lists Go’s companies for the parked token', async () => {
		const f = go({
			'/v1/auth/login/companies': () =>
				json(200, fake(CompanyChoiceListResponse, { companies: [ACME, BETA] }))
		});
		const data = await runLoad(jar(PARKED));
		expect(data).toEqual({
			mode: 'signin',
			current: null,
			companies: [
				{ membership_id: A, company_name: 'Acme Pharma' },
				{ membership_id: B, company_name: 'Beta Labs' }
			]
		});
		expect(f).toHaveBeenCalledTimes(1);
		expect(bodyOf(f.mock.calls[0])).toEqual({ company_choice_token: 'choice-tok' });
	});

	it('an expired choice goes back to sign-in with its notice', async () => {
		go({ '/v1/auth/login/companies': () => goError(401, 'company_choice_expired') });
		const cookies = jar(PARKED);
		const r = await thrown(runLoad(cookies, 'http://x/choose-company?next=%2Fleads'));
		expect([r.status, r.location]).toEqual([303, '/signin?next=%2Fleads']);
		expect(cookies.delete).toHaveBeenCalledWith('lk_company_choice', { path: '/choose-company' });
		expect(setOf(cookies, 'lk_signin_notice')?.[1]).toBe('company_choice_expired');
	});

	it('choosing opens the session and forgets the token', async () => {
		const f = go({ '/v1/auth/login/company': () => json(200, tokens()) });
		const cookies = jar(PARKED);
		const r = await thrown(runAction(cookies, B, 'http://x/choose-company?next=%2Fleads'));
		expect([r.status, r.location]).toEqual([303, '/leads']);
		expect(bodyOf(f.mock.calls[0])).toEqual({
			company_choice_token: 'choice-tok',
			membership_id: B
		});
		expect(setOf(cookies, 'lk_access')?.[1]).toBe('acc-new');
		expect(setOf(cookies, 'lk_refresh')?.[1]).toBe('ref-new');
		expect(cookies.delete).toHaveBeenCalledWith('lk_company_choice', { path: '/choose-company' });
	});

	it('a temporary password still goes to must-change', async () => {
		go({ '/v1/auth/login/company': () => json(200, tokens(true)) });
		const r = await thrown(runAction(jar(PARKED), A));
		expect([r.status, r.location]).toEqual([303, '/must-change-password']);
	});

	it('the choice expiring between the list and the click is said on sign-in', async () => {
		go({ '/v1/auth/login/company': () => goError(401, 'company_choice_expired') });
		const cookies = jar(PARKED);
		const r = await thrown(runAction(cookies, A));
		expect([r.status, r.location]).toEqual([303, '/signin']);
		expect(deleted(cookies, 'lk_company_choice')).toBe(true);
		expect(setOf(cookies, 'lk_signin_notice')?.[1]).toBe('company_choice_expired');
		expect(setOf(cookies, 'lk_access')).toBeUndefined();
	});

	it('a suspended company is said on the form', async () => {
		go({ '/v1/auth/login/company': () => goError(403, 'tenant_suspended') });
		const cookies = jar(PARKED);
		const r = (await runAction(cookies, A)) as Fail;
		expect([r.status, r.data.formErrorKey]).toEqual([403, 'auth.errors.tenantSuspended']);
		// the token stays: another company can still be chosen
		expect(deleted(cookies, 'lk_company_choice')).toBe(false);
		expect(setOf(cookies, 'lk_access')).toBeUndefined();
	});

	it('a company that was not offered (or is gone) is said on the form', async () => {
		go({
			'/v1/auth/login/company': () =>
				goError(422, 'validation_failed', { errors: { membership_id: ['not_offered'] } })
		});
		const r = (await runAction(jar(PARKED), A)) as Fail;
		expect([r.status, r.data.formErrorKey]).toEqual([422, 'auth.errors.companyNotAvailable']);
	});

	it('too many choices counts the wait down, like sign-in', async () => {
		go({
			'/v1/auth/login/company': () =>
				json(
					429,
					{ type: 'x', title: 't', status: 429, error: 'rate_limited' },
					{ 'retry-after': '12' }
				)
		});
		const r = (await runAction(jar(PARKED), A)) as Fail;
		expect([r.status, r.data.formErrorKey, r.data.retryAfterSeconds]).toEqual([
			429,
			'auth.errors.rateLimitedWait',
			12
		]);
	});

	it('a membership id that is not a uuid never reaches Go', async () => {
		const f = go({});
		const r = (await runAction(jar(PARKED), 'not-a-uuid')) as Fail;
		expect([r.status, r.data.formErrorKey]).toEqual([422, 'auth.errors.companyNotAvailable']);
		expect(f).not.toHaveBeenCalled();
	});

	it('an outage keeps the picker', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(() => Promise.reject(new TypeError('fetch failed')))
		);
		const r = (await runAction(jar(PARKED), A)) as Fail;
		expect([r.status, r.data.formErrorKey]).toEqual([502, 'auth.errors.upstreamUnavailable']);
	});
});

describe('switch mode: a signed-in person opens another company', () => {
	const caps = (companies: NonNullable<z.input<typeof CapabilitiesDto>['companies']>) =>
		json(200, fake(CapabilitiesDto, { membership_id: A, companies }));

	it('switch mode lists capabilities.companies and posts to company-switches', async () => {
		const f = go({
			'/v1/auth/me/capabilities': () => caps([ACME, BETA]),
			'/v1/auth/company-switches': () => json(200, tokens())
		});
		const cookies = jar({ ...SIGNED_IN, lk_op_tenant: 'scope' });
		expect(await runLoad(cookies)).toEqual({
			mode: 'switch',
			current: A,
			companies: [
				{ membership_id: A, company_name: 'Acme Pharma' },
				{ membership_id: B, company_name: 'Beta Labs' }
			]
		});
		const r = await thrown(runAction(cookies, B));
		expect([r.status, r.location]).toEqual([303, '/home']);
		const [call] = callsTo(f, '/v1/auth/company-switches');
		expect(bodyOf(call)).toEqual({ membership_id: B });
		expect((call[1].headers as Record<string, string>).authorization).toBe('Bearer acc-old');
		// never scoped: the switch is about the caller, whatever company an operator is looking at
		expect((call[1].headers as Record<string, string>)['x-tenant-id']).toBeUndefined();
		expect(setOf(cookies, 'lk_access')?.[1]).toBe('acc-new');
		expect(setOf(cookies, 'lk_refresh')?.[1]).toBe('ref-new');
		// establishSession: the operator scope ends with the old session
		expect(deleted(cookies, 'lk_op_tenant')).toBe(true);
	});

	it('switch mode with one company goes home', async () => {
		go({ '/v1/auth/me/capabilities': () => caps([ACME]) });
		const r = await thrown(runLoad(jar(SIGNED_IN)));
		expect([r.status, r.location]).toEqual([303, '/home']);
	});

	it('nobody signed in and no choice parked: sign in first', async () => {
		const f = go({});
		const r = await thrown(runLoad(jar()));
		expect([r.status, r.location]).toEqual([303, '/signin']);
		const a = await thrown(runAction(jar(), A));
		expect([a.status, a.location]).toEqual([303, '/signin']);
		expect(f).not.toHaveBeenCalled();
	});

	it('the company the session is already in is said on the form, nothing changes', async () => {
		go({
			'/v1/auth/company-switches': () =>
				goError(422, 'validation_failed', { errors: { membership_id: ['already_current'] } })
		});
		const cookies = jar(SIGNED_IN);
		const r = (await runAction(cookies, A)) as Fail;
		expect([r.status, r.data.formErrorKey]).toEqual([422, 'auth.errors.companyAlreadyCurrent']);
		expect(cookies.set).not.toHaveBeenCalled();
	});

	it('a membership that is not yours (left, switched off, or one this sign-in did not prove) is said as not available', async () => {
		go({
			'/v1/auth/company-switches': () =>
				goError(422, 'validation_failed', { errors: { membership_id: ['not_yours'] } })
		});
		const r = (await runAction(jar(SIGNED_IN), B)) as Fail;
		expect([r.status, r.data.formErrorKey]).toEqual([422, 'auth.errors.companyNotAvailable']);
	});

	it('a stale session (401 stale_token, its refresh refused) ends it and goes to sign-in', async () => {
		const f = go({
			'/v1/auth/company-switches': () =>
				json(
					401,
					{ type: 'x', title: 't', status: 401, error: 'stale_token' },
					{ 'www-authenticate': 'Bearer realm="leadkart"' }
				),
			'/v1/auth/refresh': () =>
				json(401, {
					type: 'x',
					title: 't',
					status: 401,
					error: 'refresh_rejected',
					reason: 'session_replaced'
				})
		});
		const cookies = jar(SIGNED_IN);
		const r = await thrown(runAction(cookies, B));
		expect([r.status, r.location]).toEqual([303, '/signin']);
		// one refresh, never a loop: the switch is not replayed after a refused refresh
		expect(callsTo(f, '/v1/auth/refresh')).toHaveLength(1);
		expect(callsTo(f, '/v1/auth/company-switches')).toHaveLength(1);
		expect(deleted(cookies, 'lk_access')).toBe(true);
	});

	it('a 401 that survives the one refresh ends the session too (no second refresh)', async () => {
		const f = go({
			'/v1/auth/company-switches': () =>
				json(
					401,
					{ type: 'x', title: 't', status: 401, error: 'stale_token' },
					{ 'www-authenticate': 'Bearer realm="leadkart"' }
				),
			'/v1/auth/refresh': () => json(200, { access_token: 'acc-r', refresh_token: 'ref-r' })
		});
		const cookies = jar({ ...SIGNED_IN, lk_refresh: 'ref-survives' });
		const r = await thrown(runAction(cookies, B));
		expect([r.status, r.location]).toEqual([303, '/signin']);
		expect(callsTo(f, '/v1/auth/refresh')).toHaveLength(1);
		expect(callsTo(f, '/v1/auth/company-switches')).toHaveLength(2);
		expect(deleted(cookies, 'lk_access')).toBe(true);
		expect(setOf(cookies, 'lk_signin_notice')?.[1]).toBe('session_expired');
	});

	it('impersonation is refused on the form in its own words (403 impersonation_not_allowed)', async () => {
		go({ '/v1/auth/company-switches': () => goError(403, 'impersonation_not_allowed') });
		const r = (await runAction(jar(SIGNED_IN), B)) as Fail;
		expect([r.status, r.data.formErrorKey]).toEqual([403, 'errors.code.impersonation_not_allowed']);
	});
});

describe('the hook and the picker', () => {
	const through = async (cookies: ReturnType<typeof jar>, pathname: string) => {
		const event = {
			cookies,
			url: new URL(`http://x${pathname}`),
			route: { id: '/(auth)/choose-company' as const },
			request: new Request(`http://x${pathname}`),
			locals: {} as Partial<App.Locals>,
			isDataRequest: false,
			isRemoteRequest: false
		};
		await handle({
			event: eventFrom(event),
			resolve: () => Promise.resolve(new Response('page'))
		});
		return event;
	};

	it('a stale refresh cookie does not break the picker in sign-in mode', async () => {
		const f = go({});
		const cookies = jar({ ...PARKED, lk_refresh: 'stale-from-an-old-session' });
		const event = await through(cookies, '/choose-company');
		// no silent refresh: a refused one would end "the session" and drop the parked choice with it
		expect(f).not.toHaveBeenCalled();
		expect(event.locals.refreshOutcome).toBeUndefined();
		expect(cookies.get('lk_company_choice')).toBe('choice-tok');
	});

	it('switch mode is served like any signed-in page: an expired access cookie is renewed first', async () => {
		const f = go({
			'/v1/auth/refresh': () =>
				json(200, { access_token: 'acc-hook', refresh_token: 'ref-hook-next' })
		});
		const cookies = jar({ lk_refresh: 'ref-switch', lk_csrf: 'c' });
		const event = await through(cookies, '/choose-company');
		expect(callsTo(f, '/v1/auth/refresh')).toHaveLength(1);
		expect(event.locals.refreshOutcome).toBe('renewed');
	});
});
