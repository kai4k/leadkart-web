/**
 * What happens after a sign-in step: the one mapping of Go's answer for the password, the second factor and the
 * enrolment confirmation. A success opens the session and redirects; a half-way answer (a company to choose, a code
 * to enter, a factor to set up) parks Go's opaque token and redirects; anything else is the form's own failure.
 */
import { redirect, type RequestEvent } from '@sveltejs/kit';
import { parseRetryAfter } from '#lib/api/api-errors.ts';
import { companyChoiceRequiredSchema, mfaChallengeSchema } from '#lib/features/auth/schemas.ts';
import { signInRefusalKey } from './auth-errors.ts';
import { establishSession, tokenPairSchema } from './auth-refresh.ts';
import {
	clearAuthCookies,
	clearMfaChallenge,
	setCompanyChoice,
	setMfaChallenge,
	setSigninNotice
} from './cookies.ts';
import { setChoiceRef, setMfaRef } from './device.ts';
import { failForm, failFromStatus, goFailureKey } from './form-action.ts';
import { readGoError } from './go-fetch.ts';
import { landingAfterSignIn, withNext } from './redirect.ts';

export type SignInContext = {
	/** What the form gives back on a refusal. Never a password or a code. */
	values?: Record<string, unknown>;
	/** The already-checked `?next=` path. */
	next: string | null;
	/** The hash of the email signing in (device.ts); null or absent when it is not known here. */
	deviceHash?: string | null;
};

type SignInEvent = Pick<RequestEvent, 'cookies' | 'url'>;

/**
 * Go's `attempts_left` on a wrong password or code: 1..9, sent the same for every address. The locking attempt is
 * the 423, so anything outside that range is not Go's number and is dropped.
 */
const MAX_ATTEMPTS_LEFT = 9;
const attemptsLeftOf = (value: unknown): number | undefined =>
	typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_ATTEMPTS_LEFT
		? value
		: undefined;

const MFA_STEPS: ReadonlyMap<string, '/signin/verify' | '/signin/setup'> = new Map([
	['mfa_required', '/signin/verify'],
	['mfa_enrolment_required', '/signin/setup']
]);

/** The statuses whose `Retry-After` the form counts down, each with its sentence. */
const WAITS: ReadonlyMap<number, string> = new Map([
	[423, 'auth.errors.accountLocked'],
	[429, 'auth.errors.rateLimitedWait'],
	[503, 'auth.errors.serviceBusyWait']
]);

/** The second factor took too long (or was used up): sign in again, told why once. */
export function restartSignIn(cookies: RequestEvent['cookies']): never {
	clearMfaChallenge(cookies);
	setSigninNotice(cookies, 'mfa_expired');
	redirect(303, '/signin');
}

/** Any non-2xx answer of a sign-in step. */
export async function refuseSignIn(event: SignInEvent, resp: Response, ctx: SignInContext) {
	const { cookies } = event;
	const { values, deviceHash } = ctx;
	const next = ctx.next ?? '/home';
	const retryAfterSeconds = parseRetryAfter(resp.headers.get('retry-after'));
	const body = await readGoError(resp);
	const code = body.error;
	const wait = WAITS.get(resp.status);
	// 423 is the lock; 429 is Go's limiter; 503 counts only for service_busy (the password-work gate)
	if (wait !== undefined && (resp.status !== 503 || code === 'service_busy')) {
		if (resp.status === 423 || retryAfterSeconds) {
			return failForm(resp.status, { values, formErrorKey: wait }, { retryAfterSeconds });
		}
		return resp.status === 503
			? failForm(503, { values, formErrorKey: goFailureKey(503, code) })
			: failFromStatus(resp, values);
	}
	if (resp.status === 401) {
		if (code === 'mfa_challenge_expired') restartSignIn(cookies);
		const attemptsLeft = attemptsLeftOf(body.attempts_left);
		const extra = attemptsLeft === undefined ? {} : { attemptsLeft };
		// a wrong code is not a lost session: 400, and the challenge stays for the next try
		if (code === 'mfa_code_invalid') {
			return failForm(400, { values, formErrorKey: goFailureKey(400, code) }, extra);
		}
		// unknown email, wrong password and a malformed email all answer the same 401: one copy
		return failForm(401, { values, formErrorKey: 'auth.errors.invalidCredentials' }, extra);
	}
	// Go ADR 0093: refused before the password is looked at; the browser solves a new challenge for the next try
	if (code === 'captcha_required' || code === 'captcha_invalid') {
		return failForm(422, { values, formErrorKey: goFailureKey(422, code) });
	}
	if (resp.status !== 403) return failFromStatus(resp, values);
	// ADR 0079: the right password (and factor) of a person Active in several companies; no session yet. Only Go's
	// opaque token is kept. A session already in this browser ends here, as a 200 would have replaced it.
	if (code === 'company_choice_required') {
		const choice = companyChoiceRequiredSchema.safeParse(body);
		if (!choice.success) return failForm(502, { values, formErrorKey: 'auth.errors.unexpected' });
		clearAuthCookies(cookies);
		setCompanyChoice(cookies, choice.data.company_choice_token, choice.data.expires_at);
		if (deviceHash) setChoiceRef(cookies, deviceHash, choice.data.company_choice_token);
		redirect(303, withNext('/choose-company', next));
	}
	const step = code === undefined ? undefined : MFA_STEPS.get(code);
	if (step !== undefined) {
		const challenge = mfaChallengeSchema.safeParse(body);
		if (!challenge.success)
			return failForm(502, { values, formErrorKey: 'auth.errors.unexpected' });
		clearAuthCookies(cookies);
		setMfaChallenge(cookies, challenge.data.mfa_token, challenge.data.expires_at);
		if (deviceHash) setMfaRef(cookies, deviceHash, challenge.data.mfa_token);
		redirect(303, withNext(step, next));
	}
	// Go answers these only AFTER the password was verified, so naming the state tells a stranger nothing.
	const refusal = signInRefusalKey(code);
	return refusal ? failForm(403, { values, formErrorKey: refusal }) : failFromStatus(resp, values);
}

/** A sign-in step's answer: 200 opens the session and redirects, everything else is `refuseSignIn`. */
export async function continueSignIn(event: SignInEvent, resp: Response, ctx: SignInContext) {
	if (!resp.ok) return refuseSignIn(event, resp, ctx);
	const tokens = tokenPairSchema.safeParse(await resp.json().catch(() => null));
	if (!tokens.success) {
		return failForm(502, { values: ctx.values, formErrorKey: 'auth.errors.unexpected' });
	}
	// device_token: stored per email by establishSession, never handed to the browser (the action only redirects)
	establishSession(event.cookies, tokens.data, ctx.deviceHash ?? null);
	clearMfaChallenge(event.cookies);
	redirect(303, landingAfterSignIn(tokens.data.must_change_password, ctx.next ?? '/home'));
}
