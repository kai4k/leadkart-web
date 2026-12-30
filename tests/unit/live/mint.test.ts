import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { cookiesFromSetCookie, mintSession } from '../../live/mint.ts';
import { FILE_PERSON } from '../../live/people.ts';
import { liveSpecFiles } from '../../live/live-session-paths.ts';

/**
 * A live spec file's session is minted OUTSIDE Playwright: a plain HTTP sign-in at the app's own sign-in action, its
 * cookies written as the file's storage state. Playwright records every action of a traced context with its values
 * (a `fill` keeps what was typed) and its network bodies, and a failed file keeps that trace: a sign-in typed into a
 * page would put the Super Admin's real password, or a staff person's, in `test-results`.
 */

const BASE = 'http://localhost:4175';
const CREDENTIALS = {
	email: 'live-20261129101500-staff-roles@leadkart.local',
	password: 'Lk!9-secret'
};
const CLIENT = { 'x-forwarded-for': '10.1.0.7' };

const signedIn = (location = '/home', cookies: string[] = SESSION_COOKIES) => {
	const headers = new Headers({ location });
	for (const c of cookies) headers.append('set-cookie', c);
	return vi.fn(() => Promise.resolve(new Response(null, { status: 303, headers })));
};
const SESSION_COOKIES = [
	'lk_access=acc.ess.tok; Path=/; Max-Age=600; HttpOnly; SameSite=Strict',
	'lk_refresh=ref; Path=/; Max-Age=2592000; HttpOnly; SameSite=Strict',
	'lk_csrf=c5rf; Path=/; Max-Age=2592000; SameSite=Strict',
	// what the action clears: the scope and the sign-in notice
	'lk_op_tenant=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict',
	'lk_signin_notice=; Path=/signin; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax'
];

describe('mintSession', () => {
	it('steps a staff session up at the BFF and keeps the new access token', async () => {
		const answer = (status: number, cookies: string[], location?: string) => {
			const headers = new Headers(location ? { location } : {});
			for (const c of cookies) headers.append('set-cookie', c);
			return new Response(null, { status, headers });
		};
		const send = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				answer(303, ['lk_mfa=challenge; Path=/; Max-Age=600'], '/signin/verify')
			)
			.mockResolvedValueOnce(answer(303, SESSION_COOKIES, '/home'))
			.mockResolvedValueOnce(answer(403, []))
			.mockResolvedValueOnce(answer(204, ['lk_access=stepped.up.tok; Path=/; Max-Age=600']));
		const codes = ['111111', '222222', '333333'];
		const state = await mintSession(BASE, CREDENTIALS, CLIENT, send, () =>
			Promise.resolve(codes.shift()!)
		);
		const [url, init] = send.mock.calls[3]!;
		expect(url).toBe(`${BASE}/api/auth/step-up`);
		expect(init?.body).toBe(JSON.stringify({ code: '333333' }));
		expect(init?.headers).toMatchObject({ 'x-csrf-token': 'c5rf', origin: BASE });
		expect(state.cookies.find((c) => c.name === 'lk_access')?.value).toBe('stepped.up.tok');
		expect(state.cookies.map((c) => c.name)).toContain('lk_refresh');
	});

	it("posts the sign-in form to the app's own action, with the Origin Kit checks and the test's client address", async () => {
		const send = signedIn();
		await mintSession(BASE, CREDENTIALS, CLIENT, send as unknown as typeof fetch);
		const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe(`${BASE}/signin`);
		expect(init.method).toBe('POST');
		expect(init.redirect).toBe('manual');
		expect(init.headers).toMatchObject({
			'content-type': 'application/x-www-form-urlencoded',
			origin: BASE,
			'x-forwarded-for': '10.1.0.7'
		});
		expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toEqual(CREDENTIALS);
	});

	it("is the session's cookies as Playwright storage state, without the ones the answer cleared", async () => {
		const now = Date.now();
		const state = await mintSession(
			BASE,
			CREDENTIALS,
			CLIENT,
			signedIn() as unknown as typeof fetch
		);
		expect(state.origins).toEqual([]);
		expect(state.cookies.map((c) => c.name)).toEqual(['lk_access', 'lk_refresh', 'lk_csrf']);
		const access = state.cookies[0]!;
		expect(access).toMatchObject({
			value: 'acc.ess.tok',
			domain: 'localhost',
			path: '/',
			httpOnly: true,
			secure: false,
			sameSite: 'Strict'
		});
		expect(access.expires).toBeGreaterThanOrEqual(Math.floor(now / 1000) + 599);
		expect(state.cookies[2]!.httpOnly).toBe(false);
	});

	it.each([
		['a refused sign-in (the form page again)', 401, null],
		['a rate limit', 429, null],
		['a forced password change', 303, '/must-change-password'],
		['a bounce back to sign-in', 303, '/signin']
	])('%s fails, naming the status and never the password', async (_what, status, location) => {
		const send = vi.fn(() =>
			Promise.resolve(
				new Response(status === 303 ? null : '<html>', {
					status,
					headers: location ? { location } : {}
				})
			)
		);
		const err = await mintSession(BASE, CREDENTIALS, CLIENT, send as unknown as typeof fetch).catch(
			(e: unknown) => e as Error
		);
		expect(err).toBeInstanceOf(Error);
		expect((err as Error).message).toContain(String(status));
		expect((err as Error).message).not.toContain(CREDENTIALS.password);
	});

	it('a sign-in that sets no access cookie fails', async () => {
		const send = signedIn('/home', ['lk_csrf=x; Path=/']);
		await expect(
			mintSession(BASE, CREDENTIALS, CLIENT, send as unknown as typeof fetch)
		).rejects.toThrow(/no session cookie/);
	});
});

