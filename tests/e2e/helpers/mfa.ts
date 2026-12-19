/**
 * The second factor at sign-in, for the specs that reach it: the login's `403 mfa_required` /
 * `403 mfa_enrolment_required`, the enrolment's secret, and a challenge already parked (the `lk_mfa` cookie the
 * sign-in action sets) so a spec can open `/signin/verify` or `/signin/setup` directly.
 */
import type { BrowserContext } from '@playwright/test';
import { ErrorResponse, MfaSecretResponse } from '../../../src/lib/api/generated/contract/auth.ts';
import { fake } from '../../support/fake/playwright.ts';
import { registerMocks, type MockFixture } from './mock.ts';
import { appOrigin } from './worker-ports.ts';

/** Go's opaque challenge: the specs only check that it travels back unchanged. */
export const MFA_TOKEN = 'e2e-mfa-challenge-token';
export const MFA_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
export const RECOVERY_CODES = Array.from({ length: 10 }, (_, i) => `abcde-fgh2${'abcdefghij'[i]}`);

const inFiveMinutes = () => new Date(Date.now() + 300_000).toISOString();

/** The login refusing to open a session until the second factor is answered (or set up). */
export function mfaRequired(
	error: 'mfa_required' | 'mfa_enrolment_required' = 'mfa_required'
): MockFixture {
	return {
		method: 'POST',
		path: '/api/v1/auth/login',
		status: 403,
		body: fake(ErrorResponse, {
			status: 403,
			error,
			mfa_token: MFA_TOKEN,
			expires_at: inFiveMinutes()
		})
	};
}

/** Go's pending secret for the parked challenge. */
export function enrolmentSecret(): MockFixture {
	return {
		method: 'POST',
		path: '/api/v1/auth/login/mfa/enrolment',
		status: 200,
		body: fake(MfaSecretResponse, {
			secret: MFA_SECRET,
			otpauth_uri: `otpauth://totp/LeadKart:test%40example.com?secret=${MFA_SECRET}&issuer=LeadKart`
		})
	};
}

/** A challenge already parked in the browser, as the sign-in action leaves it. */
export async function parkMfaChallenge(context: BrowserContext): Promise<void> {
	await context.addCookies([
		{
			name: 'lk_mfa',
			value: MFA_TOKEN,
			domain: new URL(appOrigin()).hostname,
			path: '/signin',
			httpOnly: true,
			sameSite: 'Strict'
		}
	]);
	await registerMocks([enrolmentSecret()]);
}
