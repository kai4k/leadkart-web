/**
 * A spec file's session, minted OUTSIDE Playwright: one plain HTTP sign-in at the app's own sign-in form action (the
 * form body, with the `Origin` Kit's CSRF check reads and the test's client address), its `Set-Cookie` answer turned
 * into the storage state the file's contexts start from.
 *
 * Why not the real form: Playwright records every action of a traced context with its values (a `fill` keeps what
 * was typed) and every network body, and a failed file keeps that trace under `test-results/live`. A sign-in typed
 * into a page would leave the Super Admin's real password (apps, scope) or a staff person's in it. Nothing here is
 * traced. The one sign-in still typed into the form is auth.live.spec.ts's, which tests that form, as its staff person.
 *
 * A person with a second factor is sent on to `/signin/verify`: the next code is posted there with the cookies the
 * first answer set; that session is then stepped up at the BFF, so it passes Go's gate on scoped calls.
 *
 * No Playwright import (a unit test pins that: tests/unit/live/mint.test.ts). A refusal names the status, never a body
 * or the password.
 */

import { mfaSecretFor } from './enrolment.ts';
import { nextTotp } from './totp.ts';

/** One cookie of a Playwright storage state. */
export interface StoredCookie {
	name: string;
	value: string;
	domain: string;
	path: string;
	/** Seconds since the epoch; -1 for a session cookie. */
	expires: number;
	httpOnly: boolean;
	secure: boolean;
	sameSite: 'Strict' | 'Lax' | 'None';
}

/** A Playwright storage state (`browser.newContext({ storageState })`). */
export interface StorageState {
	cookies: StoredCookie[];
	origins: [];
}

const SIGN_IN_WAIT_MS = 20_000;

const SAME_SITE: Readonly<Record<string, StoredCookie['sameSite']>> = {
	strict: 'Strict',
	lax: 'Lax',
	none: 'None'
};

/**
 * The cookies a response sets, as storage-state cookies for `host` (a cookie with no Domain is the host's). A cookie
 * the answer deletes (Max-Age of 0 or less, an Expires already past) is left out.
 */
export function cookiesFromSetCookie(
	lines: readonly string[],
	host: string,
	now: number = Date.now()
): StoredCookie[] {
	const out: StoredCookie[] = [];
	for (const line of lines) {
		const [pair = '', ...attributes] = line.split(';');
		const eq = pair.indexOf('=');
		if (eq <= 0) continue;
		const cookie: StoredCookie = {
			name: pair.slice(0, eq).trim(),
			value: pair.slice(eq + 1).trim(),
			domain: host,
			path: '/',
			expires: -1,
			httpOnly: false,
			secure: false,
			sameSite: 'Lax'
		};
		let maxAge: number | undefined;
		let expiresAt: number | undefined;
		for (const attribute of attributes) {
			const [rawKey = '', ...rest] = attribute.split('=');
			const key = rawKey.trim().toLowerCase();
			const value = rest.join('=').trim();
			if (key === 'domain' && value) cookie.domain = value.replace(/^\./, '');
			else if (key === 'path' && value) cookie.path = value;
			else if (key === 'max-age') maxAge = Number(value);
			else if (key === 'expires') expiresAt = Date.parse(value);
			else if (key === 'httponly') cookie.httpOnly = true;
			else if (key === 'secure') cookie.secure = true;
			else if (key === 'samesite') cookie.sameSite = SAME_SITE[value.toLowerCase()] ?? 'Lax';
		}
		// Max-Age wins over Expires (RFC 6265 section 5.3)
		const until =
			maxAge !== undefined && Number.isFinite(maxAge)
				? now + maxAge * 1000
				: expiresAt !== undefined && !Number.isNaN(expiresAt)
					? expiresAt
					: undefined;
		if (until !== undefined) {
			if (until <= now) continue; // the answer deletes it
			cookie.expires = Math.floor(until / 1000);
		}
		out.push(cookie);
	}
	return out;
}

/**
 * Sign `credentials` in at the app at `baseURL` (its `/signin` form action, as a browser without JavaScript posts it)
 * and answer the session as storage state. `headers` are the test's own (its client address). Throws unless the app
 * answered the signed-in redirect with a session: a refusal, a rate limit, or a forced password change.
 */
