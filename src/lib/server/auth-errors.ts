/**
 * One mapping for every Go password error (change, forced change).
 * Codes are Go's `error` values: leadkart-go internal/identity/ports/errcodes.go.
 * `invalid_body` (undecodable JSON) is deliberately not mapped: it is a bug,
 * not something the user can fix, so callers show the generic message.
 */
import type { Cookies } from '@sveltejs/kit';
import type { z } from 'zod';
import { changePasswordSchema } from '#lib/features/auth/schemas.ts';
import { endSession } from './auth-refresh.ts';
import { goFetch, readGoFailure } from './go-fetch.ts';
import { callGoForAction, goFailureKey } from './form-action.ts';

/** 422: the password does not satisfy the tenant's policy; `errors.new_password` lists the unmet rule codes. */
const PASSWORD_POLICY_VIOLATION = 'password_policy_violation';

/**
 * The field a Go password refusal is about, and its sentence. `null` = no field is to blame (a busy
 * service, a rate limit, a bug): the caller shows a banner.
 *
 * A policy violation maps here to the one "does not meet the rules" line: that is what a caller
 * shows when it reads the code alone. `changePasswordViaGo` goes further and names the unmet rule
 * Go lists under the field.
 */
export function passwordErrorKey(
	status: number,
	code: string | undefined
): { field: 'new' | 'current'; key: string } | null {
	if (status === 401 && code === 'incorrect_current_password')
		return { field: 'current', key: 'account.security.changePassword.errors.incorrectCurrent' };
	if (code === 'password_breached')
		return { field: 'new', key: 'account.security.changePassword.errors.breached' };
	if (code === 'password_same_as_current')
		return { field: 'new', key: 'account.security.changePassword.errors.same' };
	if (code === 'invalid_password')
		return { field: 'new', key: 'account.security.changePassword.errors.weak' };
	if (code === PASSWORD_POLICY_VIOLATION)
		return { field: 'new', key: 'account.security.changePassword.newPasswordHint' };
	return null;
}

/**
 * Go's "the password was right, but this sign-in is off" answers (403; leadkart-go
 * internal/identity/ports/http.go handleLogin; BFF_API_CHANGES 4p A-2): the company's two and the
 * person's own (deactivated or globally suspended), each with its sentence. Sign-in's own lines: never
 * the operator-scope `errors.code.tenant_not_active` ("This tenant is not active. Changes are disabled.").
 * The company choice and the switch (ADR 0079) answer the same 403s as the login, so both actions read them here.
 */
const SIGN_IN_REFUSAL_KEYS: ReadonlyMap<string, string> = new Map([
	['tenant_suspended', 'auth.errors.tenantSuspended'],
	['tenant_not_active', 'auth.errors.tenantNotActive'],
	['account_suspended', 'auth.errors.accountSuspended'],
	// ADR 0078: the right password, but a temporary one an admin set that outlived its 24 hours. A line on the
	// form (ask the admin to reset it again), not a suspended screen (SigninForm shows only the three above as one).
	['temporary_password_expired', 'auth.errors.temporaryPasswordExpired'],
	// review M7 (BFF_API_CHANGES 5p): the right password, but the person's every current membership is switched off.
	// Their company did it, so the line sends them to its admin (a person who only left companies stays a 401).
	['membership_switched_off', 'auth.errors.membershipSwitchedOff']
]);

/** The sentence of one of Go's after-the-password 403 codes, or undefined for any other code. */
export function signInRefusalKey(code: string | undefined): string | undefined {
	return code === undefined ? undefined : SIGN_IN_REFUSAL_KEYS.get(code);
}

/**
 * The i18n key for a failed pre-auth / credential field, by what the schema objected to. The same
 * table serves the sign-in field, so "email too long" is worded once.
 */
const FIELD_ISSUE_KEYS: Record<string, Record<string, string>> = {
	email: {
		too_small: 'auth.errors.emailRequired',
		too_big: 'auth.errors.emailTooLong',
		invalid_format: 'form.errors.emailInvalid'
	},
	password: {
		too_small: 'auth.errors.passwordRequired',
		too_big: 'auth.errors.passwordTooLong'
	}
};

