/**
 * Operator scope cookie — represents the tenant context a platform
 * operator is currently acting on. Sensitive identifiers (UUID, slug)
 * NEVER appear in the URL bar; they live in this httpOnly cookie and
 * are injected as the X-Tenant-Id header on every BFF→Go request.
 *
 * The cookie also carries the reason the operator gave for entering (ADR 0076 P3), sent as
 * X-Tenant-Scope-Reason beside X-Tenant-Id: Go refuses a foreign X-Tenant-Id without it (400
 * `tenant_scope_reason_required`) and records it with every request. Like the tenant, it is
 * written only here, from a value the scope endpoint checked, and trusted only when the
 * signature verifies; it is kept BESIDE the scope (`ScopeReading.reason`), never inside the
 * `OperatorScope` that page data is built from.
 *
 * Go asks for the reason only for a company other than the caller's own (`sameID(id,
 * claims.TenantID)` in authn/tenant_scope.go). The caller's own company is therefore entered with
 * no reason: the payload's `reason` is `null`, no header is sent, and such a payload is valid only
 * while the caller's access token names that same company (checked when signed and on every read).
 *
 * Pattern reference: Stripe "Test Mode" toggle, Linear "Workspace
 * switcher", GitHub Enterprise "Switch enterprise" — the active scope
 * is server-side context, not URL state.
 */

import { createHmac } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { z } from 'zod';
import { decodeJwtPrincipal, type JwtPrincipalClaims } from '../api/jwt.ts';
import { checkScopeReason } from '../api/scope-reason.ts';
import { config, isProd } from './config.ts';
import { ACCESS_COOKIE } from './cookies.ts';
import { timingSafeEqualString } from './csrf.ts';
import { readImpersonation } from './impersonation.ts';

const OP_TENANT_COOKIE = 'lk_op_tenant';

/** Stored in the cookie — both id + slug so the layout can render
 *  the active-context pill without round-tripping for display data. */
const scopeSchema = z.object({
	id: z.string().uuid(),
	slug: z.string().min(1).max(100),
	display_name: z.string().max(200)
});

/**
 * A reason as signed: exactly what `checkScopeReason` returns (trimmed, 1 to 500 printable ASCII).
 * Re-checked on every read because it becomes a header value: a payload whose reason is anything
 * else (padded, blank, a line break) was never written here, and reads as `invalid`.
 */
const signedReasonSchema = z.string().refine((value) => {
	const check = checkScopeReason(value);
	return check.ok && check.reason === value;
});

/**
 * The signed payload: the scope, its expiry (unix seconds), `pid` (the person who entered the
 * context) and `reason` (why they entered; `null` for the caller's own company, which Go asks no
 * reason for). A cookie written before `pid` or `reason` existed fails this schema (an absent
 * `reason` is not `null`), so it reads as `invalid` (fail closed) and never as a valid context.
 */
const payloadSchema = scopeSchema.extend({
	exp: z.number().int(),
	pid: z.string().min(1),
	reason: z.union([signedReasonSchema, z.null()])
});

export type OperatorScope = z.infer<typeof scopeSchema>;

const tenantIdSchema = z.string().uuid();

/**
 * Go's `sameID`: both are UUIDs and equal as values, in any case. Stricter than Go on spelling (the
 * hyphenated form only): a spelling Go would also accept reads here as "not the same", which asks
 * for a reason rather than skipping one.
 */
export function sameTenant(a: string | undefined, b: string | undefined): boolean {
	if (a === undefined || b === undefined) return false;
	if (!tenantIdSchema.safeParse(a).success || !tenantIdSchema.safeParse(b).success) return false;
	return a.toLowerCase() === b.toLowerCase();
}

/** Signed lifetime of a scope. */
export const SCOPE_TTL_SECONDS = 8 * 3600;

/**
 * The cookie outlives the signed expiry by an hour. If both were equal the
 * browser would drop the cookie at the same moment the scope expires, the
 * server would read `none` and silently run calls in the operator's home
 * tenant. With the grace hour an expired scope is still presented, read as
 * `invalid`, and fails closed.
 */
export const SCOPE_COOKIE_MAX_AGE_SECONDS = SCOPE_TTL_SECONDS + 3600;

/**
 * `none`: no scope cookie. `invalid`: a cookie is present but failed
 * verification (tampered, secret rotated, expired) — callers must fail
 * closed, never fall back to the operator's home tenant.
 */
export type ScopeReading =
	| { state: 'none' }
	/** `reason` null: the caller's own company, sent with no X-Tenant-Scope-Reason. */
	| { state: 'valid'; scope: OperatorScope; reason: string | null }
	| { state: 'invalid' };

/**
 * Two uses of the one secret, each with its own label so a value minted for one is never valid for
 * the other: the cookie's signature covers `scope-cookie:<payload>`, the fingerprint (which page
 * scripts can read) is the MAC of `scope-context:<person>:<tenant|none>[:impersonation:<session>]`.
 */
function mac(labelled: string): string {
	return createHmac('sha256', config.SCOPE_COOKIE_SECRET).update(labelled).digest('base64url');
}

function sign(payload: string): string {
	return mac(`scope-cookie:${payload}`);
}

