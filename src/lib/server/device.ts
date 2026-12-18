/**
 * The known browser (gap audit F7; leadkart-go docs/BFF_API_CHANGES.md 5ap). Go's `device_token` of a full sign-in is
 * the browser's proof that it signed in as this person before; the BFF keeps it in an httpOnly cookie and sends it back
 * as `X-Device-Token`, so a stranger's wrong passwords lock only browsers that never proved the password.
 *
 *   - One cookie per email: `__Host-lk_device_<h>` (production) / `lk_device_<h>`, h = the first 16 hex characters of
 *     SHA-256 of the lowercased email. A token proves nothing for another email, and a second email's sign-in in
 *     another tab, even between the first email's two steps, never replaces the first's.
 *   - `Secure` in production (the `__Host-` prefix needs it), `SameSite=Lax`, `Path=/`, 180 days, renewed by every
 *     login answer that carries a token, and NEVER cleared: not by sign-out, not by a session ending. The browser's
 *     identity outlives sessions.
 *   - The browser never reads it and never sends it: the proxy builds its headers from scratch.
 *
 * Which email a call is for: the sign-in form's (password step), the one parked with the company choice (the choice),
 * the session's (step-up and the signed-in code routes). The last two are kept as the hash only (`lk_device_ref`,
 * `lk_company_choice_ref`), so no address is stored beside a session. Never log a token, never put one in a URL.
 */
import { createHash } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { isProd } from './config';

/** Go's header, lowercase as the BFF builds its headers. */
const DEVICE_HEADER = 'x-device-token';
/** Go keeps a token 180 days; the cookie never outlives it. */
const DEVICE_MAX_AGE = 180 * 24 * 3600;

const HASH_LENGTH = 16;
const HASH_PATTERN = /^[0-9a-f]{16}$/;

/** The first 16 hex characters of SHA-256 of the canonical (trimmed, lowercased) email. */
export function deviceHashOf(email: string): string {
	return createHash('sha256')
		.update(email.trim().toLowerCase())
		.digest('hex')
		.slice(0, HASH_LENGTH);
}

export const deviceCookieName = (hash: string): string =>
	`${isProd() ? '__Host-lk_device_' : 'lk_device_'}${hash}`;

/** A stored hash is read back only when it has exactly the shape this module wrote. */
const validDeviceHash = (value: string | undefined): string | undefined =>
	value !== undefined && HASH_PATTERN.test(value) ? value : undefined;

/** The browser's token for this email, or undefined when it has none. */
function readDeviceToken(cookies: Cookies, hash: string | undefined): string | undefined {
	if (hash === undefined) return undefined;
	return cookies.get(deviceCookieName(hash)) || undefined;
}

/** Written on every login answer that carries a token: a renewal overwrites. Never deleted by this app. */
export function setDeviceToken(cookies: Cookies, hash: string, token: string): void {
	cookies.set(deviceCookieName(hash), token, {
		path: '/',
		httpOnly: true,
		secure: isProd(),
		sameSite: 'lax',
		maxAge: DEVICE_MAX_AGE
	});
}

/** The header to send for this email's step: nothing when the browser has no cookie for it. */
export function deviceHeaders(cookies: Cookies, hash: string | undefined): Record<string, string> {
	const token = readDeviceToken(cookies, hash);
	return token === undefined ? {} : { [DEVICE_HEADER]: token };
}

/** The signed-in routes that read the header (BFF_API_CHANGES 5ap): step-up and the three code routes. */
const DEVICE_ROUTES = new Set([
	'v1/auth/step-up',
	'v1/auth/me/mfa/enrolment',
	'v1/auth/me/mfa/enrolment/confirmation',
	'v1/auth/me/mfa/recovery-codes'
]);
export const readsDeviceToken = (method: string, path: string): boolean =>
	method === 'POST' && DEVICE_ROUTES.has(path);

/**
 * Which email a session was signed in with, as the hash only (httpOnly, session-long like the refresh cookie):
 * the signed-in routes above need the cookie of THAT email. Ends with the session (`clearAuthCookies`); the token
 * cookie it names stays.
 */
const DEVICE_REF_COOKIE = (): string => (isProd() ? '__Host-lk_device_ref' : 'lk_device_ref');
/** The same, parked between the password step and the company choice (the picker's path only, five minutes). */
const CHOICE_REF_COOKIE = 'lk_company_choice_ref';
const CHOICE_REF_PATH = '/choose-company';
const REF_MAX_AGE = 14 * 24 * 3600;
const CHOICE_REF_MAX_AGE = 300;

export const readDeviceRef = (cookies: Cookies): string | undefined =>
	validDeviceHash(cookies.get(DEVICE_REF_COOKIE()));

export function setDeviceRef(cookies: Cookies, hash: string): void {
	cookies.set(DEVICE_REF_COOKIE(), hash, {
		path: '/',
		httpOnly: true,
		secure: isProd(),
		sameSite: 'strict',
		maxAge: REF_MAX_AGE
	});
}

export function clearDeviceRef(cookies: Cookies): void {
	cookies.delete(DEVICE_REF_COOKIE(), { path: '/' });
}

export const readChoiceRef = (cookies: Cookies): string | undefined =>
	validDeviceHash(cookies.get(CHOICE_REF_COOKIE));

export function setChoiceRef(cookies: Cookies, hash: string, maxAge = CHOICE_REF_MAX_AGE): void {
	cookies.set(CHOICE_REF_COOKIE, hash, {
		path: CHOICE_REF_PATH,
		httpOnly: true,
		secure: isProd(),
		sameSite: 'strict',
		maxAge: Math.min(CHOICE_REF_MAX_AGE, maxAge)
	});
}

export function clearChoiceRef(cookies: Cookies): void {
	cookies.delete(CHOICE_REF_COOKIE, { path: CHOICE_REF_PATH });
}
