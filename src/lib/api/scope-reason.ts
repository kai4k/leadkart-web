/**
 * The reason a LeadKart operator gives for entering a company (ADR 0076 P3). ONE rule, read by the BFF
 * (`server/scope.ts` signs only a reason that passes it, the scope endpoint answers with it) and by the
 * enter dialog (it refuses what the BFF would refuse, before anything is sent). Pure: no I/O.
 *
 * Go (authn/tenant_scope.go) accepts `X-Tenant-Scope-Reason` when it is 1 to 500 characters after
 * `strings.TrimSpace`, and stores it on the platform-access record of every request. The BFF is
 * stricter on purpose: printable ASCII only (U+0020 to U+007E). The reason travels as an HTTP header
 * value, and a header value is bytes: `fetch` throws on a character above U+00FF, CR / LF / NUL would
 * split or end the header, and Go stores the bytes it receives without decoding anything, so an
 * encoded (percent, RFC 8187) form would reach the audit trail encoded. ASCII arrives exactly as typed.
 */

/** Go's `authn.MaxScopeReasonLen`: the longest reason accepted, in characters. */
export const SCOPE_REASON_MAX = 500;

/** Go's 400 code (and the BFF's own) for a missing or unusable reason. */
export const SCOPE_REASON_REQUIRED_CODE = 'tenant_scope_reason_required';

/** Why a reason is refused, as the field code the form shows (`field-error-copy.ts`). */
export type ScopeReasonProblem = 'required' | 'too_long' | 'invalid_characters';

export type ScopeReasonCheck =
	| { ok: true; reason: string }
	| { ok: false; problem: ScopeReasonProblem };

/** Printable ASCII: space to tilde. Excludes every control character (C0, DEL, C1) and all of Unicode. */
const PRINTABLE_ASCII = /^[\x20-\x7E]+$/;

/** The reason trimmed and checked; `reason` is the exact value to sign and send. */
export function checkScopeReason(raw: unknown): ScopeReasonCheck {
	if (typeof raw !== 'string') return { ok: false, problem: 'required' };
	const reason = raw.trim();
	if (reason === '') return { ok: false, problem: 'required' };
	if (!PRINTABLE_ASCII.test(reason)) return { ok: false, problem: 'invalid_characters' };
	// ASCII only from here: characters, UTF-8 bytes and Go's runes are the same count
	if (reason.length > SCOPE_REASON_MAX) return { ok: false, problem: 'too_long' };
	return { ok: true, reason };
}
