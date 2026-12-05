// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { passwordErrorKey } from '#lib/server/auth-errors.ts';

/**
 * Go's password answers (leadkart-go internal/identity/ports/http.go: handleChangePassword; codes in
 * errcodes.go) as status + code -> the field and its sentence. The forced change and the settings change
 * are the same call. Rule codes of a policy violation travel as field messages and are covered with the
 * actions (password-actions.test.ts).
 */
describe('passwordErrorKey', () => {
	const SAME = { field: 'new', key: 'account.security.changePassword.errors.same' };
	const BREACHED = { field: 'new', key: 'account.security.changePassword.errors.breached' };
	const WEAK = { field: 'new', key: 'account.security.changePassword.errors.weak' };
	const RULES = { field: 'new', key: 'account.security.changePassword.newPasswordHint' };
	const CURRENT = {
		field: 'current',
		key: 'account.security.changePassword.errors.incorrectCurrent'
	};

	it.each([
		[401, 'incorrect_current_password', CURRENT],
		[422, 'password_breached', BREACHED],
		[422, 'password_same_as_current', SAME],
		[400, 'invalid_password', WEAK],
		[422, 'password_policy_violation', RULES],
		// not a field's fault: the caller shows a banner
		[400, 'invalid_body', null],
		[503, 'service_busy', null],
		[429, 'rate_limited', null],
		[403, 'impersonation_not_allowed', null],
		[500, 'internal_error', null],
		[401, 'invalid_credentials', null],
		// codes Go never had
		[422, 'password_same', null],
		[422, undefined, null]
	] as const)('%i %s', (status, code, expected) => {
		expect(passwordErrorKey(status, code)).toEqual(expected);
	});
});
