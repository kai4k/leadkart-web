/**
 * Signin form action — replaces the legacy /auth/login +server.ts BFF
 * endpoint for the page flow. Form actions ARE BFF endpoints; running
 * server-side in adapter-node gives us cookie-set + redirect + typed
 * `form` prop in one place per SvelteKit canon (see "form actions" docs).
 *
 * Three post-submit branches (per ADR 0053, unchanged):
 *   1. 200 with must_change_password=true → redirect to /must-change-password
 *   2. 200 with must_change_password=false → redirect to /home (or ?next=)
 *   2b. 403 company_choice_required (ADR 0079: the right password of a person Active in several
 *      companies; no session yet) → any session cookies already in the browser cleared, Go's
 *      opaque choice token parked in the httpOnly `lk_company_choice` cookie, redirect to the
 *      company picker (`/choose-company`, ?next= kept)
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
import { redirect } from '@sveltejs/kit';
import { parseRetryAfter } from '#lib/api/errors.ts';
import { signInRefusalKey, validationFieldKeys } from '#lib/server/auth-errors.ts';
import {
	clearAuthCookies,
	clearCompanyChoice,
	setCompanyChoice,
	takeSigninNotice
} from '#lib/server/cookies.ts';
import {
	callGoForAction,
	failForm,
	failFromStatus,
	failOutage,
	goFailureKey
} from '#lib/server/form-action.ts';
import { deviceHashOf, deviceHeaders, setChoiceRef } from '#lib/server/device.ts';
import { goAuthFetch, readGoError } from '#lib/server/go.ts';
import { establishSession, tokenPairSchema } from '#lib/server/auth-refresh.ts';
import { landingAfterSignIn, safeRedirectPath, withNext } from '#lib/server/redirect.ts';
import { companyChoiceRequiredSchema, loginRequestSchema } from '#lib/features/auth/schemas.ts';
import type { Actions, PageServerLoad } from './$types';

/**
 * Why the person is here again (the session ended, the company cannot sign in, the password was
 * changed): the one-word notice the BFF left when it ended the session. Taken once: the cookie is
 * deleted with this answer, so a reload shows nothing. No call to Go.
 *
 * Arriving here also abandons a half-finished company choice ("Use a different account", Back, a
 * typed URL): the parked token is dropped so a later visit to the picker cannot open that person's
 * companies (review I-3). The browser sends that cookie only to the picker, so it is dropped always.
 */
export const load: PageServerLoad = ({ cookies }) => {
	clearCompanyChoice(cookies);
	return { notice: takeSigninNotice(cookies) };
};

/**
 * Go's `attempts_left` on a wrong password (BFF_API_CHANGES 4p A-3): 1..9, present for every address
 * with the same countdown, so it says nothing about whether an account exists. The locking attempt is
 * the 423, never a 401 with 0, so anything outside 1..9 is not Go's number and is dropped.
 */
const MAX_ATTEMPTS_LEFT = 9;
const attemptsLeftOf = (value: unknown): number | undefined =>
	typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_ATTEMPTS_LEFT
		? value
		: undefined;

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const formData = await request.formData();
		const email = (formData.get('email') ?? '').toString();
		const password = (formData.get('password') ?? '').toString();

		const values = { email };

		const parsed = loginRequestSchema.safeParse({ email, password });
		if (!parsed.success) {
			return failForm(422, { values, fieldKeys: validationFieldKeys(parsed.error) });
		}

		// The known browser (device.ts): this email's cookie rides as X-Device-Token when the browser has one.
		const deviceHash = deviceHashOf(parsed.data.email);
		const call = await callGoForAction(() =>
			goAuthFetch('/v1/auth/login', {
				body: parsed.data,
				headers: deviceHeaders(cookies, deviceHash)
			})
		);
		if (!call.ok) return failOutage(call, values);
		const resp = call.resp;

		if (!resp.ok) {
			// Go: 423 account_locked (+ Retry-After) is the one deliberate difference;
			// unknown email, wrong password and a malformed email all answer the same
			// 401 invalid_credentials, so there is one copy for all of them.
			const retryAfterSeconds = parseRetryAfter(resp.headers.get('retry-after'));
			if (resp.status === 423) {
				return failForm(
					423,
					{ values, formErrorKey: 'auth.errors.accountLocked' },
					{ retryAfterSeconds }
				);
			}
			if (resp.status === 401) {
				const attemptsLeft = attemptsLeftOf((await readGoError(resp)).attempts_left);
				return failForm(
					401,
					{ values, formErrorKey: 'auth.errors.invalidCredentials' },
					attemptsLeft === undefined ? undefined : { attemptsLeft }
				);
			}
			// 429 is Go's rate limiter (rate_limited + Retry-After): the form counts the wait down.
			if (resp.status === 429) {
				return retryAfterSeconds
					? failForm(
							429,
							{ values, formErrorKey: 'auth.errors.rateLimitedWait' },
							{ retryAfterSeconds }
						)
					: failFromStatus(resp, values);
			}
			const body = await readGoError(resp);
			const code = body.error;
			// 403 company_choice_required (ADR 0079): the password was right and the person is Active in
			// more than one company; no session was opened. Only Go's opaque token is kept (httpOnly, the
			// picker's path only, never in the page or a URL); the picker reads the companies from Go. A session
			// already in this browser (another person's, or this one's) ends here, as a 200 would have replaced it:
			// the choice never sits beside it, so that session's "Switch company" can never list these companies.
			if (resp.status === 403 && code === 'company_choice_required') {
				const choice = companyChoiceRequiredSchema.safeParse(body);
				if (!choice.success)
					return failForm(502, { values, formErrorKey: 'auth.errors.unexpected' });
				clearAuthCookies(cookies);
				setCompanyChoice(cookies, choice.data.company_choice_token, choice.data.expires_at);
				// the choice step sends the same email's cookie (the hash only is parked with the token)
				setChoiceRef(cookies, deviceHash, choice.data.company_choice_token);
				const next = safeRedirectPath(url.searchParams.get('next'), url.origin);
				throw redirect(303, withNext('/choose-company', next));
			}
			// 403 tenant_suspended / tenant_not_active / account_suspended: Go answers these only AFTER
			// the password was verified, so naming the company's or the person's state tells a stranger
			// nothing. Not a wrong password, and nothing to retry.
			const companyRefusal = resp.status === 403 ? signInRefusalKey(code) : undefined;
			if (companyRefusal) return failForm(403, { values, formErrorKey: companyRefusal });
			// 503 service_busy (+ Retry-After): the password-work gate was full. Nothing was done or
			// counted, and Go answers it on every branch, so it says nothing about the account.
			if (resp.status === 503 && code === 'service_busy') {
				return retryAfterSeconds
					? failForm(
							503,
							{ values, formErrorKey: 'auth.errors.serviceBusyWait' },
							{ retryAfterSeconds }
						)
					: failForm(503, { values, formErrorKey: goFailureKey(503, code) });
			}
			return failFromStatus(resp, values);
		}

		const parsedTokens = tokenPairSchema.safeParse(await resp.json().catch(() => null));
		if (!parsedTokens.success) {
			return failForm(502, { values, formErrorKey: 'auth.errors.unexpected' });
		}
		const tokens = parsedTokens.data;
		// device_token: stored per email by establishSession, never handed to the browser (this action only redirects)
		establishSession(cookies, tokens, deviceHash);

		const next = safeRedirectPath(url.searchParams.get('next'), url.origin);
		// SvelteKit form actions throw redirect() to navigate post-action.
		throw redirect(303, landingAfterSignIn(tokens.must_change_password, next));
	}
};
