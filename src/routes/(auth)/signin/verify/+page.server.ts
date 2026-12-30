/**
 * The second factor at sign-in: the authenticator's code or a recovery code, against the challenge parked in the
 * httpOnly `lk_mfa` cookie by the password step. No challenge, nothing to verify: back to sign-in.
 */
import { redirect } from '@sveltejs/kit';
import { normaliseCode } from '#lib/features/auth/mfa.ts';
import { readMfaChallenge } from '#lib/server/cookies.ts';
import { deviceHeaders, readMfaRef } from '#lib/server/device.ts';
import { callGoForAction, failForm, failOutage } from '#lib/server/form-action.ts';
import { goAuthFetch } from '#lib/server/go-fetch.ts';
import { safeRedirectPath } from '#lib/server/redirect.ts';
import { continueSignIn } from '#lib/server/signin-continuation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ cookies }) => {
	if (!readMfaChallenge(cookies)) redirect(303, '/signin');
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const formData = await request.formData();
		const token = readMfaChallenge(cookies);
		if (!token) redirect(303, '/signin');
		const typed = normaliseCode((formData.get('code') ?? '').toString());
		if (!typed) return failForm(422, { fieldKeys: { code: 'auth.errors.mfaCodeFormat' } });

		// the email of the password step: its known-browser token rides on this step too
		const deviceHash = readMfaRef(cookies, token) ?? null;
		const call = await callGoForAction(() =>
			goAuthFetch('/v1/auth/login/mfa', {
				body: { mfa_token: token, code: typed.code },
				headers: deviceHeaders(cookies, deviceHash ?? undefined)
			})
		);
		if (!call.ok) return failOutage(call);
		const next = safeRedirectPath(url.searchParams.get('next'), url.origin);
		return continueSignIn({ cookies, url }, call.resp, { next, deviceHash });
	}
};
