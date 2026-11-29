import { isHttpError } from '@sveltejs/kit';
import { upstreamStatus } from './proxy.ts';

/**
 * Shared JSON error response for BFF route handlers: `{ error, message }`, never cached. `errors` is
 * Go's per-field shape (`{ field: [code] }`) for a refused input the form shows on its field.
 */
export function jsonError(
	status: number,
	error: string,
	message: string,
	errors?: Record<string, string[]>
): Response {
	return Response.json(errors ? { error, message, errors } : { error, message }, {
		status,
		headers: { 'cache-control': 'no-store' }
	});
}

/**
 * The JSON answer for a failed upstream call: 504 when Go was too slow; 429 `rate_limited` when a Go helper threw
 * Go's per-member rate limit (`throwGoRateLimited`, which already set the response's `Retry-After`): Go is fine, the
 * caller asked too often; else 502 (or the 5xx status of an `HttpError` a Go helper already threw). One envelope
 * for every BFF route.
 */
export function upstreamJsonError(err: unknown): Response {
	const status = isHttpError(err) ? err.status : upstreamStatus(err);
	if (status === 429) return jsonError(429, 'rate_limited', 'Too many requests');
	return status === 504
		? jsonError(504, 'upstream_timeout', 'Go API did not respond in time')
		: jsonError(status, 'upstream_unavailable', 'Go API is unreachable');
}
