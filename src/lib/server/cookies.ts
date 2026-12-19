/**
 * Server-only cookie helpers for BFF auth.
 *
 * Cookie names:
 *   Production:  __Host-lk_access  +  lk_refresh  +  lk_csrf
 *   Dev / test:        lk_access  +  lk_refresh  +  lk_csrf
 *
 * The __Host- prefix is a browser-enforced hardening (requires Secure,
 * Path=/, no Domain). Chrome silently rejects __Host-* cookies served
 * over HTTP — so on localhost dev/test where TLS isn't terminated we
 * drop the prefix to keep the cookie usable. Production runs behind a
 * TLS terminator and the prefix reattaches.
 *
 * lk_refresh is Path=/ (httpOnly, SameSite=Strict): the proxy, the (app)
 * layout and /auth/logout all need to receive it. It used to be scoped to
 * /auth/refresh, a path with no route, so the browser never sent it.
 *
 * lk_mfa (Path=/signin, httpOnly, SameSite=Strict) holds Go's sign-in challenge between the password and the second
 * factor; never a token the browser reads. lk_mfa_ref beside it binds that step to the email's device token.
 *
 * lk_imp (`__Host-lk_imp` in production) holds the scoped token of the operator's impersonation session
 * (ADR 0045), written and read by `impersonation.ts`. It rides on the operator's session, so it ends with it.
 *
 * lk_signin_notice is not a session cookie: a short-lived name telling the sign-in page why the
 * session ended (see `setSigninNotice`). lk_company_choice is not one either: Go's company-choice
 * token between the password and the session, for the picker only (see `setCompanyChoice`).
 *
 * Per ADR: docs/superpowers/specs/2026-05-20-bff-cookie-auth-adr.md
 */

import type { Cookies } from '@sveltejs/kit';
import {
	SIGNIN_NOTICE_COOKIE,
	SIGNIN_NOTICE_PATH,
	signinNoticeOf,
	type SigninNotice
} from '../api/signin-notice.ts';
import { isProd } from './config';
import { clearChoiceRef, clearDeviceRef, clearMfaRef } from './device.ts';

export const ACCESS_COOKIE = (): string => (isProd() ? '__Host-lk_access' : 'lk_access');
export const REFRESH_COOKIE = 'lk_refresh';
export const CSRF_COOKIE = 'lk_csrf';
/** The impersonation session's scoped token (see `impersonation.ts`): same prefix rule as the access cookie. */
export const IMPERSONATION_COOKIE = (): string => (isProd() ? '__Host-lk_imp' : 'lk_imp');
const MCP_COOKIE = 'lk_mcp';

/**
 * No access cookie but a refresh cookie: the hook's silent refresh could not reach Go (a rejected
 * one clears the refresh cookie), so the session is NOT known to be over. Callers keep the user's
 * form / page (503) instead of sending them to /signin.
 */
export function sessionRenewalPending(cookies: Cookies): boolean {
	return !cookies.get(ACCESS_COOKIE()) && Boolean(cookies.get(REFRESH_COOKIE));
}

/**
 * Neither session cookie is present: the session is over (a rejected refresh clears both, and the
 * CSRF cookie with them). Callers answer "your session ended" first, never "your CSRF token is out of
 * date", which would send the user to reload a page that can only lead back to sign-in.
 */
export function sessionEnded(cookies: Cookies): boolean {
	return !cookies.get(ACCESS_COOKIE()) && !cookies.get(REFRESH_COOKIE);
}

/** Go access JWT lifetime (internal/identity/app/jwt/jwt.go:30). */
const ACCESS_MAX_AGE = 10 * 60;
/** Go refresh family: 14 days, rolling — every refresh re-sets the cookie (backend-checklist #13). */
const REFRESH_MAX_AGE = 14 * 24 * 3600;
/** Path used before 2026-11; cleared on logout so stale cookies disappear. */
const LEGACY_REFRESH_PATH = '/auth/refresh';

/** The access cookie alone: a step-up replaces the access token and keeps the session's refresh and CSRF. */
export function setAccessCookie(cookies: Cookies, access: string): void {
	cookies.set(ACCESS_COOKIE(), access, {
		path: '/',
		httpOnly: true,
		secure: isProd(),
		sameSite: 'strict',
		maxAge: ACCESS_MAX_AGE
	});
}