/** The access cookie's claims, or null without a readable one. */
function callerClaims(cookies: Cookies): JwtPrincipalClaims | null {
	const access = cookies.get(ACCESS_COOKIE());
	if (!access) return null;
	try {
		return decodeJwtPrincipal(access);
	} catch {
		return null;
	}
}

/**
 * The person the access cookie belongs to (its `sub`), or null without a readable one. The scope
 * cookie is bound to this person: it is read back only for the same person, so a copy replayed
 * from another account's browser (or one left behind by a previous sign-in) is never a context.
 */
function callerPersonId(cookies: Cookies): string | null {
	return callerClaims(cookies)?.personId || null;
}

/**
 * Signs the caller's context and the reason they gave into the cookie. `reason` null is the caller's
 * own company (Go asks no reason there). Throws (writing nothing) when there is no signed-in caller
 * to bind it to, when the reason fails `checkScopeReason`, or when it is null for a company the
 * caller's access token does not name (the scope endpoint decides both first and answers 400; this
 * is the last line, not the user's message).
 */
export function setOperatorScope(
	cookies: Cookies,
	scope: OperatorScope,
	reason: string | null
): void {
	const caller = callerClaims(cookies);
	const pid = caller?.personId || null;
	if (pid === null) throw new Error('operator scope needs a signed-in caller to bind to');
	let signedReason: string | null = null;
	if (reason === null) {
		if (!sameTenant(scope.id, caller?.tenantId)) {
			throw new Error("only the caller's own company is entered without a reason");
		}
	} else {
		const checked = checkScopeReason(reason);
		if (!checked.ok) throw new Error('operator scope needs a valid reason');
		signedReason = checked.reason;
	}
	const exp = Math.floor(Date.now() / 1000) + SCOPE_TTL_SECONDS;
	const payload = Buffer.from(
		JSON.stringify({ ...scopeSchema.parse(scope), exp, pid, reason: signedReason })
	).toString('base64url');
	cookies.set(OP_TENANT_COOKIE, `${payload}.${sign(payload)}`, {
		path: '/',
		httpOnly: true,
		secure: isProd(),
		sameSite: 'strict',
		maxAge: SCOPE_COOKIE_MAX_AGE_SECONDS
	});
}

/**
 * httpOnly does not stop a user from writing their own cookie, so the
 * value is only trusted when its HMAC verifies and it has not expired.
 * The id is UUID-checked because it is sent as `X-Tenant-Id` and placed
 * in upstream URL paths; the reason is re-checked because it is sent as
 * `X-Tenant-Scope-Reason`. A payload with no reason (null) is valid only while the caller's access
 * token names that company: once it names another (a different sign-in), it is `invalid`.
 */
export function readOperatorScope(cookies: Cookies): ScopeReading {
	const raw = cookies.get(OP_TENANT_COOKIE);
	if (!raw) return { state: 'none' };
	const dot = raw.lastIndexOf('.');
	if (dot <= 0) return { state: 'invalid' };
	const payload = raw.slice(0, dot);
	if (!timingSafeEqualString(raw.slice(dot + 1), sign(payload))) return { state: 'invalid' };
	try {
		const parsed = payloadSchema.safeParse(
			JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
		);
		if (!parsed.success || parsed.data.exp < Math.floor(Date.now() / 1000)) {
			return { state: 'invalid' };
		}
		const caller = callerClaims(cookies);
		if (!caller?.personId || !timingSafeEqualString(parsed.data.pid, caller.personId)) {
			return { state: 'invalid' };
		}
		const { id, slug, display_name, reason } = parsed.data;
		if (reason === null && !sameTenant(id, caller.tenantId)) return { state: 'invalid' };
		return { state: 'valid', scope: { id, slug, display_name }, reason };
	} catch {
		return { state: 'invalid' };
	}
}

/**
 * What a page sends with every API call to say which context it is showing: an opaque keyed hash
 * of the caller's person id and the scope cookie's tenant id (or `none`), HMAC with the server
 * secret, domain-separated from the cookie signature; or `invalid` (never accepted). Bound to the
 * person, so a tab left open by one user cannot write as the next user who signs in in the browser.
 * It covers a held impersonation session too (its id), so starting or ending one is a context change like entering
 * or leaving a scope. It reveals nothing to scripts or logs: the tenant id cannot be recovered without the secret. The proxy and the form actions compare it with the cookie's own
 * fingerprint, so a tab never writes into a tenant it is not showing.
 */
export function scopeFingerprint(reading: ScopeReading, cookies: Cookies): string {
	if (reading.state === 'invalid') return 'invalid';
	const person = callerPersonId(cookies);
	if (person === null) return 'invalid';
	const tenant = reading.state === 'valid' ? reading.scope.id : 'none';
	// A held impersonation session is a context of its own (`impersonation.ts`): its calls go out as the company, so
	// a page loaded before it started, or after it ended, must not send under it.
	const held = readImpersonation(cookies);
	return mac(`scope-context:${person}:${tenant}${held ? `:impersonation:${held.sessionId}` : ''}`);
}

/** Scope when valid, otherwise null — use `readOperatorScope` where invalid must fail closed. */
export function getOperatorScope(cookies: Cookies): OperatorScope | null {
	const reading = readOperatorScope(cookies);
	return reading.state === 'valid' ? reading.scope : null;
}

export function clearOperatorScope(cookies: Cookies): void {
	cookies.delete(OP_TENANT_COOKIE, { path: '/' });
}
