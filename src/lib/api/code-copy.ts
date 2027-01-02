/**
 * THE table from a Go (or BFF) error code to the i18n key of its user copy, read by both the
 * client describer (`describeError`: toasts, banners) and the server-action failure helper
 * (`goFailureKey`), so a form posting through a server action says the same thing as one posting
 * through the API client. English and Hindi live in the locale files under `errors.code.<code>`.
 * A code not listed here gets the generic line of its status class; Go's own text is never shown.
 * Adding a code is one entry here plus its two lines. The locale files load lazily (see
 * `i18n/index.ts`), so this module never imports one: before a locale is ready there is no answer
 * (`undefined`), never the key and never Go's text.
 */
import { _ } from 'svelte-i18n';
import { get } from 'svelte/store';

const CODES = [
	// BFF
	'csrf_mismatch',
	'captcha_required',
	'captcha_invalid',
	'scope_changed',
	// the BFF 413 for an upload above the cap of its path (body-limits.ts; FileTooLargeError)
	'file_too_large',
	// the BFF 503 for a streamed upload after a session renewal: send it again (UploadNotReplayedError)
	'upload_not_replayed',
	'scope_invalid',
	// An operator acting inside another tenant
	'tenant_scope_not_supported',
	'tenant_scope_read_only',
	'tenant_scope_forbidden',
	'tenant_scope_conflict',
	// ADR 0076 P3: entering a company needs a reason (checked by the BFF, then by Go)
	'tenant_scope_reason_required',
	'tenant_not_active',
	'tenant_suspended',
	// Authority
	'forbidden',
	'insufficient_rank',
	'ownership_authority_required',
	'grant_exceeds_authority',
	'self_modification_forbidden',
	'impersonation_not_allowed',
	'impersonation_invalid',
	'admin_tier_required',
	// Members and roles
	'last_owner_protected',
	'owner_protected',
	'person_memberships_changing',
	'member_roles_inconsistent',
	'manager_not_eligible',
	// ADR 0076 W5: the new owner of a lead or task is unknown, inactive or outside the actor's team
	'assignee_not_eligible',
	// naming another member on a purchase or checkout without `crm.leads.assign` (403)
	'assign_not_allowed',
	// ADR 0076 G4d: a reporting-line reason is at most 500 plain characters
	'reason_too_long',
	'reason_invalid_characters',
	'manager_reason_too_long',
	'manager_reason_invalid_characters',
	// ADR 0076 W1-W3, N-9: outside the caller's scope is the same 404 as an unknown id, on writes too
	'lead_not_found',
	// ADR 0076 G4e: a reminder outside the caller's view is the same 404; cancel answers it before the reason
	'reminder_not_found',
	// follow-ups (Go 3.4): a reminder already done or cancelled cannot move; a lost lead takes no new reminder
	'reminder_not_pending',
	'lead_terminal',
	// bulk changes on leads (Go 5at): more than 200 distinct leads, none, a malformed id, a bad due time, a note over 2000 characters
	'too_many_leads',
	'invalid_selection',
	'invalid_lead_id',
	'invalid_due_at',
	'notes_too_long',
	// ADR 0076 G4e: every bulk transfer (leads, tasks, reports) refuses a blank reason and a target already holding the work (422)
	'reason_required',
	'same_assignee',
	// a history read asks for a page size outside 1..200 (400)
	'invalid_page_size',
	// every keyset list (4t RG2-M6): a cursor the API did not issue; a filter that does not parse, or `order_id` beside a list parameter
	'invalid_cursor',
	'invalid_filter',
	// the list framework (BFF 5ag, ListQueryRefused): more than 25 values of one filter, a sort that does not parse or
	// that the list does not offer, a phone search under 4 digits; the field-named bounds are FILTER_BOUNDS below
	'too_many_values',
	'invalid_sort',
	'sort_not_offered',
	'phone_query_too_short',
	// the marketplace (BFF 5au-5aw): why a purchase is refused, and a purchase that is not the company's
	'lead_sold_out',
	'already_owned',
	'purchase_pending',
	'allowance_exhausted',
	'daily_cap_reached',
	'entitlement_ended',
	'paid_mode_unavailable',
	'purchase_not_found',
	// the Supply console: contacts, uploads, catalogue and company allowances (Go 2.1-2.12)
	'contact_duplicate',
	'do_not_contact',
	'contact_not_editable',
	'contact_already_terminal',
	'upload_not_yours',
	'consent_required',
	'consent_declined',
	'invalid_tier',
	'invalid_sale_limit',
	'invalid_price',
	'limit_below_buyers',
	'already_unlisted',
	'already_listed',
	'duplicate_in_import',
	'invalid_entitlement',
	// the credit-note mint: an invoice carries at most 50 (4t RG2-M11)
	'credit_note_limit_reached',
	// receivables: the credit gate at confirm, and the credit account of a customer
	'credit_hold',
	'credit_terms_need_manage',
	'credit_override_denied',
	'customer_account_not_found',
	'version_conflict',
	// CRM depth: merge, undo, contacts, and the licence check at order confirm
	'licence_missing',
	'licence_expired',
	'customer_not_active',
	'conversion_too_old',
	'conversion_undo_pending',
	'lead_not_converted',
	'lead_merged',
	'merge_loser_converted',
	'too_many_merged',
	'contact_not_found',
	// drug licences (Settings)
	'drug_licence_limit',
	'drug_licence_version_conflict',
	'document_settings_version_conflict',
	'drug_licence_not_found',
	// receivables: the cheque register (Go cheques_http.go, deposit_slips_http.go, helpers.go)
	'invalid_date',
	'cheque_allocation_fixed',
	'bounce_charge_needs_order',
	'order_changed',
	'series_changed',
	'too_many_contacts',
	'cheque_on_open_slip',
	'cheque_payment_use_register',
	'cheque_duplicate',
	'quotation_not_found',
	'order_not_found',
	'consignment_note_not_found',
	'work_item_not_found',
	// a finished or cancelled task cannot move; a task cannot go to a person who is not active
	'work_item_terminal',
	'assignee_inactive',
	'role_in_use',
	// LB-3 / LB-4: another lead of the company holds this phone (409; `existing_lead_id` when the caller may read it)
	'duplicate_phone',
	'role_name_taken',
	'schedule_class_name_taken',
	'role_system_default',
	'role_parent_not_eligible',
	'role_level_breaks_reporting',
	'role_hierarchy_cycle',
	'role_hierarchy_self_reference',
	'role_hierarchy_edge_already_exists',
	'invalid_email',
	'invalid_slug',
	'email_already_taken',
	'concurrency_conflict',
	'platform_tenant_undeletable',
	// Permission requests
	'permission_unknown',
	'permission_not_requestable',
	'permission_request_requester_inactive',
	'permission_request_pending_exists',
	'permission_request_not_pending',
	'permission_request_invalid',
	// Account recovery without email (ADR 0078): an admin resets or edits a sign-in; a member asks for an email change.
	// The sign-in of a company owner or a super-admin member is LeadKart staff work (the company routes refuse it)
	'staff_authority_required',
	// re-review 2: reactivation answers a temporary password (409 an active member), a returning member is reactivated
	// (an admin-set password past its 24 hours, 403 temporary_password_expired, is in SHARED_KEYS below)
	'user_already_active',
	// ADR 0079: a switch-off or departure of a member who has left (409), and a reactivation of one only switched off (409)
	'user_left',
	'user_not_left',
	'user_already_member',
	// owner decision 3 (2026-12-08, BFF 5p): an address of LeadKart staff is never added, imported or registered by a company
	'staff_email',
	// The bulk team import (POST /users/bulk): the company's import budget (429), a chunk over 1 MiB (413), a commit
	// without its X-Command-Id (400), the team changed between the check and the commit (409, nothing written)
	'import_rate_limited',
	'import_chunk_too_large',
	'command_id_required',
	'import_conflict',
	// The Import inbox (BFF 5r Task 11): a row gone from the caller's inbox, one resolved or dismissed meanwhile, and an
	// edit that makes it another open row (409 with `twin_row_id`)
	'inbox_row_not_found',
	'inbox_row_closed',
	'inbox_row_duplicate',
	// the platform person routes: no such person
	'person_not_found',
	// the company routes: no such member (or one of another company)
	'user_not_found',
	'user_inactive',
	'email_taken',
	// a member's mobile another current member of the company holds (lane OW)
	'mobile_taken',
	// a sign-in email move met another write on the same people at the same moment (Go 409, retryable): try again
	'write_conflict',
	'email_same',
	'email_change_pending',
	'email_change_request_invalid',
	'email_change_request_not_pending',
	'email_change_request_not_found',
	'invalid_email_change_request_id',
	// an on-account entry of the old books is a credit: no payment or allocation is ever set against it (lane OA, 409)
	// Inventory (inventory/ports/dto.go: ErrCodeInsufficientStock, ErrCodeBatchExpired, ErrCodeProductHasStock)
	'already_exists',
	'product_sku_taken_by_inactive',
	'insufficient_stock',
	'approval_required',
	'own_request',
	'request_not_pending',
	'batch_expired',
	'product_inactive',
	'insufficient_quarantined',
	'movement_not_reversible',
	'movement_already_reversed',
	'invalid_movement_type',
	'product_has_live_stock',
	// Dispatch gate (orders/ports/errcodes.go, dispatch/ports/errcodes.go; Go ADR 0072)
	'order_not_invoiced',
	// the invoice or credit-note number series of the financial year is used up
	'number_series_full',
	'order_not_dispatchable',
	'order_stock_expired',
	'order_stock_not_held',
	'order_stock_not_short',
	'payment_gate_not_met',
	'order_stock_mismatch',
	// Dispatch is a saga (X4E-4): a note or an order mid-dispatch refuses another step
	'dispatch_in_progress',
	'order_dispatch_in_progress',
	// the e-way bill gate (PBI-24)
	'eway_bill_required',
	'invoice_pending',
	'note_closed',
	'invalid_consignment_note',
	// a retry of a purchase document Inventory has already answered (X4E-5)
	'not_pending',
	// a bill on a receipt not yet received, a credit note on a failed return, and the codes of a refused receipt line or
	// returned batch (Inventory's reasons, X4E-5)
	'receipt_not_received',
	'debit_note_failed',
	'batch_mismatch',
	'batch_not_found',
	'not_quarantined',
	// cancelling a goods receipt (PBI-18)
	'receipt_billed',
	'receipt_has_debit_note',
	'cancel_in_progress',
	'not_cancelling',
	'material_used',
	// Quotation prices come from the product master; discount and write-off approvals (orders/ports/errcodes.go)
	'product_not_found',
	'product_unpriced',
	'discount_disabled',
	'discount_over_company_cap',
	'rate_override_not_allowed',
	'discount_approval_required',
	'within_limit',
	'approval_pending',
	'already_approved',
	'self_decision',
	'not_senior',
	'over_your_limit',
	'permission_required',
	'not_requester',
	'approval_invalid',
	'exceeds_outstanding',
	// apply credit (5ad, 5ae, 5af): money set against bills, undone, cancelled; an order's money and waits
	'exceeds_credit',
	// an import's credits applied for every party (5ah)
	'nothing_to_apply',
	'import_not_found',
	'target_not_open',
	'credit_target_not_found',
	'credit_source_not_found',
	'credit_application_not_found',
	'payment_duplicate_reference',
	'reference_too_long',
	'reference_invalid_characters',
	'notes_too_long',
	'bill_not_found',
	'opening_payable_not_found',
	'payment_not_found',
	'debit_note_not_found',
	'receipt_not_found',
	'invalid_credit_application',
	'invalid_payment',
	'invalid_id',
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
	'advance_not_met',
	'order_not_packed',
	'cheque_order_cancelled',
	'no_invoice',
	'write_off_limit_reached',
	'write_off_outlived',
	// Account and search
	'incorrect_current_password',
	// authn/session_policy.go: every route but change-password and capabilities while the flag is set
	'password_change_required',
	'service_busy',
	// two-step sign-in (staff second factor)
	'mfa_code_invalid',
	'mfa_challenge_expired',
	'mfa_not_offered',
	'step_up_required',
	'session_not_found',
	'current_session_unknown',
	'overrides_changed',
	'search_category_forbidden',
	'invalid_search_include',
	// LB-10 customer search on the orders and quotations lists
	'customer_query_too_broad',
	// Purchase (BFF 5g review fixes and 5i): a bill, a delivery, a return, a payment, the ITC-04 export, the search
	'own_bill',
	'invoice_total_mismatch',
	'duplicate_receipt',
	'invalid_batch',
	'batch_not_from_supplier',
	'bill_line_required',
	'abandoned',
	'debit_note_not_issued',
	'debit_note_cancelled',
	'debit_note_credit_applied',
	'invalid_debit_note',
	'job_work_cancelled',
	'job_work_has_receipts',
	'job_work_receipt_not_found',
	'job_work_receipt_cancelled',
	'insufficient_material_stock',
	'invalid_job_work',
	'receipt_mismatch',
	'period_too_large',
	// exports and reports (ADR 0092)
	'export_too_large',
	'export_pending_limit',
	'export_not_ready',
	'export_expired',
	'export_not_found',
	'report_too_large',
	'invalid_period',
	'period_too_long',
	'invalid_return_period',
	'company_not_gst_registered',
	'gstin_mismatch',
	'invalid_format',
	'member_not_found',
	'date_in_future',
	'search_query_too_short',
	'search_query_too_long',
	'search_too_broad',
	// GST 2.0: a rate is one of the slabs
	'not_a_gst_slab',
	// the workbook importer: an action stopped by a field an imported record misses (a product without an HSN or a GST
	// rate, a customer without a state, a company without a GSTIN): one code for them all, the feature names the record
	'missing_field',
	// GST law (BFF 5k): the state of a lead from the one list; the lines of a credit note
	'state_code_invalid',
	'credit_note_exceeds_invoice',
	'credit_note_invalid',
	// an invoice is refused when a GST state changed after the quotation
	'tax_basis_changed',
	// goods returned against a credit note
	'return_exceeds_shipped',
	'batch_not_on_line',
	'goods_not_dispatched',
	'opening_not_bill',
	'opening_number_missing',
	// documents from Go: the PDF, its renderer, its share links
	'document_not_ready',
	'already_revoked',
	'share_link_not_found',
	'batch_committed',
	'batch_blocked',
	'batch_not_blocked',
	'batch_number_taken',
	'nothing_to_correct',
	'field_not_set',
	'bill_has_settlements',
	'bill_cancelled',
	'invalid_bill',
	// saved views (Go 5bv) and bulk approve (5bs)
	'unknown_list',
	'invalid_name',
	'invalid_visibility',
	'invalid_payload',
	'payload_too_large',
	'too_many_views',
	'view_name_taken',
	'view_not_found',
	'invalid_view_id',
	'not_decider',
	'too_many_approvals',
	'invalid_approval_id',
	'approval_not_found'
] as const;

