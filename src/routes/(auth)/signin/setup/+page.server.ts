/**
 * Setting up the second factor at sign-in: the secret to scan or type, then the first code. Go's confirmation
 * answers with the recovery codes AND the session (or the company choice); this action keeps the session server
 * side and hands the page only the codes and where to go next. The codes are shown once: a reload of this page
 * reads the `done:` marker and says so.
 */
import { redirect } from '@sveltejs/kit';
import { normaliseCode } from '#lib/features/auth/mfa.ts';
import { mfaEnrolmentConfirmationSchema, mfaSecretSchema } from '#lib/features/auth/schemas.ts';
import { establishSession, tokenPairSchema } from '#lib/server/auth-refresh.ts';
import {
	clearAuthCookies,
	clearMfaChallenge,
	readMfaChallenge,
	readMfaDone,
	setCompanyChoice,
	setMfaDone,
	type MfaDoneNext
} from '#lib/server/cookies.ts';
import { deviceHeaders, readMfaRef, setChoiceRef } from '#lib/server/device.ts';
import { callGoForAction, failForm, failOutage, goFailureKey } from '#lib/server/form-action.ts';
import { goAuthFetch, readGoError } from '#lib/server/go-fetch.ts';
import { refuseSignIn, restartSignIn } from '#lib/server/signin-continuation.ts';
import type { Actions, PageServerLoad } from './$types';

export type EnrolmentConfirmed = { recoveryCodes: string[]; next: MfaDoneNext };

const unavailable = (errorKey: string) => ({ state: 'unavailable' as const, errorKey });

export const load: PageServerLoad = async ({ cookies, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store' });
	const token = readMfaChallenge(cookies);
	if (!token) {
		const next = readMfaDone(cookies);
		if (next) return { state: 'done' as const, next };
		redirect(303, '/signin');
	}
	// A GET that calls Go with a POST, safe to repeat: Go creates the pending factor on the first call and answers the
	// SAME one on every later call with this mfa_token (openapi: login/mfa/enrolment), so a reload or a preload shows
	// the same secret and changes nothing more. Nothing links here: only a redirect from a sign-in step arrives.
	const call = await callGoForAction(() =>
		goAuthFetch('/v1/auth/login/mfa/enrolment', { body: { mfa_token: token } })
	);
	if (!call.ok) return unavailable(call.key);
	const resp = call.resp;
	if (!resp.ok) {
		const code = (await readGoError(resp)).error;
		if (code === 'mfa_challenge_expired') restartSignIn(cookies);
		return unavailable(goFailureKey(resp.status, code));
	}
	const secret = mfaSecretSchema.safeParse(await resp.json().catch(() => null));
	if (!secret.success) return unavailable('auth.errors.unexpected');
	return {
		state: 'enrol' as const,
		secret: secret.data.secret,
		otpauthUri: secret.data.otpauth_uri
	};
};

export const actions: Actions = {
	confirm: async ({ request, cookies, url }) => {
		const formData = await request.formData();
		const token = readMfaChallenge(cookies);
		if (!token) redirect(303, '/signin');
		const typed = normaliseCode((formData.get('code') ?? '').toString());
		if (typed?.kind !== 'totp') {
			return failForm(422, { fieldKeys: { code: 'auth.errors.mfaTotpFormat' } });
		}

		const deviceHash = readMfaRef(cookies, token) ?? null;
		const call = await callGoForAction(() =>
			goAuthFetch('/v1/auth/login/mfa/enrolment/confirmation', {
				body: { mfa_token: token, code: typed.code },
				headers: deviceHeaders(cookies, deviceHash ?? undefined)
			})
		);
		if (!call.ok) return failOutage(call);
		const resp = call.resp;
		if (!resp.ok) return refuseSignIn({ cookies, url }, resp, { next: null, deviceHash });

		const unexpected = () => failForm(502, { formErrorKey: 'auth.errors.unexpected' });
		const body = mfaEnrolmentConfirmationSchema.safeParse(await resp.json().catch(() => null));
		if (!body.success) return unexpected();
		const { recovery_codes: recoveryCodes, session, company_choice: choice } = body.data;
		let next: MfaDoneNext;
		if (session) {
			const tokens = tokenPairSchema.safeParse(session);
			if (!tokens.success) return unexpected();
			establishSession(cookies, tokens.data, deviceHash);
			next = tokens.data.must_change_password ? '/must-change-password' : '/home';
		} else if (choice) {
			clearAuthCookies(cookies);
			setCompanyChoice(cookies, choice.company_choice_token, choice.expires_at);
			if (deviceHash) setChoiceRef(cookies, deviceHash, choice.company_choice_token);
			next = '/choose-company';
		} else {
			return unexpected();
		}
		clearMfaChallenge(cookies);
		setMfaDone(cookies, next);
		return { recoveryCodes, next } satisfies EnrolmentConfirmed;
	}
};
