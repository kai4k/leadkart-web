/**
 * ONE table maps a Go (or BFF) error code to an i18n key. The client describer (toasts, banners) and
 * the server-action failure helper both read it, so a form that posts through a server action tells
 * the user the same thing as one that posts through the API client. Status-class keys stay the
 * fallback for a code the table does not know. No text here is Go's.
 */
import { describe, expect, it } from 'vitest';
import en from '#lib/i18n/locales/en.json';
import { ApiError, describeError } from '#lib/api/errors.ts';
import { codeCopy, GO_CODE_KEYS, goCodeKey } from '#lib/api/code-copy.ts';
import { goFailureKey } from '#lib/server/form-action.ts';

const dig = (tree: unknown, key: string): unknown =>
	key
		.split('.')
		.reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], tree);

describe('the code table', () => {
	it('has an English line for every key, none of them empty', () => {
		expect(GO_CODE_KEYS.size).toBeGreaterThan(25);
		for (const [code, key] of GO_CODE_KEYS) {
			// English only for now (L46): hi.json is frozen and not asserted
			for (const [name, locale] of [['en', en]] as const) {
				const text = dig(locale, key);
				expect(typeof text, `${name} ${code}`).toBe('string');
				expect((text as string).trim().length, `${name} ${code}`).toBeGreaterThan(0);
			}
		}
	});

	it('covers every code the web can receive that used to fall back to generic copy', () => {
		for (const code of [
			'email_already_taken',
			'permission_request_pending_exists',
			'permission_request_not_pending',
			'platform_tenant_undeletable',
			'role_hierarchy_cycle',
			'role_hierarchy_self_reference',
			'role_hierarchy_edge_already_exists',
			// apply credit (5ad, 5ae, 5af): money set against bills, undone, cancelled; an order's money and waits
			'exceeds_credit',
			'target_not_open',
			'source_not_credit',
			'not_same_party',
			'applied_before_document',
			'already_reversed',
			'reversal_not_reversible',
			'already_cancelled',
			'receipt_token_pending',
			'receipt_refunded',
			'order_choice_not_allowed',
			'order_has_cheques_in_hand',
			'order_transfer_not_returned',
			'order_settling',
			'receivable_opening',
			'order_not_awaiting_token',
			'order_stock_release_pending',
			'order_token_withdrawn',
			'order_not_packed',
			'cheque_order_cancelled',
			'concurrency_conflict',
			'scope_changed',
			'scope_invalid',
			// ADR 0076 P3: the BFF (and Go) refuse entering a company without a usable reason
			'tenant_scope_reason_required',
			// ADR 0076 G4d: reporting-line reasons are bounded and plain text
			'reason_too_long',
			'reason_invalid_characters',
			'manager_reason_too_long',
			'manager_reason_invalid_characters',
			// ADR 0076 W1-W3 / N-9: a write outside the caller's view is the same 404 as an unknown id
			'lead_not_found',
			'quotation_not_found',
			'order_not_found',
			'consignment_note_not_found',
			'work_item_not_found',
			// ADR 0076 G4e: one rule set for every bulk transfer, and reads that page
			'reason_required',
			'same_assignee',
			// Go: an invoice or credit-note number series of a financial year has no serial left
			'number_series_full',
			'invalid_page_size',
			// the G5 fix wave (BFF 4t): cursors, filters and the credit-note bound
			'invalid_cursor',
			'invalid_filter',
			'credit_note_limit_reached',
			'reminder_not_found',
			// X4E-4 and X4E-5: a dispatch in flight, a settled document
			'dispatch_in_progress',
			'order_dispatch_in_progress',
			'not_pending',
			// X4E-5: a receipt or return Inventory refused, a bill on a receipt not yet received
			'receipt_not_received',
			'debit_note_failed',
			'batch_mismatch',
			'batch_not_found',
			'not_quarantined'
		]) {
			expect(goCodeKey(code), code).toBe(`errors.code.${code}`);
		}
		expect(codeCopy('credit_note_limit_reached')).toBe(
			'This invoice already has the most credit notes it can carry (50).'
		);
		expect(codeCopy('order_not_found')).toBe(
			"This order isn't in your view any more. It may have been reassigned or removed. Refresh the list."
		);
		expect(codeCopy('same_assignee')).toBe(
			'Pick a different person: the work is already with them.'
		);
		expect(codeCopy('reason_required')).toBe('Give a reason: it is kept on the record.');
		expect(codeCopy('tenant_scope_reason_required')).toBe(
			'Give a reason for entering this company: at most 500 characters, in plain letters, numbers and punctuation.'
		);
		// the press names another docket, or a person's edge is used on a note being dispatched: no advice that fits one only
		expect(codeCopy('dispatch_in_progress')).not.toMatch(/press|again/i);
		// a concurrent new batch is decided by Inventory's ledger: the loser is simply received
		expect(goCodeKey('batch_conflict')).toBeUndefined();
		// a refused receipt line is not a quote
		expect(codeCopy('product_not_found')).not.toMatch(/quote/i);
		// ADR 0079: a person may be Active in several companies, so these two refusals are gone
		expect(goCodeKey('email_has_active_membership')).toBeUndefined();
		expect(goCodeKey('person_active_elsewhere')).toBeUndefined();
	});

	it('re-review 2: reactivation, a returning member and an expired temporary password', () => {
		expect(codeCopy('user_already_active')).toBe('This member is already active.');
		expect(codeCopy('user_left')).toBe('This member has left. Reactivate them instead.');
		expect(codeCopy('user_not_left')).toBe('This member is switched off. Activate them instead.');
		expect(codeCopy('user_already_member')).toBe(
			'This person is already a member of this company (switched off or left), so they cannot be added again.'
		);
		expect(codeCopy('temporary_password_expired')).toBe(
			'This temporary password has expired. Ask whoever gave you the temporary password for a new one.'
		);
		// one key for the sign-in line, the notice and the change-password form (a member's came from their admin, an
		// owner's from LeadKart): the code's copy IS the sign-in key, no second line to keep equal (review N4)
		expect(goCodeKey('temporary_password_expired')).toBe('auth.errors.temporaryPasswordExpired');
		expect(dig(en, 'errors.code.temporary_password_expired')).toBeUndefined();
	});

	it('the account-recovery fix wave: who may change a sign-in, and the retry-later answers', () => {
		// one line for every credential act on an owner or a super-admin (change email, reset password, reactivate)
		expect(codeCopy('staff_authority_required')).toBe(
			'Only LeadKart staff can do this for this person. Ask LeadKart support.'
		);
		// a login is (company, email) (ADR 0079 amendment, 2026-12-09): no refusal for being in another company is left
		expect(codeCopy('not_allowed_cross_company')).toBeUndefined();
		expect(codeCopy('admin_tier_required')).toBe(
			'Only the Company Owner and Administrators can do this.'
		);
		expect(codeCopy('email_change_request_not_found')).toBe(
			'This request is no longer available to you.'
		);
		expect(codeCopy('member_roles_inconsistent')).toMatch(/try again in a moment/i);
		expect(codeCopy('person_memberships_changing')).toMatch(/try again in a moment/i);
		// a sign-in email move that met another write at the same moment (Go 40P01 → 409): retryable
		expect(codeCopy('write_conflict')).toMatch(/try again/i);
		expect(codeCopy('person_not_found')).toBeDefined();
	});

	it('owner decision 3 (2026-12-08): a LeadKart staff address is never added by a company', () => {
		const line = codeCopy('staff_email');
		expect(line).toMatch(/LeadKart staff/);
		// the form says to use another address; it never says who the address belongs to beyond "LeadKart staff"
		expect(line).toMatch(/different email/i);
	});

	it('a code Go no longer sends has no copy (ADR 0069: no not_approver, no role_deleted)', () => {
		for (const gone of ['not_approver', 'role_deleted'])
			expect(goCodeKey(gone), gone).toBeUndefined();
	});

	it('the corrected lines: insufficient_rank covers roles, role_level_breaks_reporting both directions', () => {
		expect(codeCopy('insufficient_rank')).toBe(
			'You can only do this for people and roles below your own level.'
		);
		expect(codeCopy('role_level_breaks_reporting')).toBe(
			'That level would break a reporting line — a manager must stay above the people who report to them.'
		);
	});

	it('user copy says "company", not "tenant", except the operator-facing tenant-context lines', () => {
		const operatorFacing = new Set([
			'tenant_scope_not_supported',
			'tenant_scope_read_only',
			'tenant_scope_forbidden',
			'tenant_scope_conflict',
			'tenant_not_active',
			'scope_changed',
			'scope_invalid'
		]);
		for (const [code, key] of GO_CODE_KEYS) {
			if (operatorFacing.has(code)) continue;
			expect(String(dig(en, key)).toLowerCase(), code).not.toContain('tenant');
		}
	});

	it('before a locale is ready the answer is the short built-in line, never the key', () => {
		expect(codeCopy('role_name_taken')).toBeDefined();
		expect(codeCopy('not_a_code')).toBeUndefined();
	});

	it('knows the codes this round brings and role_name_taken', () => {
		for (const code of [
			'ownership_authority_required',
			'role_level_breaks_reporting',
			'person_memberships_changing',
			'role_name_taken',
			'insufficient_rank',
			'grant_exceeds_authority',
			'impersonation_not_allowed',
			'impersonation_invalid'
		]) {
			expect(goCodeKey(code), code).toBeDefined();
		}
		expect(goCodeKey('some_new_code')).toBeUndefined();
	});

	// Go: internal/identity/ports/authn/session_policy.go:13, 403 on every route but change-password and
	// capabilities while the flag is set (BFF_API_CHANGES row 23). It used to read "You don't have permission".
	it('password_change_required says what to do, to the client and to a server action alike', () => {
		expect(goFailureKey(403, 'password_change_required')).toBe(
			'errors.code.password_change_required'
		);
		expect(dig(en, 'errors.code.password_change_required')).toBe('Set a new password to continue.');
		const err = ApiError.fromResponse(new Response(null, { status: 403 }), {
			error: 'password_change_required'
		});
		expect(describeError(err)).toBe('Set a new password to continue.');
	});

	// Go ADR 0072: dispatching a consignment note is judged on the order (409 each); goods leave only for an
	// invoiced order whose held stock matches what was ordered and is not past its printed expiry.
	it.each([
		['order_not_invoiced', "This order has no invoice yet, so it can't be dispatched."],
		[
			'order_not_dispatchable',
			"This order can't be dispatched in its current state. It may be cancelled or already dispatched."
		],
		[
			'order_stock_expired',
			"Some of the stock held for this order is past its expiry date, so it can't be sold or dispatched."
		],
		[
			'order_stock_not_held',
			"This order's stock is not held yet, so it can't be packed, invoiced or dispatched."
		],
		[
			'order_stock_mismatch',
			"The stock held for this order doesn't match the quantities ordered, so it can't be dispatched."
		]
	])(
		'dispatch refusal %s says what is wrong, to the client and to a server action alike',
		(code, copy) => {
			expect(goCodeKey(code)).toBe(`errors.code.${code}`);
			expect(goFailureKey(409, code)).toBe(`errors.code.${code}`);
			expect(dig(en, `errors.code.${code}`)).toBe(copy);
			const err = ApiError.fromResponse(new Response(null, { status: 409 }), {
				error: code,
				message: 'raw Go text'
			});
			expect(err.message).toBe(copy);
			expect(describeError(err)).toBe(copy);
		}
	);

	// Go ADR 0073 addendum (c1db07e3): a deleted name frees up; a deleted product's SKU never does.
	it.each([
		['role_in_use', 409, 'People still hold this role. Remove it from them first.'],
		['role_name_taken', 409, 'A role with this name already exists.'],
		['schedule_class_name_taken', 409, 'A drug schedule class with this name already exists.'],
		['product_sku_taken_by_inactive', 409, 'A deleted product used this SKU. Pick another.'],
		// RW2-M2: LB-3 / LB-4, another lead of the company holds the mobile number
		['duplicate_phone', 409, 'Another lead already has this mobile number.']
	])('%s says what to do, to the client and to a server action alike', (code, status, copy) => {
		expect(goCodeKey(code)).toBe(`errors.code.${code}`);
		expect(goFailureKey(status, code)).toBe(`errors.code.${code}`);
		expect(dig(en, `errors.code.${code}`)).toBe(copy);
		const err = ApiError.fromResponse(new Response(null, { status }), {
			error: code,
			message: 'raw Go text'
		});
		expect(describeError(err)).toBe(copy);
	});

	it('the server helper and the client describer say the same thing for a code', () => {
		for (const code of ['insufficient_rank', 'role_name_taken', 'grant_exceeds_authority']) {
			const key = goFailureKey(403, code);
			const err = ApiError.fromResponse(new Response(null, { status: 403 }), { error: code });
			expect(describeError(err)).toBe(dig(en, key));
		}
	});

	it('an unknown code falls back to its status class (never Go text)', () => {
		expect(goFailureKey(403, 'some_new_code')).toBe('auth.errors.forbidden');
		expect(goFailureKey(409, 'some_new_code')).toBe('auth.errors.conflict');
		expect(goFailureKey(403)).toBe('auth.errors.forbidden');
		expect(goFailureKey(429, 'insufficient_rank')).toBe('auth.errors.rateLimited');
	});
});

describe('current_session_unknown', () => {
	it('never promises that a reload fixes it (a reload resends the same token): it says to sign in again', () => {
		const text = (en as { errors: { code: Record<string, string> } }).errors.code
			.current_session_unknown;
		expect(text).not.toMatch(/reload/i);
		expect(text).toMatch(/sign in again/i);
	});
});