/**
 * A code whose line lives under another key: a server-rendered page says it too, or the code is not a valid key segment: the sign-in form and
 * its notice say the expired temporary password with `auth.errors.temporaryPasswordExpired`, so the change-password
 * forms read that same key (one sentence, one key).
 */
const SHARED_KEYS: ReadonlyArray<readonly [string, string]> = [
	// an admin-set password past its 24 hours cannot be changed from a live session either (403)
	['temporary_password_expired', 'auth.errors.temporaryPasswordExpired'],
	// the same command id sent with another body (Go 422): the first one was already carried out; nothing changed now.
	// The code has a dot, which a locale key cannot carry, so its line is flat under errors.code
	['idempotency.key_reuse', 'errors.code.idempotency_key_reuse'],
	// the same command id is still being carried out by an earlier request (Go 409, `Retry-After`): the web asks again by itself
	['idempotency.in_progress', 'errors.code.idempotency_in_progress'],
	// an earlier send of this command was saved (Go 409): the lists are re-read and the next press is a new command
	['idempotency.already_applied', 'errors.code.idempotency_already_applied']
];

/**
 * The field-named list refusals (BFF 5ag): `invalid_<f>_min`, `_max`, `_range` (an amount in paise) and `_from`,
 * `_to`, `_range` (a date), whatever the field. One line per kind of bound, never per field; a code the table lists
 * by name wins (`invalid_date` is no bound).
 */