describe('cookiesFromSetCookie', () => {
	it('keeps a value with "=" in it, the Domain and Secure it was given, and a session cookie as -1', () => {
		const [c] = cookiesFromSetCookie(
			['__Host-lk_access=a=b==; Domain=.example.test; Path=/x; Secure; SameSite=None'],
			'localhost'
		);
		expect(c).toEqual({
			name: '__Host-lk_access',
			value: 'a=b==',
			domain: 'example.test',
			path: '/x',
			expires: -1,
			httpOnly: false,
			secure: true,
			sameSite: 'None'
		});
	});

	it('reads Expires when there is no Max-Age, and SameSite defaults to Lax', () => {
		const now = Date.UTC(2026, 10, 29, 10, 0, 0);
		const [c] = cookiesFromSetCookie(
			['a=1; Expires=Sun, 29 Nov 2026 11:00:00 GMT'],
			'localhost',
			now
		);
		expect(c).toMatchObject({ expires: now / 1000 + 3600, sameSite: 'Lax', path: '/' });
	});
});

/** The live files, read as text: the rule is about what they call, which no run of them could show. */
const live = (file: string) => readFileSync(join(process.cwd(), 'tests/live', file), 'utf8');

describe('no password reaches a trace', () => {
	it('the session minting imports nothing of Playwright (no page, no traced request context)', () => {
		expect(live('mint.ts')).not.toMatch(/@playwright\/test|playwright-core/);
	});

	it("a spec file's own session is minted, never signed in through a page", () => {
		const helpers = live('live-spec-actions.ts');
		const bodyOf = (signature: string) => {
			const start = helpers.indexOf(signature);
			expect(start, signature).toBeGreaterThan(-1);
			return helpers.slice(start, helpers.indexOf('\n}\n', start));
		};
		// the file's sign-in, and the re-sign-in a file makes after a test signed its person in elsewhere (one device
		// at a time), are the same plain HTTP mint
		const own = bodyOf('export function ownSessionFor(');
		const mint = bodyOf('export async function mintOwnSession(');
		expect(own).toContain('mintOwnSession(');
		expect(mint).toContain('mintSession(');
		for (const body of [own, mint])
			for (const traced of [
				'newPage',
				'newContext',
				'inOwnContext',
				'signIn(',
				'.fill(',
				'request.'
			])
				expect(body).not.toContain(traced);
	});

	// the form is what auth.live.spec.ts tests, so it types its person's password: a staff person, never the Super Admin
	it("only auth.live.spec.ts types a file person's password into the form, and its person is staff", () => {
		const typesFilePassword = (text: string) =>
			/(fileCredentials|liveCredentials)\(/.test(text) && /\bsignIn\(/.test(text);
		const files = [...liveSpecFiles(), 'flows.ts'];
		expect(files.filter((f) => typesFilePassword(live(f)))).toEqual(['auth.live.spec.ts']);
		expect(FILE_PERSON.auth).not.toBe('superadmin');
	});
});
