/**
 * Go's gates that run before every handler, read from the pinned spec (never a list kept here):
 * `x-impersonation-refused` (the operation answers 403 to an impersonation token) and
 * `x-tenant-scope-reason-param` (the path parameter naming a company: an operator of another one needs
 * `X-Tenant-Scope-Reason`).
 */
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const spec = parse(
	readFileSync(new URL('../../../src/lib/api/generated/openapi.yaml', import.meta.url), 'utf8')
);
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
const isParam = (/** @type {string} */ segment) => segment.startsWith('{') && segment.endsWith('}');

const operations = Object.entries(spec.paths).flatMap(([path, item]) =>
	METHODS.filter((method) => item[method]).map((method) => {
		const segments = path.split('/');
		return {
			method: method.toUpperCase(),
			segments,
			literals: segments.filter((s) => !isParam(s)).length,
			refused: item[method]['x-impersonation-refused'] === true,
			reasonParam: item[method]['x-tenant-scope-reason-param']
		};
	})
);

/**
 * The operation a request targets (a literal segment beats a parameter, as in Go's router), or undefined.
 * @param {string | undefined} method
 * @param {string[]} segments
 */
function operationFor(method, segments) {
	return operations
		.filter(
			(op) =>
				op.method === method &&
				op.segments.length === segments.length &&
				op.segments.every((s, i) => (isParam(s) ? segments[i] !== '' : s === segments[i]))
		)
		.sort((a, b) => b.literals - a.literals)[0];
}

/** The claims of the request's Bearer token (the e2e tokens are unsigned and decodable), or null.
 * @param {string | undefined} authorization
 */
export function bearerClaims(authorization) {
	const payload = /^Bearer [^.]+\.([^.]+)\./.exec(authorization ?? '')?.[1];
	if (!payload) return null;
	try {
		return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
	} catch {
		return null;
	}
}

/**
 * Go's "path door" (authn/tenant_scope.go `pathTenantAccess`, BFF_API_CHANGES 4m): a platform operator whose URL
 * names a company other than their own needs `X-Tenant-Scope-Reason`. The company's own people, and the operator
 * in their own company, pass. "Operator" here is the e2e token's `is_platform` without an impersonation `act`
 * (Go also asks for the `platform` slug, which the e2e personas do not carry). Returns the refusal, or null.
 * @param {string | undefined} method
 * @param {string} pathname
 * @param {import('node:http').IncomingHttpHeaders} headers
 */
export function pathDoorRefusal(method, pathname, headers) {
	const segments = pathname.split('/');
	const op = operationFor(method, segments);
	if (!op?.reasonParam) return null;
	const claims = bearerClaims(headers.authorization);
	if (claims?.is_platform !== true || claims.act) return null;
	const named = segments[op.segments.indexOf(`{${op.reasonParam}}`)];
	if (String(claims.tenant_id).toLowerCase() === named.toLowerCase()) return null;
	if (String(headers['x-tenant-scope-reason'] ?? '').trim() !== '') return null;
	return {
		status: 400,
		body: { error: 'tenant_scope_reason_required', message: 'X-Tenant-Scope-Reason is required' }
	};
}

/**
 * Go's limits on an impersonation session's token (ADR 0045): once its session ended every route answers 401
 * `stale_token` with the Bearer challenge; while it lives, a refused operation answers 403
 * `impersonation_not_allowed`. Returns the refusal, or null.
 * @param {string | undefined} method
 * @param {string} pathname
 * @param {any} claims
 * @param {Set<string>} endedSessions
 */
export function impersonationRefusal(method, pathname, claims, endedSessions) {
	if (!claims?.act) return null;
	if (endedSessions.has(claims.act.session_id)) {
		return {
			status: 401,
			headers: { 'www-authenticate': 'Bearer realm="leadkart"' },
			body: { error: 'stale_token', message: 'The impersonation session has ended' }
		};
	}
	if (!operationFor(method, pathname.split('/'))?.refused) return null;
	return {
		status: 403,
		body: { error: 'impersonation_not_allowed', message: 'Not allowed in an impersonation session' }
	};
}
