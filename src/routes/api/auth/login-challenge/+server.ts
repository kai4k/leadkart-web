/**
 * GET /api/auth/login-challenge: the sign-in captcha challenge (Go ADR 0093), before a session, so the generic proxy
 * (it needs an access cookie) cannot carry it. Go's answer passes through unchanged: Go checks its own signature over
 * every field of the challenge, and its refusals (404 no key set, 429) are the browser's to read. No cookie is read
 * or written.
 */
import { upstreamJsonError } from '#lib/server/http.ts';
import { goAuthFetch } from '#lib/server/proxy.ts';

export async function GET(): Promise<Response> {
	try {
		const answer = await goAuthFetch('/v1/auth/login/challenges', { method: 'GET' });
		return new Response(answer.body, {
			status: answer.status,
			headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
		});
	} catch (err) {
		return upstreamJsonError(err);
	}
}
