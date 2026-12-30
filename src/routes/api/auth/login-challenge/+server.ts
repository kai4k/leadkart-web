/**
 * GET /api/auth/login-challenge: the sign-in captcha challenge (Go ADR 0093), before a session, so the generic proxy
 * (it needs an access cookie) cannot carry it. Only the app's own pages may ask: each answer is one of the address's
 * limited challenges. Go's challenge and its refusals (404 no key set, 429 with `Retry-After`) pass through
 * unchanged, since Go checks its own signature over every field; a failing or garbled upstream is a 502. This
 * handler reads and writes no cookie, and the form's call sends none.
 */
import type { RequestHandler } from './$types';
import { jsonError, upstreamJsonError } from '#lib/server/json-error-response.ts';
import { goAuthFetch } from '#lib/server/proxy.ts';
import { sameOriginSite } from '#lib/server/same-origin.ts';

export const GET: RequestHandler = async ({ request }) => {
	if (sameOriginSite(request.headers, { typed: true }) === false) {
		return jsonError(403, 'cross_origin', 'This comes from the app itself');
	}
	try {
		const answer = await goAuthFetch('/v1/auth/login/challenges', { method: 'GET' });
		const isJson = answer.headers.get('content-type')?.includes('json') ?? false;
		if (answer.status >= 500 || (!isJson && answer.status !== 429)) {
			return jsonError(502, 'upstream_unavailable', 'Go API is unreachable');
		}
		const headers = new Headers({
			'content-type': 'application/json',
			'cache-control': 'no-store'
		});
		const retryAfter = answer.headers.get('retry-after');
		if (retryAfter !== null) headers.set('retry-after', retryAfter);
		return new Response(answer.body, { status: answer.status, headers });
	} catch (err) {
		return upstreamJsonError(err);
	}
};
