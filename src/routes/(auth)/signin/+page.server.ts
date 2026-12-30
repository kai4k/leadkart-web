/**
 * Signin form action — replaces the legacy /auth/login +server.ts BFF
 * endpoint for the page flow. Form actions ARE BFF endpoints; running
 * server-side in adapter-node gives us cookie-set + redirect + typed
 * `form` prop in one place per SvelteKit canon (see "form actions" docs).
 *
 * Go's answer is mapped by `continueSignIn` (lib/server/signin-continuation.ts), which the second-factor
 * pages share. The branches (ADR 0053):
 *   1. 200 with must_change_password=true → redirect to /must-change-password
 *   2. 200 with must_change_password=false → redirect to /home (or ?next=)
 *   2b. 403 company_choice_required (ADR 0079: the right password of a person Active in several
 *      companies; no session yet) → any session cookies already in the browser cleared, Go's
 *      opaque choice token parked in the httpOnly `lk_company_choice` cookie, redirect to the
 *      company picker (`/choose-company`, ?next= kept)
 *   2c. 403 mfa_required / mfa_enrolment_required → Go's challenge parked in `lk_mfa`, redirect to
 *      `/signin/verify` or `/signin/setup`
 *   3. 423 locked → return fail() with `retryAfterSeconds` so the form
 *      renders a countdown; 429 and 503 service_busy → the same countdown in
 *      their own words; any other 401 → one uniform invalid-credentials
 *      message (no enumeration) with Go's `attempts_left` (1..9, sent the same
 *      for every address) as `attemptsLeft`; 403 tenant_suspended /
 *      tenant_not_active / account_suspended (sent only after the password was
 *      verified) → the suspended screen in the company's or the person's words.
 *
 * Progressive enhancement: works without JS (standard POST + redirect)
 * AND with JS (use:enhance keeps it on-page + updates `form` prop).
 *
 * Per ADR: docs/superpowers/specs/2026-05-20-bff-cookie-auth-adr.md
 */
import { validationFieldKeys } from '#lib/server/auth-errors.ts';
import { clearCompanyChoice, clearMfaChallenge, takeSigninNotice } from '#lib/server/cookies.ts';
import { callGoForAction, failForm, failOutage } from '#lib/server/form-action.ts';
import { deviceHashOf, deviceHeaders } from '#lib/server/device.ts';
import { goAuthFetch } from '#lib/server/go-fetch.ts';
import { safeRedirectPath } from '#lib/server/redirect.ts';
import { continueSignIn } from '#lib/server/signin-continuation.ts';
import { loginRequestSchema } from '#lib/features/auth/schemas.ts';
import type { Actions, PageServerLoad } from './$types';

/**
 * Why the person is here again (the session ended, the company cannot sign in, the password was
 * changed): the one-word notice the BFF left when it ended the session. Taken once: the cookie is
 * deleted with this answer, so a reload shows nothing. No call to Go.
 *
 * Arriving here also abandons a half-finished company choice ("Use a different account", Back, a
 * typed URL): the parked token is dropped so a later visit to the picker cannot open that person's
 * companies (review I-3). The browser sends that cookie only to the picker, so it is dropped always.
 * A half-finished second factor is dropped the same way.
 */
export const load: PageServerLoad = ({ cookies }) => {
	clearCompanyChoice(cookies);
	clearMfaChallenge(cookies);
	return { notice: takeSigninNotice(cookies) };
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const formData = await request.formData();
		const email = (formData.get('email') ?? '').toString();
		const password = (formData.get('password') ?? '').toString();

		// the browser's solved ALTCHA challenge, when it has one (Go ADR 0093: ignored while the setting is off)
		const captcha = (formData.get('captcha') ?? '').toString();

		const values = { email };

		const parsed = loginRequestSchema.safeParse({ email, password });
		if (!parsed.success) {
			return failForm(422, { values, fieldKeys: validationFieldKeys(parsed.error) });
		}

		// The known browser (device.ts): this email's cookie rides as X-Device-Token when the browser has one.
		const deviceHash = deviceHashOf(parsed.data.email);
		const call = await callGoForAction(() =>
			goAuthFetch('/v1/auth/login', {
				body: captcha ? { ...parsed.data, captcha } : parsed.data,
				headers: deviceHeaders(cookies, deviceHash)
			})
		);
		if (!call.ok) return failOutage(call, values);
		// every answer (the session, the company choice, the second factor, a refusal) is mapped in one place
		const next = safeRedirectPath(url.searchParams.get('next'), url.origin);
		return continueSignIn({ cookies, url }, call.resp, { values, next, deviceHash });
	}
};