export function setAuthCookies(
	cookies: Cookies,
	access: string,
	refresh: string,
	opts: { keepCsrf?: boolean } = {}
): void {
	const secure = isProd();

	setAccessCookie(cookies, access);
	// Path=/ so the proxy, the (app) layout and /auth/logout all receive it.
	cookies.set(REFRESH_COOKIE, refresh, {
		path: '/',
		httpOnly: true,
		secure,
		sameSite: 'strict',
		maxAge: REFRESH_MAX_AGE
	});
	// Rotating csrf on refresh would break requests already in flight with
	// the old header, so a refresh keeps the existing VALUE — but re-sets it
	// so its expiry renews with the session instead of lapsing 14 days after
	// login (rolling, like the refresh cookie). Lives as long as the session: a 10-minute csrf cookie made every
	// mutation fail with 403 once the first access token expired.
	const existing = opts.keepCsrf ? cookies.get(CSRF_COOKIE) : undefined;
	const csrf =
		existing ?? Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
	cookies.set(CSRF_COOKIE, csrf, {
		path: '/',
		httpOnly: false,
		secure,
		sameSite: 'strict',
		maxAge: REFRESH_MAX_AGE
	});
}

export function clearAuthCookies(cookies: Cookies): void {
	cookies.delete(ACCESS_COOKIE(), { path: '/' });
	cookies.delete(REFRESH_COOKIE, { path: '/' });
	cookies.delete(REFRESH_COOKIE, { path: LEGACY_REFRESH_PATH });
	cookies.delete(CSRF_COOKIE, { path: '/' });
	cookies.delete(MCP_COOKIE, { path: '/' });
	clearImpersonation(cookies);
	clearCompanyChoice(cookies);
	// which email the session was for goes with it; the browser's device cookie itself stays (device.ts)
	clearDeviceRef(cookies);
	clearMfaChallenge(cookies);
}

/**
 * The impersonation token goes: the session ended (Go said so, or the operator ended it), the operator entered an
 * operator scope instead (the two are exclusive), or the operator's own session ended (`clearAuthCookies`).
 */
export function clearImpersonation(cookies: Cookies): void {
	cookies.delete(IMPERSONATION_COOKIE(), { path: '/' });
}

/**
 * The company choice between the password and the session (ADR 0079, BFF_API_CHANGES 5m part 2): Go's
 * `company_choice_token`, opaque, single-use, five minutes, never a Bearer token. It holds that token and nothing else
 * (the company names are read from Go on every picker load), httpOnly (no script reads it), and only the picker
 * receives it.
 */
/**
 * The second factor between the password and the session: Go's opaque `mfa_token` in the httpOnly `lk_mfa` cookie, on
 * the sign-in paths only. After an enrolment the same cookie says where the person goes next (`done:<path>`), so a
 * reload of the setup page says the recovery codes were shown once instead of showing them again.
 */
const MFA_COOKIE = 'lk_mfa';
const MFA_PATH = '/signin';
const MFA_MAX_AGE = 300;
const MFA_DONE_PREFIX = 'done:';
const MFA_DONE_NEXT = ['/choose-company', '/must-change-password', '/home'] as const;
export type MfaDoneNext = (typeof MFA_DONE_NEXT)[number];

const setMfaCookie = (cookies: Cookies, value: string, maxAge: number): void => {
	cookies.set(MFA_COOKIE, value, {
		path: MFA_PATH,
		httpOnly: true,
		secure: isProd(),
		sameSite: 'strict',
		maxAge
	});
};

/** Seconds until Go's `expires_at`, within 1..300 (an unreadable time gets the full lifetime). */
function secondsUntil(expiresAt: string): number {
	const left = Math.floor((Date.parse(expiresAt) - Date.now()) / 1000);
	return Number.isFinite(left) ? Math.min(MFA_MAX_AGE, Math.max(1, left)) : MFA_MAX_AGE;
}

export function setMfaChallenge(cookies: Cookies, token: string, expiresAt: string): void {
	setMfaCookie(cookies, token, secondsUntil(expiresAt));
}

/** The parked challenge token, or null (none, or the enrolment is already done). */
export function readMfaChallenge(cookies: Cookies): string | null {
	const value = cookies.get(MFA_COOKIE);
	return value && !value.startsWith(MFA_DONE_PREFIX) ? value : null;
}

export function setMfaDone(cookies: Cookies, next: MfaDoneNext): void {
	setMfaCookie(cookies, `${MFA_DONE_PREFIX}${next}`, MFA_MAX_AGE);
}

