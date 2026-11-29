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
 * No Playwright import (a unit test pins that: tests/unit/live/mint.test.ts). A refusal names the status, never a body
 * or the password.
 */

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
	send: typeof fetch = fetch
): Promise<StorageState> {
	const origin = new URL(baseURL).origin;
	const response = await send(`${origin}/signin`, {
		method: 'POST',
		headers: {
			...headers,
			'content-type': 'application/x-www-form-urlencoded',
			accept: 'text/html',
			origin
		},
		body: new URLSearchParams({
			email: credentials.email,
			password: credentials.password
		}).toString(),
		redirect: 'manual',
		signal: AbortSignal.timeout(SIGN_IN_WAIT_MS)
	});
	await response.body?.cancel().catch(() => undefined);
	const location = response.headers.get('location') ?? '';
	const path = location === '' ? '' : new URL(location, origin).pathname;
	const mustChange = path.startsWith('/must-change-password');
	if (response.status !== 303 || path === '/signin' || mustChange) {
		const where = path ? ` to ${path}` : '';
		const why = mustChange ? ': it must change its password first' : '';
		throw new Error(
			`the sign-in of ${credentials.email} answered ${response.status}${where}${why}`
		);
	}
	const cookies = cookiesFromSetCookie(response.headers.getSetCookie(), new URL(origin).hostname);
	if (!cookies.some((c) => /(^|-)lk_access$/.test(c.name)))
		throw new Error(
			`the sign-in of ${credentials.email} answered ${response.status} but set no session cookie`
		);
	return { cookies, origins: [] };
}
