/**
 * POST /api/auth/step-up { code }: confirm the second factor of the signed-in session. 204 with a new access cookie,
 * or Go's refusal as JSON (403 `mfa_code_invalid` with `attempts_left`, 423, 429). CSRF enforced.
 */
import type { RequestEvent } from '@sveltejs/kit';
import { SESSION_EXPIRED_CODE, SESSION_RENEWAL_FAILED_MESSAGE } from '#lib/api/api-errors.ts';
import { stepUp } from '#lib/server/auth-refresh.ts';
import { ACCESS_COOKIE, sessionEnded, sessionRenewalPending } from '#lib/server/cookies.ts';
import { assertCsrf } from '#lib/server/csrf.ts';
import { jsonError, upstreamJsonError } from '#lib/server/json-error-response.ts';

const sessionExpired = (): Response =>
	jsonError(401, SESSION_EXPIRED_CODE, 'Your session has expired');

export async function POST(event: RequestEvent): Promise<Response> {
	const { cookies, request } = event;
	// An ended session is reported as one, before CSRF (the rejected refresh deleted lk_csrf too).
	if (sessionEnded(cookies)) return sessionExpired();
	const csrfFail = assertCsrf(event);
	if (csrfFail) return csrfFail;
	if (!cookies.get(ACCESS_COOKIE())) {
		return sessionRenewalPending(cookies)
			? jsonError(503, 'refresh_unavailable', SESSION_RENEWAL_FAILED_MESSAGE)
			: sessionExpired();
	}
	const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
	const code = typeof body?.code === 'string' ? body.code.trim() : '';
	if (!code) return jsonError(400, 'invalid_body', 'A code is required');
	try {
		const outcome = await stepUp(cookies, code);
		return outcome.ok ? new Response(null, { status: 204 }) : outcome.response;
	} catch (err) {
		return upstreamJsonError(err);
	}
}
