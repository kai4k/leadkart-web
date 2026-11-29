/**
 * Forgot-password form action — replaces the browser-side
 * `requestPasswordReset()` fetch wrapper for the page flow.
 *
 * BFF preserved: this action runs server-side in adapter-node, calls
 * Go's POST /api/v1/auth/request-password-reset directly, and returns
 * a typed `form` prop.
 *
 * Anti-enumeration: Go returns 204 regardless of whether the email is
 * registered (Auth0/Okta canon). The action returns `submitted: true`
 * (with the address as typed) on any 2xx so the form shows identical
 * success copy either way.
 *
 * Wait: Go's 429 carries Retry-After (whole seconds, at most 12; BFF_API_CHANGES 4p A-4). The action
 * answers `auth.errors.rateLimitedWait` with it as `retryAfterSeconds` (parseRetryAfter: seconds or an
 * HTTP-date, held to its 24 h ceiling), the countdown sign-in shows; no usable number is the plain
 * rate-limited line and no key.
 */
import { parseRetryAfter } from '#lib/api/errors.ts';
import { lookupEmailField } from '#lib/api/request-schema.ts';
import { fieldValidationKeys } from '#lib/server/auth-errors.ts';
import { callGoForAction, failForm, failFromStatus, failOutage } from '#lib/server/form-action.ts';
import { goAuthFetch } from '#lib/server/go.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request }) => {
		const formData = await request.formData();
		const email = (formData.get('email') ?? '').toString();

		const values = { email };

		const parsed = lookupEmailField.safeParse(email);
		if (!parsed.success) {
			return failForm(422, { values, fieldKeys: fieldValidationKeys('email', parsed.error) });
		}

		const call = await callGoForAction(() =>
			goAuthFetch('/v1/auth/request-password-reset', { body: { email: parsed.data } })
		);
		if (!call.ok) return failOutage(call, values);
		const resp = call.resp;

		// Go answers 204 for every email, registered or not (even malformed or an
		// internal error), so the only non-2xx it can send here are transport-level:
		// the IP rate limiter (429) or a gateway fault. Anything else reads as sent.
		if (resp.status === 429) {
			const retryAfterSeconds = parseRetryAfter(resp.headers.get('retry-after'));
			// with Go's number the form counts it down in the words sign-in uses; without one, the plain line
			return retryAfterSeconds
				? failForm(
						429,
						{ values, formErrorKey: 'auth.errors.rateLimitedWait' },
						{ retryAfterSeconds }
					)
				: failFromStatus(resp, values);
		}
		if (resp.status >= 500) {
			return failFromStatus(resp, values);
		}

		// The address as typed goes back (never anything Go knows): the "Check your email" screen names it on a page
		// reached without JavaScript too. The same answer for every address, so it tells nothing.
		return { submitted: true, values };
	}
};