function issueKey(field: string, code: string): string {
	return FIELD_ISSUE_KEYS[field]?.[code] ?? 'auth.errors.validation';
}

/** `field -> i18n key` for the first issue of each failed field of an object request schema. */
export function validationFieldKeys(error: z.ZodError): Record<string, string> {
	const out: Record<string, string> = {};
	for (const issue of error.issues) {
		const field = String(issue.path[0] ?? '');
		if (field && !(field in out)) out[field] = issueKey(field, issue.code);
	}
	return out;
}

/** What `failForm` takes beyond the status: the field keys, a field's API code, and the banner key. */
export type PasswordFormFailure = {
	status: number;
	parts: {
		fieldKeys?: Record<string, string>;
		fieldMessages?: Record<string, string>;
		formErrorKey?: string;
	};
};

/**
 * The one change-password action body (forced change and settings): check the confirmation,
 * validate, call Go, map its answer. Each action adds only its own field names and where the
 * person goes on success. A redirect from goFetch (session over) propagates; every other failure
 * is a form error so the typed password survives.
 *
 * `ok: true` means the password is changed AND the session in this browser has been ended (the
 * owner's ruling: after a password change the person signs in again): the caller redirects to
 * sign-in and does nothing else with the cookies.
 */
export async function changePasswordViaGo(
	cookies: Cookies,
	input: { current: string; next: string; confirm: string }
): Promise<{ ok: true } | ({ ok: false } & PasswordFormFailure)> {
	if (input.next !== input.confirm) {
		return {
			ok: false,
			status: 422,
			parts: { fieldKeys: { confirm: 'account.security.changePassword.errors.mismatch' } }
		};
	}

	const parsed = changePasswordSchema.safeParse({
		current_password: input.current,
		new_password: input.next
	});
	if (!parsed.success) {
		const tooLong = (field: string) =>
			parsed.error.issues.some((i) => i.path[0] === field && i.code === 'too_big');
		const failed = new Set(parsed.error.issues.map((i) => i.path[0]));
		return {
			ok: false,
			status: 422,
			parts: {
				fieldKeys: {
					...(failed.has('current_password') && {
						current: tooLong('current_password')
							? 'auth.errors.passwordTooLong'
							: 'auth.errors.currentPasswordRequired'
					}),
					...(failed.has('new_password') && {
						new: tooLong('new_password')
							? 'auth.errors.passwordTooLong'
							: 'account.security.changePassword.newPasswordHint'
					})
				}
			}
		};
	}

	// Any 401 goFetch returns here is a wrong current password (an expiry 401 is refreshed).
	const call = await callGoForAction(() =>
		goFetch(cookies, '/v1/auth/change-password', {
			method: 'POST',
			body: JSON.stringify(parsed.data),
			scoped: false
		})
	);
	if (!call.ok) return { ok: false, status: call.status, parts: { formErrorKey: call.key } };
	const resp = call.resp;
	if (resp.ok) {
		// Go revoked EVERY session of this person with the change, this one included: the cookies the
		// browser holds are dead. End the session here (what sign-out clears) and leave the sign-in
		// page the reason; the action only has to send the person there. Never a refresh.
		endSession(cookies, 'password_changed');
		return { ok: true };
	}

	const failure = await readGoFailure(resp);
	const { status, code } = failure;
	// 422 password_policy_violation: Go lists the unmet rule codes under `new_password`. The first is
	// the field's message (a rule code is a catalogue entry: `fieldMessageText`); the hint under the
	// field states the whole policy. Only the code travels, never Go's sentence.
	const rule = code === PASSWORD_POLICY_VIOLATION ? failure.fields.new_password : undefined;
	if (rule !== undefined) return { ok: false, status, parts: { fieldMessages: { new: rule } } };

	const mapped = passwordErrorKey(status, code);
	if (mapped) return { ok: false, status, parts: { fieldKeys: { [mapped.field]: mapped.key } } };
	// No field to blame: the line of the code when the table has one (503 service_busy: "The service
	// is busy.", 403 impersonation_not_allowed), else of the status class (429, 5xx).
	return { ok: false, status, parts: { formErrorKey: goFailureKey(status, code) } };
}
