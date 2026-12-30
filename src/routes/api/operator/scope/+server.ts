/**
 * Operator-scope BFF endpoint.
 *
 *   POST   /api/operator/scope  { slug, reason?, code? }
 *                                          Entering another company with two-step sign-in in force and no
 *                                            step-up in the last 4.5 minutes needs `code`: without it 403
 *                                            `step_up_required`; a refused code is Go's answer as it is.
 *                                          → resolve slug→UUID server-side, store
 *                                            {id, slug, display_name} and the reason in the
 *                                            signed httpOnly cookie. Returns 200
 *                                            `{ scope_context }`: the fingerprint of the context
 *                                            the cookie now names. Another company needs a reason:
 *                                            a missing or unusable one is 400
 *                                            `tenant_scope_reason_required` with
 *                                            `errors.reason: [required|too_long|invalid_characters]`
 *                                            (ADR 0076 P3), before any Go call when the slug is not
 *                                            the caller's own. The caller's own company (its id,
 *                                            from capabilities, equals the resolved id) needs none
 *                                            and keeps none: Go asks no reason there.
 *                                          The permission check and the lookup read the OPERATOR
 *                                            (asOperator), even while an impersonation session is
 *                                            held. The two contexts are exclusive: once the entry is
 *                                            made the held session ends (at Go, best effort, and its
 *                                            lk_imp cookie); a refused entry keeps it.
 *   DELETE /api/operator/scope             → clear cookie. Returns 200 `{ scope_context }` (the
 *                                            fingerprint of "no context"). Needs the page's context
 *                                            fingerprint like every proxied call (409 scope_changed).
 *
 * The returned fingerprint is not a secret (the page data carries it): the tab records it as the
 * context its own change is expected to commit, so a commit of any OTHER value is recognised as
 * somebody else's change.
 *
 * No tenant identifier and no reason ever appears in the URL. Subsequent API calls
 * under /api/* automatically receive X-Tenant-Id and (for another company)
 * X-Tenant-Scope-Reason from the cookie via the catch-all proxy. The reason is never
 * logged here (Go records it).
 *
 * CSRF: enforced (double-submit cookie pattern, same shape as the
 * /api/[...path] proxy).
 *
 * Authorisation: entering a tenant's scope needs the same platform permission
 * as the /operator/tenants page. A JSON endpoint answers 403, never a redirect.
 * An ended session is a 401 tagged `session_expired` so the client guard sends
 * the user to /signin.
 */