const FILTER_BOUNDS = ['min', 'max', 'range', 'from', 'to'] as const;
const FILTER_BOUND = new RegExp(`^invalid_[a-z][a-z0-9_]*_(${FILTER_BOUNDS.join('|')})$`);

export const GO_CODE_KEYS: ReadonlyMap<string, string> = new Map([
	...CODES.map((code): [string, string] => [code, `errors.code.${code}`]),
	...SHARED_KEYS
]);

/** The i18n key for a code, or undefined when the table does not know it. */
export function goCodeKey(code: string | undefined): string | undefined {
	if (code === undefined) return undefined;
	const known = GO_CODE_KEYS.get(code);
	if (known !== undefined) return known;
	const bound = FILTER_BOUND.exec(code)?.[1];
	return bound === undefined ? undefined : `errors.filterBound.${bound}`;
}

/**
 * The user's text for a code in the active locale. `undefined` when the table does not know the code
 * AND while no locale is ready (an error before i18n started): the caller then falls back to its own
 * built-in line for the code or the status, which says what happened; a generic "something went
 * wrong" would hide a line the caller has.
 */
export function codeCopy(
	code: string | undefined,
	values?: Record<string, string>
): string | undefined {
	const key = goCodeKey(code);
	if (key === undefined) return undefined;
	try {
		const text = get(_)(key, values ? { values } : undefined);
		if (typeof text === 'string' && text !== key) return text;
	} catch {
		// no locale yet
	}
	return undefined;
}
