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
 * Which email a call is for: the sign-in form's (password step), the one parked with the second factor or the company choice,
 * the session's (step-up and the signed-in code routes). The last two are kept as the hash only (`lk_device_ref`,
 * `lk_company_choice_ref`, `lk_mfa_ref`), so no address is stored beside a session. Never log a token, never put one in a URL.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { config, isProd } from './config';

/** Go's header, lowercase as the BFF builds its headers. */
const DEVICE_HEADER = 'x-device-token';
/** Go keeps a token 180 days; the cookie never outlives it. */
const DEVICE_MAX_AGE = 180 * 24 * 3600;

const HASH_LENGTH = 16;
const HASH_PATTERN = /^[0-9a-f]{16}$/;

/**
 * Go's strings.TrimSpace (unicode.IsSpace): tab, LF, VT, FF, CR, space, U+0085, U+00A0 and every Z-category space. Not
 * JS `trim`, which also strips U+FEFF and lacks U+0085.
 */
const GO_SPACE =
	'[\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]';
const GO_TRIM = new RegExp(`^${GO_SPACE}+|${GO_SPACE}+$`, 'gu');
const goTrim = (s: string): string => s.replace(GO_TRIM, '');

/**
 * Go's canonical address (leadkart-go internal/common/email `New`): trim, net/mail, lowercase. The sign-in field has no
 * format check, so what reaches Go can be spelled `<a@b.co>` or `Name<a@b.co>` as well; both are unwrapped here (a
 * space anywhere is refused by Go before it counts anything). Lowercasing is per code point like Go's unicode.ToLower
 * (a word-final capital sigma is σ, never ς; İ is i). RFC 5322 comments and quoted local parts are not mirrored: such
 * a spelling gets a cookie name of its own, which is only an unknown browser for it, never trust for another address.
 */
function canonicalEmail(raw: string): string {
	const trimmed = goTrim(raw);
	const angled = /^[^<>\s]*<([^<>\s]+)>$/.exec(trimmed);
	return [...(angled?.[1] ?? trimmed)]
		.map((c) => (c === '\u0130' ? 'i' : c.toLowerCase()))
		.join('');
}

/** The first 16 hex characters of SHA-256 of the canonical email. */
export function deviceHashOf(email: string): string {
	return createHash('sha256').update(canonicalEmail(email)).digest('hex').slice(0, HASH_LENGTH);
}

export const deviceCookieName = (hash: string): string =>
	`${isProd() ? '__Host-lk_device_' : 'lk_device_'}${hash}`;

/** A stored hash is read back only when it has exactly the shape this module wrote. */
const validDeviceHash = (value: string | undefined): string | undefined =>
	value !== undefined && HASH_PATTERN.test(value) ? value : undefined;

/**
 * Go's one spelling of a device token (device_token.go: v1.<id, 22>.<issued at, plain decimal>.<MAC, 43>, base64url,
 * at most 160 bytes). A cookie value is the browser's to plant, so only this shape ever becomes a header: a CR/LF or
 * junk value is ignored, never a thrown header error.
 */
const TOKEN_SHAPE = /^v1\.[A-Za-z0-9_-]{22}\.[1-9][0-9]{0,11}\.[A-Za-z0-9_-]{43}$/;
const TOKEN_MAX = 160;

/** The browser's token for this email, or undefined when it has none (or none in Go's spelling). */
function readDeviceToken(cookies: Cookies, hash: string | undefined): string | undefined {
	if (hash === undefined) return undefined;
	const token = cookies.get(deviceCookieName(hash));
	return token !== undefined && token.length <= TOKEN_MAX && TOKEN_SHAPE.test(token)
		? token
		: undefined;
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
/** The longest a ref parked between two sign-in steps lives (Go's token lifetimes). */
const PARKED_REF_MAX_AGE = 300;

export const readDeviceRef = (cookies: Cookies): string | undefined =>
	validDeviceHash(cookies.get(DEVICE_REF_COOKIE()));

export function setDeviceRef(cookies: Cookies, hash: string): void {
	cookies.set(DEVICE_REF_COOKIE(), hash, {
		path: '/',
		httpOnly: true,
		secure: isProd(),
		sameSite: 'strict',
		// as long as the device cookie it points at: a session's refresh cookie rolls and a switch opens a new family, so
		// the session can outlive any shorter life; it is deleted with the session (clearAuthCookies) and renewed with it
		maxAge: DEVICE_MAX_AGE
	});
}

export function clearDeviceRef(cookies: Cookies): void {
	cookies.delete(DEVICE_REF_COOKIE(), { path: '/' });
}

/**
 * A parked ref is `<hash>.<MAC>`, the MAC (the BFF's cookie secret, its own label per kind) over the hash AND the token
 * it is parked beside: a hash planted by script or a sibling subdomain, or one minted for another token, fails and is
 * ignored, so one person's token can never be written into another email's device cookie.
 */
function boundRef(name: string, path: string, label: string) {
	const mac = (hash: string, token: string): string =>
		createHmac('sha256', config.SCOPE_COOKIE_SECRET)
			.update(`${label}:${hash}:${token}`)
			.digest('base64url');
	return {
		/** The hash parked for THIS token, or undefined (absent, malformed, forged or another token's). */
		read(cookies: Cookies, token: string): string | undefined {
			const value = cookies.get(name);
			const dot = value?.indexOf('.') ?? -1;
			if (value === undefined || dot !== HASH_LENGTH) return undefined;
			const hash = validDeviceHash(value.slice(0, dot));
			if (hash === undefined) return undefined;
			const given = Buffer.from(value.slice(dot + 1));
			const want = Buffer.from(mac(hash, token));
			return given.length === want.length && timingSafeEqual(given, want) ? hash : undefined;
		},
		set(cookies: Cookies, hash: string, token: string, maxAge = PARKED_REF_MAX_AGE): void {
			cookies.set(name, `${hash}.${mac(hash, token)}`, {
				path,
				httpOnly: true,
				secure: isProd(),
				sameSite: 'strict',
				maxAge: Math.min(PARKED_REF_MAX_AGE, maxAge)
			});
		},
		clear(cookies: Cookies): void {
			cookies.delete(name, { path });
		}
	};
}

/** Between the password step and the company choice. */
const choiceRef = boundRef('lk_company_choice_ref', '/choose-company', 'choice-ref');
export const readChoiceRef = choiceRef.read;
export const setChoiceRef = choiceRef.set;
export const clearChoiceRef = choiceRef.clear;

/** Between the password step and the second factor. */
const mfaRef = boundRef('lk_mfa_ref', '/signin', 'mfa-ref');
export const readMfaRef = mfaRef.read;
export const setMfaRef = mfaRef.set;
export const clearMfaRef = mfaRef.clear;