import { isHttpError, type Cookies, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import { SESSION_EXPIRED_CODE, SESSION_RENEWAL_FAILED_MESSAGE } from '#lib/api/api-errors.ts';
import { SCOPE_CHANGED_CODE, SCOPE_CHANGED_MESSAGE } from '#lib/api/scope-header.ts';
import {
	checkScopeReason,
	SCOPE_REASON_REQUIRED_CODE,
	type ScopeReasonProblem
} from '#lib/api/scope-reason.ts';
import {
	setOperatorScope,
	clearOperatorScope,
	readOperatorScope,
	sameTenant,
	scopeFingerprint
} from '#lib/server/scope.ts';
import { pageShowsCurrentContext } from '#lib/server/scope-context.ts';
import { assertCsrf } from '#lib/server/csrf.ts';
import { ACCESS_COOKIE, sessionEnded, sessionRenewalPending } from '#lib/server/cookies.ts';
import { loadCapabilities } from '#lib/server/capabilities.ts';
import { stepUp } from '#lib/server/auth-refresh.ts';
import { endHeldImpersonation, goFetch } from '#lib/server/go-fetch.ts';
import { meetsAccess, NAV_ROUTES } from '#lib/config/nav.ts';
import { jsonError, upstreamJsonError } from '#lib/server/json-error-response.ts';
import { log } from '#lib/server/log.ts';

/** The 200 answer to a change: the fingerprint of the context the cookie names now. */
const changed = (cookies: Cookies): Response =>
	Response.json({ scope_context: scopeFingerprint(readOperatorScope(cookies), cookies) });

const sessionExpired = (): Response =>
	jsonError(401, SESSION_EXPIRED_CODE, 'Your session has expired');

/** 400 for a reason the BFF (or Go) refuses: Go's code, and the field code the enter dialog shows. */
const reasonRefused = (problem: ScopeReasonProblem): Response =>
	jsonError(
		400,
		SCOPE_REASON_REQUIRED_CODE,
		'A reason of 1 to 500 printable characters is required to enter another company',
		{ reason: [problem] }
	);

/**
 * Go's freshness for the calls that enter another company (StepUpFreshFor, 5 minutes) less a margin for the two
 * clocks: asking for a code a little early is harmless, skipping it means Go refuses and the person is asked again.
 */
const STEP_UP_FRESH_MS = 4.5 * 60_000;
const steppedUpRecently = (at: string | null): boolean =>
	at !== null && Date.now() - Date.parse(at) < STEP_UP_FRESH_MS;

const goErrorSchema = z.object({ error: z.string() });

/**
 * The one log line of a scope this route refuses to sign (a 502): JSON, with the request's correlation id. A tenant
 * that fails a schema names the failing fields' paths only, never a value; any other refusal names nothing.
 */
function logUnsigned(event: RequestEvent, msg: string, fieldPaths?: readonly string[]): void {
	log('error', msg, {
		correlation_id: event.locals?.correlationId,
		route: 'api/operator/scope',
		status: 502,
		...(fieldPaths ? { error_message: `fields: ${fieldPaths.join(', ')}` } : {})
	});
}

/** The `error` code of a refused Go answer, or undefined. Read once and never logged. */
async function upstreamErrorCode(resp: Response): Promise<string | undefined> {
	const parsed = goErrorSchema.safeParse(await resp.json().catch(() => null));
	return parsed.success ? parsed.data.error : undefined;
}

const tenantLookupSchema = z.object({
	tenants: z
		.array(z.object({ id: z.string(), slug: z.string(), display_name: z.string() }))
		.optional()
});

export async function POST(event: RequestEvent): Promise<Response> {
	// An ended session is reported as one, before CSRF (the rejected refresh deleted lk_csrf too).
	if (sessionEnded(event.cookies)) return sessionExpired();
	const csrfFail = assertCsrf(event);
	if (csrfFail) return csrfFail;

	if (!event.cookies.get(ACCESS_COOKIE())) return sessionExpired();

	let capabilities;
	try {
		// asOperator: the OPERATOR's capabilities even while an impersonation session is held (under the scoped token
		// they would be the impersonated company's, which may not enter a scope).
		capabilities = await loadCapabilities(event.cookies, { asOperator: true });
	} catch (err) {
		// Go unreachable (503) or too slow (504): the session is fine, say so as JSON.
		if (!isHttpError(err)) throw err;
		return upstreamJsonError(err);
	}
	if (!capabilities) return sessionExpired();
	if (!meetsAccess(capabilities, NAV_ROUTES.scope)) {
		return jsonError(403, 'forbidden', 'Tenant scope requires platform access');
	}

	let body: { slug?: unknown; reason?: unknown; code?: unknown };
	try {
		body = await event.request.json();
	} catch {
		return jsonError(400, 'invalid_body', 'Request body must be JSON');
	}
	if (typeof body !== 'object' || body === null) {
		return jsonError(400, 'invalid_body', 'Request body must be JSON');
	}
	const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
	if (!slug) return jsonError(400, 'missing_slug', 'A tenant slug is required');
	// ADR 0076 P3 as Go applies it (authn/tenant_scope.go): a reason is needed to enter a company
	// other than the caller's own. "Own" is Go's answer about the signed-in caller (capabilities,
	// read above with the verified token), never anything in this request. Slugs are unique, so a
	// slug other than the caller's own names another company: a refused reason is answered before
	// Go is called, costs nothing upstream and sets no cookie.
	const reason = checkScopeReason(body.reason);
	if (!reason.ok && slug !== capabilities.tenant_slug) return reasonRefused(reason.problem);

	// Canonical slug lookup per backend ADR 0052 — Stripe-style filter
	// query returning ListTenantsResponse. Slug uniqueness is a DB
	// invariant; the list is either empty (→ 404) or a single hit.
	let tenant;
	try {
		// scoped:false: the lookup describes the operator's own view, never a
		// previously selected tenant (or an invalid scope). requireAuth:false:
		// the missing-cookie case is answered above, and a rejected refresh
		// must come back as a plain 401 rather than a redirect. asOperator: the
		// lookup is a tenant-plane route, so without it a held impersonation
		// session's token would answer it (the session still lives here: it ends
		// only once the entry is made, below).
		const resp = await goFetch(event.cookies, `/v1/tenants?slug=${encodeURIComponent(slug)}`, {
			scoped: false,
			requireAuth: false,
			asOperator: true
		});
		if (resp.status === 401) return sessionExpired();
		// Go answers the lookup 403 when the header's authority is missing (platform.tenants.view):
		// that is "no access", not a failed lookup, and no scope cookie is set.
		if (resp.status === 403) {
			return jsonError(403, 'forbidden', 'Tenant scope requires platform access');
		}
		// The lookup is unscoped, so Go should never ask it for a reason; if it does, the answer is
		// the same as the BFF's own (the operator is asked again), never a failed lookup.
		if (resp.status === 400 && (await upstreamErrorCode(resp)) === SCOPE_REASON_REQUIRED_CODE) {
			return reasonRefused('required');
		}
		if (!resp.ok) return jsonError(502, 'tenant_lookup_failed', 'Tenant lookup failed');
		const payload = tenantLookupSchema.safeParse(await resp.json());
		if (!payload.success) {
			// Paths only — never log values from the tenant response.
			logUnsigned(
				event,
				'tenant lookup shape mismatch',
				payload.error.issues.map((i) => i.path.join('.'))
			);
			return jsonError(502, 'tenant_lookup_failed', 'Tenant lookup failed');
		}
		tenant = payload.data.tenants?.[0];
	} catch (err) {
		return upstreamJsonError(err);
	}
	// The filter is exact-match on the backend; verify rather than trust it, so
	// a loose/prefix match can never scope the operator onto a different tenant.
	if (!tenant || tenant.slug !== slug) {
		return jsonError(404, 'tenant_not_found', 'Tenant not found');
	}

	// Own is decided by id, as Go decides it: the tenant the slug resolved to against the caller's
	// tenant. The own company keeps no reason (null), so none is ever sent; any other company needs one.
	let signedReason: string | null = null;
	if (!sameTenant(tenant.id, capabilities.tenant_id)) {
		if (!reason.ok) return reasonRefused(reason.problem);
		signedReason = reason.reason;
		const { mfa } = capabilities;
		if ((mfa.required || mfa.enrolled) && !steppedUpRecently(mfa.step_up_at)) {
			const code = typeof body.code === 'string' ? body.code.trim() : '';
			if (!code) {
				return jsonError(403, 'step_up_required', 'Confirm your second factor first');
			}
			try {
				const outcome = await stepUp(event.cookies, code);
				if (!outcome.ok) return outcome.response;
			} catch (err) {
				return upstreamJsonError(err);
			}
		}
	}

	try {
		setOperatorScope(
			event.cookies,
			{
				id: tenant.id,
				slug: tenant.slug,
				display_name: tenant.display_name
			},
			signedReason
		);
	} catch (err) {
		// Either way nothing is signed and the answer is the same 502 (fail closed); the log says
		// which, and never carries a value (no tenant, no reason, no error message).
		if (err instanceof z.ZodError) {
			// Go returned a tenant that fails the scope schema (id not a UUID, or an
			// over-long slug / display_name) — refuse to sign it. Paths only.
			logUnsigned(
				event,
				'tenant lookup shape mismatch',
				err.issues.map((i) => i.path.join('.'))
			);
		} else {
			// The cookie code refused the caller: no person in the access token to bind to, or a
			// reasonless entry into a company the token does not name (capabilities and the token
			// disagreed about the caller's own company).
			logUnsigned(
				event,
				'scope cookie not signed: the signed-in caller does not match the context'
			);
		}
		return jsonError(502, 'tenant_lookup_failed', 'Tenant lookup failed');
	}
	// The entry is made: the contexts are exclusive, so a held impersonation session ends (best effort at Go, then
	// its cookie) and the answer names the scope alone.
	await endHeldImpersonation(event.cookies);
	return changed(event.cookies);
}

// eslint-disable-next-line @typescript-eslint/require-await -- SvelteKit handler signature is async by contract
export async function DELETE(event: RequestEvent): Promise<Response> {
	const { cookies, request } = event;
	// An ended session is reported as one, before CSRF (the rejected refresh deleted lk_csrf too).
	if (sessionEnded(cookies)) return sessionExpired();
	const csrfFail = assertCsrf(event);
	if (csrfFail) return csrfFail;
	// Session first (as in the proxy): without a caller there is no context to compare.
	if (!cookies.get(ACCESS_COOKIE())) {
		return sessionRenewalPending(cookies)
			? jsonError(503, 'refresh_unavailable', SESSION_RENEWAL_FAILED_MESSAGE)
			: sessionExpired();
	}
	// The exit must come from a tab that shows the context the cookie names now, like every other
	// call: a tab that is behind cannot end a context another tab just entered. A dead cookie is
	// the exception: clearing it is the way out, and there is no context to protect.
	const reading = readOperatorScope(cookies);
	if (reading.state !== 'invalid' && !pageShowsCurrentContext(request.headers, reading, cookies)) {
		return jsonError(409, SCOPE_CHANGED_CODE, SCOPE_CHANGED_MESSAGE);
	}
	clearOperatorScope(cookies);
	return changed(cookies);
}