/** Where an enrolment that just finished leads, or null. Only a path from the fixed list is read back. */
export function readMfaDone(cookies: Cookies): MfaDoneNext | null {
	const value = cookies.get(MFA_COOKIE);
	return MFA_DONE_NEXT.find((next) => value === `${MFA_DONE_PREFIX}${next}`) ?? null;
}

export function clearMfaChallenge(cookies: Cookies): void {
	cookies.delete(MFA_COOKIE, { path: MFA_PATH });
	clearMfaRef(cookies);
}

export const COMPANY_CHOICE_COOKIE = 'lk_company_choice';
const COMPANY_CHOICE_PATH = '/choose-company';
/** Go's lifetime of a choice token: the cookie never outlives it. */
const COMPANY_CHOICE_MAX_AGE = 300;

export function setCompanyChoice(cookies: Cookies, token: string, expiresAt: string): void {
	const left = Math.floor((Date.parse(expiresAt) - Date.now()) / 1000);
	const maxAge = Number.isFinite(left)
		? Math.min(COMPANY_CHOICE_MAX_AGE, Math.max(1, left))
		: COMPANY_CHOICE_MAX_AGE;
	cookies.set(COMPANY_CHOICE_COOKIE, token, {
		path: COMPANY_CHOICE_PATH,
		httpOnly: true,
		secure: isProd(),
		sameSite: 'strict',
		maxAge
	});
}

/** The parked choice token, or null when none is parked. */
export function readCompanyChoice(cookies: Cookies): string | null {
	return cookies.get(COMPANY_CHOICE_COOKIE) || null;
}

/**
 * The token is used once: dropped after the choice, when Go refuses it, when any session opens, on
 * every arrival at the sign-in page (the choice is abandoned), and with the session cookies.
 */
export function clearCompanyChoice(cookies: Cookies): void {
	cookies.delete(COMPANY_CHOICE_COOKIE, { path: COMPANY_CHOICE_PATH });
	clearChoiceRef(cookies);
}

/** Long enough for the redirect to the sign-in page; a notice nobody read does not greet a later visit. */
const SIGNIN_NOTICE_MAX_AGE = 120;

/**
 * Why the session ended, for the sign-in page to say once (`api/signin-notice.ts`). Set beside the
 * clearing of the session cookies when a session is over (`endSession` in auth-refresh.ts), never by
 * a sign-out the person asked for.
 *
 * The value is a name from the fixed list or the cookie is not set at all: no token, no id and no
 * text from the API can ride on it. Scoped to the sign-in page and gone after two minutes. httpOnly:
 * the server is its only reader (`takeSigninNotice` below, in the sign-in load); no script on a page
 * has a use for it.
 */
export function setSigninNotice(cookies: Cookies, notice: unknown): void {
	const value = signinNoticeOf(notice);
	if (value === null) return;
	cookies.set(SIGNIN_NOTICE_COOKIE, value, {
		path: SIGNIN_NOTICE_PATH,
		httpOnly: true,
		secure: isProd(),
		sameSite: 'lax',
		maxAge: SIGNIN_NOTICE_MAX_AGE
	});
}

/** A sign-in that succeeded has nothing left to explain: drop a notice the page did not take. */
export function clearSigninNotice(cookies: Cookies): void {
	cookies.delete(SIGNIN_NOTICE_COOKIE, { path: SIGNIN_NOTICE_PATH });
}

/**
 * The sign-in page's one read: the notice the cookie names (null for anything off the list), and
 * the cookie is deleted whatever it held, so the sentence is said once. Without a cookie nothing is
 * written.
 */
export function takeSigninNotice(cookies: Cookies): SigninNotice | null {
	const raw = cookies.get(SIGNIN_NOTICE_COOKIE);
	if (raw === undefined) return null;
	clearSigninNotice(cookies);
	return signinNoticeOf(raw);
}

/**
 * Forced password change pending (set at login, cleared on success).
 *
 * UX gate only: the (app) layout uses it to redirect pages. API calls through
 * /api/* are NOT blocked by it, so the Go API must itself enforce forced
 * password change.
 */
export function setMustChangePassword(cookies: Cookies, on: boolean): void {
	if (!on) {
		cookies.delete(MCP_COOKIE, { path: '/' });
		return;
	}
	cookies.set(MCP_COOKIE, '1', {
		path: '/',
		httpOnly: true,
		secure: isProd(),
		sameSite: 'strict',
		maxAge: REFRESH_MAX_AGE
	});
}

export function mustChangePassword(cookies: Cookies): boolean {
	return cookies.get(MCP_COOKIE) === '1';
}
