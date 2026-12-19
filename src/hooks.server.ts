/**
 * Server hooks. `handle` runs before every load, form action and /api proxy
 * call, so it is the one place that can guarantee an expired access cookie
 * is refreshed BEFORE anything reads it. Parallel child loads and form
 * actions would otherwise see no cookie and bounce to /signin.
 *
 * The refresh itself lives in `#lib/server/auth-refresh.ts` (single
 * implementation, single-flight).
 */
import type { RequestEvent } from '@sveltejs/kit';
import {
	sequence,
	type Handle,
	type HandleServerError,
	type ServerInit
} from '@sveltejs/kit/hooks';
import { waitLocale } from 'svelte-i18n';
import { initI18n } from '#lib/i18n/index.ts';
import { addServerMessages } from '#lib/server/i18n.ts';
import { htmlShellHandle } from '#lib/server/html-shell.ts';
import { refreshSession } from '#lib/server/auth-refresh.ts';
import { isProd, validateConfig } from '#lib/server/config.ts';
import { ACCESS_COOKIE, readCompanyChoice, REFRESH_COOKIE } from '#lib/server/cookies.ts';
import { probeNotFoundHandle } from '#lib/server/probe-paths.ts';
import { applySecurityHeaders } from '#lib/server/security-headers.ts';
import { correlationHandle } from '#lib/server/correlation.ts';
import { bodyLimitHandle } from '#lib/server/body-limits.ts';
import { errorFields, log } from '#lib/server/log.ts';

// Runs once at server start (never during `vite build`).
// 1. A bad environment must stop the process now, not on the first request.
// 2. svelte-i18n throws on `$_` during SSR unless a locale is set. Both dictionaries
//    are added up front and the root layout sets the request's locale before it
//    renders, so the locale given here is only the fallback.
export const init: ServerInit = async () => {
	validateConfig();
	addServerMessages();
	initI18n('en');
	await waitLocale();
};

/**
 * Silent refresh: access cookie gone (10-minute expiry) + refresh cookie
 * present → refresh now. Later `event.cookies.get(...)` calls in the same
 * request see the new value; the outcome is kept on `event.locals.refreshOutcome`.
 *
 * Skips NO_REFRESH_PREFIXES (signin and logout handle their own session):
 * static assets and signed-out visitors carry no refresh cookie, and a
 * request that still has its access cookie is skipped, so this does nothing
 * for them.
 *
 * The company picker (`/choose-company`) is a pre-login page only while a company choice is parked
 * (its cookie rides on that path alone): a refresh cookie left by an earlier session must not be
 * refreshed there, or a refused refresh would end "the session" and drop the choice with it (pre-flight
 * F22). Without a parked choice it is "Switch company" of a signed-in person, refreshed like any page.
 */
// Pre-login / session-ending pages: refreshing here would rotate a refresh
// token the page is about to discard, orphaning its token family.
// The public share link (/d/) has no session at all: it must never touch one.
const NO_REFRESH_PREFIXES = ['/auth/', '/signin', '/d/'];
const COMPANY_PICKER = '/choose-company';

const preLogin = (event: RequestEvent): boolean =>
	NO_REFRESH_PREFIXES.some((prefix) => event.url.pathname.startsWith(prefix)) ||
	(event.url.pathname.startsWith(COMPANY_PICKER) && readCompanyChoice(event.cookies) !== null);

const sessionRefresh: Handle = async ({ event, resolve }) => {
	if (
		!event.cookies.get(ACCESS_COOKIE()) &&
		event.cookies.get(REFRESH_COOKIE) &&
		!preLogin(event)
	) {
		const outcome = await refreshSession(event.cookies);
		// Loads tell "Go is down" (503) from "signed out" (redirect) by this.
		event.locals.refreshOutcome = outcome.ok ? 'renewed' : outcome.reason;
	}
	return resolve(event);
};

/** Baseline security headers on every response (CSP itself is Kit config in vite.config.ts). */
const securityHeadersHandle: Handle = async ({ event, resolve }) =>
	applySecurityHeaders(await resolve(event), isProd());

// The correlation id first, so every later handle, load, action and Go call has it, and every response carries it.
// The headers handle next so it wraps (and stamps) every response, including redirects. A probe path (a file no page
// owns, `/.well-known/`) is a plain 404 next, before a session refresh, the (app) layout's Go call or a render. A body
// too large for its route (body-limits.ts: adapter-node's own limit is the largest upload's) is refused before them.
export const handle: Handle = sequence(
	correlationHandle,
	securityHeadersHandle,
	bodyLimitHandle,
	probeNotFoundHandle,
	htmlShellHandle,
	sessionRefresh
);

/**
 * A line's level by status: 5xx error; a not-found info (a scanner walks paths all day: it must not drown the warn
 * alerts); any other 4xx warn.
 */
function levelOf(status: number): 'error' | 'warn' | 'info' {
	if (status >= 500) return 'error';
	return status === 404 ? 'info' : 'warn';
}

/**
 * Every error but an expected `error()` (whose page says what it says) is one JSON log line: the request's correlation
 * id, its route id (never the URL), the status and the error's name; an unexpected one adds its message and stack
 * (`errorFields`: a validation error's message is dropped). Kit's own errors (a not-found, an invalid remote call) are
 * warn lines with no message: Kit's message names the path, which may carry a record's id. The status and message the
 * page shows stay Kit's (500 "Internal Error" for an unexpected one); the page gets the id as its `reference`, which
 * the error page shows and support asks for.
 */
export const handleError: HandleServerError = ({ kind, error, event }) => {
	const status = kind === 'unknown' ? 500 : error.status;
	// An expected 4xx error() says what it says. The BFF's own 5xx (Go unreachable, a session that could not be renewed,
	// a tenant read that failed) is an incident: logged, and its page shows the reference like any other.
	if (kind === 'app' && status < 500) return;
	const reference = event.locals.correlationId;
	log(levelOf(status), kind === 'unknown' ? 'unhandled error' : `${kind} error`, {
		correlation_id: reference,
		route: event.route.id ?? undefined,
		status,
		...(kind === 'unknown' ? errorFields(error) : { error_name: kind })
	});
	return { reference };
};