export async function mintSession(
	baseURL: string,
	credentials: { email: string; password: string },
	headers: Readonly<Record<string, string>>,
	send: typeof fetch = fetch,
	code: (email: string) => Promise<string> = (email) => nextTotp(mfaSecretFor(email))
): Promise<StorageState> {
	const origin = new URL(baseURL).origin;
	const post = async (to: string, form: Record<string, string>, cookie?: string) => {
		const answer = await send(`${origin}${to}`, {
			method: 'POST',
			headers: {
				...headers,
				'content-type': 'application/x-www-form-urlencoded',
				accept: 'text/html',
				origin,
				...(cookie ? { cookie } : {})
			},
			body: new URLSearchParams(form).toString(),
			redirect: 'manual',
			signal: AbortSignal.timeout(SIGN_IN_WAIT_MS)
		});
		await answer.body?.cancel().catch(() => undefined);
		const location = answer.headers.get('location') ?? '';
		return {
			response: answer,
			path: location === '' ? '' : new URL(location, origin).pathname
		};
	};
	const host = new URL(origin).hostname;
	let { response, path } = await post('/signin', {
		email: credentials.email,
		password: credentials.password
	});
	const carried: StoredCookie[] = [];
	let secondFactor = false;
	if (response.status === 303 && path === '/signin/verify') {
		secondFactor = true;
		carried.push(...cookiesFromSetCookie(response.headers.getSetCookie(), host));
		const cookie = carried.map((c) => `${c.name}=${c.value}`).join('; ');
		const verify = async () =>
			post('/signin/verify', { code: await code(credentials.email) }, cookie);
		({ response, path } = await verify());
		// 400: a step another process of the run already used; the next one is fresh
		if (response.status === 400) ({ response, path } = await verify());
	}
	/** `POST /api/auth/step-up`: the same session's cookies with the stepped-up access token. */
	const steppedUp = async (cookies: StoredCookie[]): Promise<StoredCookie[]> => {
		const csrf = cookies.find((c) => /(^|-)lk_csrf$/.test(c.name))?.value ?? '';
		const ask = async () =>
			send(`${origin}/api/auth/step-up`, {
				method: 'POST',
				headers: {
					...headers,
					'content-type': 'application/json',
					origin,
					cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; '),
					'x-csrf-token': csrf
				},
				body: JSON.stringify({ code: await code(credentials.email) }),
				signal: AbortSignal.timeout(SIGN_IN_WAIT_MS)
			});
		let answer = await ask();
		// 403: a step another process of the run already used; the next one is fresh
		if (answer.status === 403) answer = await ask();
		await answer.body?.cancel().catch(() => undefined);
		if (answer.status !== 204)
			throw new Error(`the step-up of ${credentials.email} answered ${answer.status}`);
		const renewed = cookiesFromSetCookie(answer.headers.getSetCookie(), host);
		return [...cookies.filter((c) => !renewed.some((r) => r.name === c.name)), ...renewed];
	};
	const mustChange = path.startsWith('/must-change-password');
	if (response.status !== 303 || path.startsWith('/signin') || mustChange) {
		const where = path ? ` to ${path}` : '';
		const why = mustChange ? ': it must change its password first' : '';
		throw new Error(
			`the sign-in of ${credentials.email} answered ${response.status}${where}${why}`
		);
	}
	const set = cookiesFromSetCookie(response.headers.getSetCookie(), host);
	// the device cookie of the first answer stays with the browser; the challenge's own cookies are over
	const kept = carried.filter(
		(c) => !/(^|-)lk_mfa/.test(c.name) && !set.some((s) => s.name === c.name)
	);
	const cookies = [...kept, ...set];
	if (!cookies.some((c) => /(^|-)lk_access$/.test(c.name)))
		throw new Error(
			`the sign-in of ${credentials.email} answered ${response.status} but set no session cookie`
		);
	return { cookies: secondFactor ? await steppedUp(cookies) : cookies, origins: [] };
}
