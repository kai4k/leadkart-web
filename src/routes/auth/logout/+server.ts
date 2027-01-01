/**
 * BFF logout endpoint — POST /auth/logout
 *
 * 1. CSRF-verified — caller must echo the lk_csrf cookie back as
 *    X-CSRF-Token. Otherwise a cross-site `<img src=/auth/logout>`
 *    could force-logout the user. Without JavaScript (the error page's
 *    sign-out form) the same value comes as the form field `csrf`; it is held to
 *    the same equal-to-cookie rule, and SvelteKit's origin check (`csrf.trustedOrigins`
 *    is unset, so it is on) refuses a cross-site form POST before this runs.
 *    There is no GET logout.
 * 2. Best-effort end of a held impersonation session at Go, while the operator's
 *    access cookie is still here (its DELETE needs the operator's token; Go's
 *    logout revokes the refresh family, not the session's token).
 * 3. Best-effort revoke against Go (a failure is logged; the sign-out stays local).
 * 4. Cookies unconditionally cleared — operator scope cookie included.
 *
 * Per ADR: docs/superpowers/specs/2026-05-20-bff-cookie-auth-adr.md
 */

import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { endHeldImpersonation, goAuthFetch } from '#lib/server/go-fetch.ts';
import { clearAuthCookies, REFRESH_COOKIE } from '#lib/server/cookies.ts';
import { clearOperatorScope } from '#lib/server/scope.ts';
import { assertCsrf } from '#lib/server/csrf.ts';
import { log } from '#lib/server/log.ts';

const isFormPost = (request: Request): boolean => {
	const type = request.headers.get('content-type') ?? '';
	return (
		type.startsWith('application/x-www-form-urlencoded') || type.startsWith('multipart/form-data')
	);
};

export const POST: RequestHandler = async (event) => {
	// A browser form post (no header possible) carries the token in the body.
	const form = isFormPost(event.request) ? await event.request.formData().catch(() => null) : null;
	const field = form?.get('csrf');
	const csrfFail = assertCsrf(event, typeof field === 'string' ? field : undefined);
	if (csrfFail) return csrfFail;

	// Never only dropped: the session's token keeps company-admin authority until its expiry (best effort, never throws).
	await endHeldImpersonation(event.cookies);

	const refresh = event.cookies.get(REFRESH_COOKIE);
	if (refresh) {
		await goAuthFetch('/v1/auth/logout', { body: { refresh_token: refresh } }).then(
			(response) => {
				if (!response.ok) log('warn', 'sign-out revoke refused', { status: response.status });
			},
			() => {
				// Logout is local even if Go is unreachable; goAuthFetch logged it.
			}
		);
	}

	clearAuthCookies(event.cookies);
	clearOperatorScope(event.cookies);

	// The form post navigated here: send the browser on. The fetch caller reads the JSON.
	if (form) redirect(303, '/signin');
	return Response.json({ ok: true });
};
