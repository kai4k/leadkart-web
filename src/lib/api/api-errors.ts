import { isUuid } from '#lib/utils/uuid.ts';
import { BulkImportRowResult } from '#lib/api/generated/contract/users.ts';
import type { components } from './generated/index.ts';
import { ANY_ADVANCE_PAISE, formatCount, formatMoney } from '#lib/utils/format.ts';
import { codeCopy } from './code-copy.ts';
import {
	SCOPE_CHANGED_CODE,
	SCOPE_CHANGED_MESSAGE,
	SCOPE_EXPIRED_MESSAGE
} from './scope-header.ts';

/**
 * Typed API errors. Two JSON envelopes reach the browser:
 *   Go (relayed by the BFF proxy): { type?, title?, status?, detail?, error: <code>, message?, errors?: { field: string[] } }
 *     (identity/ports/http.go writeError; crm|orders|inventory|dispatch errorResponse). `message`/`detail`
 *     are often empty (enumeration safety). Field errors use `errors`.
 *   BFF (lib/server/json-error-response.ts jsonError): { error: <code>, message }.
 * Go never sends `code`, `fields` or `trace_id`; the correlation id is the X-Correlation-ID header.
 *
 * The body is Go's generated `ErrorResponse` (its field docs say which answer carries `holders`, `attempts_left`,
 * `reason`, `current_version`, ...), every field optional: the BFF's own envelope, an empty body and an unreadable
 * one all read as this shape. Values are untrusted input: readers validate before they use one.
 */
type GoErrorResponse = components['schemas']['ErrorResponse'];
export type ApiErrorBody = Partial<Omit<GoErrorResponse, 'errors' | 'holder_names'>> & {
	errors?: Record<string, readonly string[] | undefined>;
	holder_names?: readonly string[];
	/** 409 `credit_hold` (Go's `CreditHoldProblem`): why, and the position the gate judged. */
	reasons?: readonly string[];
	exposure_paise?: number;
	limit_paise?: number;
	credit_to_apply_paise?: number;
	/** 409 `order_has_cheques_in_hand` (Go's `ChequesInHandProblem`): the cheques still with the company; parsed before use. */
	cheques?: unknown;
	/** 409 `cheque_on_open_slip` (Go's `ChequeOnOpenSlipProblem`): the draft slip holding the cheque, `DS-0007`. */
	slip_number?: string;
	/** 409 `duplicate_receipt`: the goods receipt that already books this delivery, `GRN-0007`. */
	existing_number?: string;
	/** 422 `invoice_total_mismatch`: the lines and their GST, and how far from the printed total is allowed. */
	computed_total_paise?: number;
	tolerance_paise?: number;
	/** 422 `export_too_large`, `report_too_large` (Go's `RowCapProblem`): the cap the file or report went over. */
	max_rows?: number;
	/** 422 `import_chunk_refused` (Go's `ImportChunkRefusedProblem`): the verdict of every row; parsed before use. */
	results?: unknown;
	/** 413 `file_too_large` (the BFF's own, `#lib/server/body-limits.ts`): the upload path's cap in bytes. */
	max_bytes?: number;
	/** 409 `advance_not_met` and 422 `below_advance`: the advance due, and what is recorded of it. */
	required_paise?: number;
	paid_paise?: number;
	/** 422 `missing_field` (Go's completeness problem): the record and the field the action needs; parsed before use. */
	missing?: unknown;
	/** 409 `contact_duplicate`: the record that already holds the number. */
	holder_kind?: unknown;
	holder_id?: unknown;
};

/** What a 409 `credit_hold` says: why the confirm stopped and the customer's position at that moment. */
export interface CreditHold {
	readonly reasons: readonly Exclude<components['schemas']['CustomerAccountDto']['state'], 'ok'>[];
	readonly exposurePaise: number;
	readonly limitPaise: number;
	/** The customer's credit the exposure already counts as paid (a receipt not yet set against a bill). */
	readonly creditToApplyPaise: number;
}

/** A cheque allocated to an order that is still with the company (409 `order_has_cheques_in_hand`). */
export interface ChequeInHand {
	readonly id: string;
	readonly number: string;
	readonly amountPaise: number;
	readonly status: 'in_hand' | 'deposited';
}

export const CORRELATION_ID_HEADER = 'x-correlation-id';
export const SESSION_EXPIRED_CODE = 'session_expired';
/** The one line for "the session could not be renewed right now" (a 503 the caller may retry; never a sign-out). */
export const SESSION_RENEWAL_FAILED_MESSAGE = 'Session could not be renewed. Try again.';
export const SCOPE_INVALID_CODE = 'scope_invalid';
export const SCHEMA_MISMATCH_CODE = 'schema_mismatch';
export const CSRF_MISMATCH_CODE = 'csrf_mismatch';
/** 422 from Go's bulk import: a commit chunk with at least one failing row; nothing was written. */
export const IMPORT_CHUNK_REFUSED_CODE = 'import_chunk_refused';
/** 422 from any action that needs a field an imported record misses (it replaces the per-field codes). */
export const MISSING_FIELD_CODE = 'missing_field';
/**
 * Go (authn/tenant_scope.go) answers these when the BFF-injected X-Tenant-Id is unusable: the
 * scope is dead, so the session guard exits it. The other tenant-scope codes are ordinary
 * request errors inside a valid scope (see fromResponse) and must NOT exit it.
 */
const GO_SCOPE_EXIT_CODES: ReadonlySet<string> = new Set([
	'invalid_tenant_scope',
	'tenant_scope_not_found'
]);
/** The generic "your input was refused" line: validation errors without field errors, `invalid_search_include`. */
const VALIDATION_FALLBACK_COPY = 'The request was not accepted. Check the values and try again.';
/**
 * The code → copy table is `code-copy.ts` (ONE table of i18n keys, shared with the server-action
 * failure helper). Raw Go text is technical or empty (enumeration safety), so it is NEVER shown: a
 * code that is not in the table gets the generic line for its status, and Go's text stays in the
 * error's `detail` for logs and support. None of the `tenant_scope_*` codes exits the operator scope
 * (the operator stays in context and must be told the truth).
 * Precedence is in `describeError`: a caller's own line for the status never replaces a code
 * in the table, except the plain `forbidden` (CALLER_LINE_WINS_CODES).
 */
/** Codes whose copy is the least specific one there is: the caller's own line for the status is better. */
const CALLER_LINE_WINS_CODES: ReadonlySet<string> = new Set([
	'forbidden',
	'invalid_search_include'
]);
export const FORBIDDEN_COPY = "You don't have permission to do this.";
const CONFLICT_COPY = 'This change conflicts with the current state. Refresh and try again.';
const FIELDS_COPY = 'Check the highlighted fields.';
const NOT_FOUND_COPY = 'This item is no longer available.';
const SIGN_IN_COPY = 'Sign in to continue.';
const REQUEST_FAILED_COPY = 'The request could not be completed. Please try again.';
const SERVER_ERROR_COPY = 'Something went wrong on our side. Please try again.';
/** 503/504 (the BFF's own: Go unreachable / too slow) and the BFF's 502 `upstream_unavailable`. */
export const UNREACHABLE_COPY =
	'The service is not reachable right now. Please try again in a moment.';
const MAX_RETRY_AFTER_SECONDS = 86_400;
const IMF_FIXDATE =
	/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4} \d{2}:\d{2}:\d{2} GMT$/;

function firstText(...values: Array<string | undefined>): string | undefined {
	for (const v of values) if (typeof v === 'string' && v.trim() !== '') return v.trim();
	return undefined;
}

/**
 * The words a code's copy names, read from the body: `{slip}` of `cheque_on_open_slip`, `{number}` of
 * `duplicate_receipt` (the receipt that holds the delivery), `{computed}` and `{tolerance}` of
 * `invoice_total_mismatch` (rupees), `{max_rows}` of an export or report over its row cap. Each is read only when the body has a usable one; none for most codes.
 */
function copyValuesOf(body: ApiErrorBody | null): Record<string, string> | undefined {
	const out: Record<string, string> = {};
	const slip = typeof body?.slip_number === 'string' ? body.slip_number.trim() : '';
	if (slip) out.slip = slip;
	const existing = typeof body?.existing_number === 'string' ? body.existing_number.trim() : '';
	if (existing) out.number = existing;
	if (Number.isSafeInteger(body?.computed_total_paise))
		out.computed = formatMoney(body?.computed_total_paise);
	if (Number.isSafeInteger(body?.tolerance_paise))
		out.tolerance = formatMoney(body?.tolerance_paise);
	if (Number.isSafeInteger(body?.required_paise))
		// any_amount's one paisa is no sum: the copy selects its own words on `any`
		out.required =
			body?.required_paise === ANY_ADVANCE_PAISE ? 'any' : formatMoney(body?.required_paise);
	if (Number.isSafeInteger(body?.paid_paise)) out.paid = formatMoney(body?.paid_paise);
	if (Number.isSafeInteger(body?.max_rows)) out.max_rows = formatCount(body?.max_rows as number);
	return Object.keys(out).length > 0 ? out : undefined;
}

/** First non-blank message per field. Malformed input (non-object, non-array values, non-string entries) is ignored. */
export function flattenFieldErrors(errors: unknown): Record<string, string> {
	const out: Record<string, string> = {};
	if (typeof errors !== 'object' || errors === null || Array.isArray(errors)) return out;
	for (const [field, messages] of Object.entries(errors)) {
		if (!Array.isArray(messages)) continue;
		const first = messages.find((m): m is string => typeof m === 'string' && m.trim() !== '');
		if (first) out[field] = first;
	}
	return out;
}

/** Retry-After: delta-seconds or an HTTP-date (IMF-fixdate). Anything else is `undefined`; capped at 24 h. */
export function parseRetryAfter(value: string | null): number | undefined {
	const v = value?.trim();
	if (!v) return undefined;
	if (/^\d+$/.test(v)) return Math.min(Number(v), MAX_RETRY_AFTER_SECONDS);
	if (!IMF_FIXDATE.test(v)) return undefined;
	const at = Date.parse(v);
	if (Number.isNaN(at)) return undefined;
	return Math.min(Math.max(0, Math.ceil((at - Date.now()) / 1000)), MAX_RETRY_AFTER_SECONDS);
}

/** Go's refusal of a call that needs a fresh second factor. */
export const STEP_UP_REQUIRED_CODE = 'step_up_required';

export class ApiError extends Error {
	readonly status: number | undefined;
	readonly traceId: string | undefined;
	code: string | undefined;
	/** The context fingerprint the refused request was sent with (set by the API client). */
	sentAs: string | undefined;
	/** Seconds from `Retry-After` (429 rate limit, 423 account_locked, ...), any status. */
	retryAfterSeconds: number | undefined;
	/** The words a code's copy names (`{slip}` of `cheque_on_open_slip`), read from the body; none for most codes. */
	copyValues: Record<string, string> | undefined;
	/** Tries left of a wrong second-factor code (`mfa_code_invalid`). */
	attemptsLeft: number | undefined;

	constructor(status?: number, traceId?: string, code?: string) {
		super('An unexpected error occurred.');
		this.name = 'ApiError';
		this.status = status;
		this.traceId = traceId;
		this.code = code;
	}

	static fromResponse(response: ResponseHead, rawBody: ApiErrorBody | null): ApiError {
		const body = typeof rawBody === 'object' && rawBody !== null ? rawBody : null;
		const code = firstText(body?.error);
		const text = firstText(body?.message, body?.detail);
		const traceId = response.headers.get(CORRELATION_ID_HEADER) ?? undefined;
		const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
		const copyValues = copyValuesOf(body);
		const copy = codeCopy(code, copyValues);
		let err: ApiError;
		if (code !== undefined && GO_SCOPE_EXIT_CODES.has(code)) {
			err = new ScopeInvalidError(text, traceId, response.status);
			err.code = code;
			err.retryAfterSeconds = retryAfter;
			return err;
		}
		if (response.status === 422 && code === IMPORT_CHUNK_REFUSED_CODE) {
			return importRefusalOf(response, body, traceId);
		}
		if (response.status === 503 && code === UPLOAD_NOT_REPLAYED_CODE) {
			return new UploadNotReplayedError(traceId);
		}
		if (response.status === 413 && code === FILE_TOO_LARGE_CODE) {
			const max = body?.max_bytes;
			return new FileTooLargeError(
				Number.isSafeInteger(max) && (max as number) > 0 ? max : undefined,
				traceId
			);
		}
		switch (response.status) {
			case 400:
			case 422: {
				const missing = code === MISSING_FIELD_CODE ? missingOf(body) : undefined;
				const fields = flattenFieldErrors(body?.errors);
				err = missing
					? new MissingFieldError(missing, fields, text, traceId)
					: new ValidationError(fields, response.status, text, traceId);
				break;
			}
			case 401:
				err = new AuthError(401, traceId, text);
				break;
			case 403:
				err =
					code === STEP_UP_REQUIRED_CODE
						? new StepUpRequiredError(traceId, text)
						: new AuthError(403, traceId, text);
				break;
			case 404:
				err = new NotFoundError(response.url || 'unknown resource', traceId, text);
				break;
			case 409:
				if (code === SCOPE_INVALID_CODE) err = new ScopeInvalidError(text, traceId);
				else if (code === SCOPE_CHANGED_CODE) err = new ScopeChangedError(text, traceId);
				else {
					err = new ConflictError(
						copy,
						traceId,
						text,
						holdersOf(body),
						existingLeadOf(body),
						code === 'credit_hold' ? creditHoldOf(body) : undefined,
						twinRowOf(body),
						flattenFieldErrors(body?.errors),
						code === 'order_has_cheques_in_hand' ? chequesOf(body) : undefined,
						numberHolderOf(body),
						code === 'user_already_member' ? body?.membership_id : undefined
					);
				}
				break;
			case 429:
				err = new RateLimitError(retryAfter, traceId);
				break;
			default:
				if (response.status >= 500) {
					err = new ServerError(response.status, body, traceId);
				} else {
					err = new ApiError(response.status, traceId);
					err.message = REQUEST_FAILED_COPY;
				}
		}
		if (code) err.code = code;
		const left: unknown = body?.attempts_left;
		if (Number.isSafeInteger(left)) err.attemptsLeft = left as number;
		err.copyValues = copyValues;
		// A 400 (tenant_scope_conflict, invalid_search_include) speaks the fixed copy too; Go's text
		// stays in `ValidationError.detail`.
		if (copy !== undefined) err.message = copy;
		err.retryAfterSeconds ??= retryAfter;
		return err;
	}

	/** fetch() threw. Caller aborts never get here (the client rethrows them). */
	static transport(cause: unknown): NetworkError | TimeoutError {
		if (cause instanceof DOMException && cause.name === 'TimeoutError') return new TimeoutError();
		return new NetworkError(cause);
	}

	static refreshFailed(): AuthError {
		const err = new AuthError(401);
		err.message = 'Session expired. Please sign in again.';
		return err;
	}
}

export class ValidationError extends ApiError {
	declare readonly status: 400 | 409 | 422;
	readonly fields: Record<string, string>;
	readonly detail: string | undefined;
	constructor(
		fields: Record<string, string>,
		status: 400 | 409 | 422,
		detail?: string,
		traceId?: string
	) {
		super(status, traceId);
		this.name = 'ValidationError';
		this.fields = fields;
		this.detail = detail;
		this.message = Object.keys(fields).length > 0 ? FIELDS_COPY : VALIDATION_FALLBACK_COPY;
	}
	get hasFieldErrors(): boolean {
		return Object.keys(this.fields).length > 0;
	}
}

/**
 * A field-less refusal that is about one field of the request: Go answers some codes (`password_breached`) with no
 * `errors`, and the form can only show a message on a field it is told about. Returns the same refusal naming
 * `field` with the code (which `fieldErrorCopy` turns into the field's sentence); any other error is returned as is.
 * The gateway that owns the request's field names calls it, so every form posting through it gets the line.
 */
export function codeOnField(err: unknown, code: string, field: string): unknown {
	if (!(err instanceof ValidationError) || err.hasFieldErrors || err.code !== code) return err;
	const named = new ValidationError({ [field]: code }, err.status, err.detail, err.traceId);
	named.code = code;
	named.retryAfterSeconds = err.retryAfterSeconds;
	return named;
}

/**
 * A conflict Go names with a code shared by many records (`already_exists` on `batch_number`), refined for one request:
 * the same conflict with `field` carrying `code`, a code `fieldErrorCopy` words for that record. Any other error, or
 * the field with another code, is returned as is. The gateway that owns the request's field names calls it.
 */
export function conflictCodeOnField(
	err: unknown,
	field: string,
	from: string,
	code: string
): unknown {
	if (!(err instanceof ConflictError) || err.fields[field] !== from) return err;
	const named = new ConflictError(
		err.message,
		err.traceId,
		err.detail,
		{ count: err.holders, names: err.holderNames },
		err.existingLeadId,
		err.creditHold,
		err.twinRowId,
		{ ...err.fields, [field]: code },
		err.chequesInHand
	);
	named.code = err.code;
	return named;
}

/** The kinds of record a gap belongs to (Go `completeness.Kind`). */
export type MissingKind = 'product' | 'batch' | 'supplier' | 'customer' | 'company';
/** The actions a missing field blocks (Go `completeness.Action`, the contract's `MissingFieldGap.blocks`). */
export type MissingAction = components['schemas']['MissingFieldGap']['blocks'][number];
/** What a `missing_field` refusal names: the record, the field it misses and the action that needs it. */
export interface MissingField {
	readonly kind: MissingKind;
	readonly record_id: string;
	readonly record_name: string;
	readonly field: string;
	readonly action: MissingAction;
}

const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/**
 * The `missing` member of a `missing_field` body, typed; one without a kind, an action, a field or a record is dropped.
 * A kind or an action Go adds later is kept: the words have a fallback for it (`missing-field-copy.ts`).
 */
function missingOf(body: ApiErrorBody | null): MissingField | undefined {
	const m = body?.missing as Partial<Record<keyof MissingField, unknown>> | null | undefined;
	return m && [m.kind, m.action, m.field, m.record_id].every(text)
		? ({ ...m, record_name: text(m.record_name) ? m.record_name : '' } as MissingField)
		: undefined;
}

/**
 * 422 `missing_field`: an action stopped because a record it needs misses a field (an imported product without an
 * HSN, a customer without a state or a phone, a batch without an expiry, the company without a GSTIN). `missing` names
 * the record and the field; the feature that shows it words the sentence and links the record
 * (`MissingFieldNote`, over `missing-field-copy.ts`). A validation error too: `fields` keeps the request member Go names
 * (`items[1].product_id`), so a form says it on the line. `message` is fixed copy.
 */
export class MissingFieldError extends ValidationError {
	declare readonly status: 422;
	readonly missing: MissingField;
	constructor(
		missing: MissingField,
		fields: Record<string, string>,
		detail?: string,
		traceId?: string
	) {
		super(fields, 422, detail, traceId);
		this.name = 'MissingFieldError';
		this.code = MISSING_FIELD_CODE;
		this.missing = missing;
	}
}

type ImportChunkRefusedProblem = components['schemas']['ImportChunkRefusedProblem'];
/** The `results` member of Go's `ImportChunkRefusedProblem` (ErrorResponse + `results: BulkImportRowResult[]`). */
const importRefusedResults = BulkImportRowResult.array();

/**
 * 422 `import_chunk_refused`: a bulk import commit chunk with at least one failing row, so nothing of it was
 * written. `results` is the verdict of every row of the chunk, in row order, exactly as Go sent it (checked
 * against the contract); the wizard shows the failing rows from it. `message` is fixed copy.
 */
export class ImportRefusedError extends ApiError {
	declare readonly status: 422;
	readonly results: ImportChunkRefusedProblem['results'];
	/** Go's own text, for logs and support; never shown. */
	readonly detail: string | undefined;

	constructor(results: ImportChunkRefusedProblem['results'], traceId?: string, detail?: string) {
		super(422, traceId, IMPORT_CHUNK_REFUSED_CODE);
		this.name = 'ImportRefusedError';
		this.results = results;
		this.detail = detail;
		this.message = 'Some rows cannot be imported, so nothing from this part of the file was saved.';
	}
}

/** The refusal with its rows; a body whose `results` does not match the contract is a SchemaError (no rows to show). */
function importRefusalOf(
	response: ResponseHead,
	body: ApiErrorBody | null,
	traceId: string | undefined
): ApiError {
	const parsed = importRefusedResults.safeParse(body?.results);
	if (!parsed.success) {
		const issues = parsed.error.issues.map((i) => ({
			path: ['results', ...i.path].join('.'),
			message: i.message
		}));
		return new SchemaError(response.url || 'unknown resource', issues);
	}
	return new ImportRefusedError(parsed.data, traceId, firstText(body?.message, body?.detail));
}

/** What an error is made from: the answer's status, URL and headers (its body is read by the caller). */
export type ResponseHead = Pick<Response, 'status' | 'url' | 'headers'>;

export interface SchemaIssue {
	path: string;
	message: string;
}

/** The BFF's 413 for an upload above its path's cap (`#lib/server/body-limits.ts`). */
export const FILE_TOO_LARGE_CODE = 'file_too_large';

/**
 * An upload larger than its path's cap: the BFF refused it before Go saw it. `maxBytes` is the cap (the file's own
 * limit plus the multipart envelope), so the form can say how large a file may be; undefined when the answer did not
 * say.
 */
export class FileTooLargeError extends ApiError {
	declare readonly status: 413;
	readonly maxBytes: number | undefined;
	constructor(maxBytes: number | undefined, traceId?: string) {
		super(413, traceId, FILE_TOO_LARGE_CODE);
		this.name = 'FileTooLargeError';
		this.maxBytes = maxBytes;
		this.message = codeCopy(FILE_TOO_LARGE_CODE) ?? 'This file is too large to upload.';
	}
}

/** The proxy's 503 for a streamed upload it could not replay after renewing the session. */
export const UPLOAD_NOT_REPLAYED_CODE = 'upload_not_replayed';

/**
 * A streamed upload went out on an expired session: the BFF renewed the session but cannot replay a stream, so the
 * file is sent again (the form still holds it). Not an outage: Go was reached and the session is fine.
 */
export class UploadNotReplayedError extends ApiError {
	declare readonly status: 503;
	constructor(traceId?: string) {
		super(503, traceId, UPLOAD_NOT_REPLAYED_CODE);
		this.name = 'UploadNotReplayedError';
		this.message =
			codeCopy(UPLOAD_NOT_REPLAYED_CODE) ?? 'Your session renewed. Upload the file again.';
	}
}

/** The response did not match the schema the web derives from the Go spec. */
export class SchemaError extends ApiError {
	readonly endpoint: string;
	readonly issues: readonly SchemaIssue[];
	constructor(
		endpoint: string,
		issues: readonly SchemaIssue[],
		opts?: { message?: string /* overrides the generic copy */ }
	) {
		super(undefined, undefined, SCHEMA_MISMATCH_CODE);
		this.name = 'SchemaError';
		this.endpoint = endpoint;
		this.issues = issues;
		this.message =
			opts?.message ??
			'The server sent data this page does not understand. Refresh the page; if it keeps happening, contact support.';
	}
}

export class RateLimitError extends ApiError {
	declare readonly status: 429;
	constructor(retryAfterSeconds?: number, traceId?: string) {
		super(429, traceId);
		this.name = 'RateLimitError';
		this.retryAfterSeconds = retryAfterSeconds;
		this.message =
			retryAfterSeconds !== undefined
				? `Too many requests. Try again in ${retryAfterSeconds} seconds.`
				: 'Too many requests. Wait a moment and try again.';
	}
}

/** Socket hangup, offline, DNS failure, CORS block — `fetch()` threw `TypeError`. */
export class NetworkError extends ApiError {
	constructor(public readonly cause: unknown) {
		super(undefined, undefined);
		this.name = 'NetworkError';
		this.message = 'Connection problem. Check your network and try again.';
	}
}

/** The connection dropped after a download had begun: the file is incomplete. */
export class DownloadCutOffError extends NetworkError {
	constructor(cause: unknown) {
		super(cause);
		this.name = 'DownloadCutOffError';
	}
}

/** AbortController fired before the server responded. */
export class TimeoutError extends ApiError {
	constructor() {
		super(undefined, undefined);
		this.name = 'TimeoutError';
		this.message = 'Request timed out. The server may be slow — try again.';
	}
}

/** A download ran past its overall time cap (it kept sending, but never finished). Not the idle clock. */
export class DownloadTooLongError extends ApiError {
	constructor() {
		super(undefined, undefined);
		this.name = 'DownloadTooLongError';
		this.message = 'The download took too long and was stopped.';
	}
}

/** A download body grew past its byte cap and was stopped. */
export class DownloadTooLargeError extends ApiError {
	constructor() {
		super(undefined, undefined);
		this.name = 'DownloadTooLargeError';
		this.message = 'The download is too large and was stopped.';
	}
}

/** 5xx response — server-side fault, retryable. */
export class ServerError extends ApiError {
	declare readonly status: number;

	constructor(
		status: number,
		public readonly body: unknown,
		traceId?: string
	) {
		super(status, traceId);
		this.name = 'ServerError';
		const code = (body as ApiErrorBody | null)?.error;
		this.message =
			status === 503 || status === 504 || code === 'upstream_unavailable'
				? UNREACHABLE_COPY
				: SERVER_ERROR_COPY;
	}
}

/** 401 or 403 — auth/authz failure. */
export class AuthError extends ApiError {
	declare readonly status: 401 | 403;

	/** Go's own text, for logs and support; never shown (`message` is fixed copy). */
	readonly detail: string | undefined;

	constructor(status: 401 | 403, traceId?: string, detail?: string) {
		super(status, traceId);
		this.name = 'AuthError';
		this.detail = detail;
		this.message = status === 401 ? SIGN_IN_COPY : FORBIDDEN_COPY;
	}
}

/** 403 `step_up_required`: the call needs the second factor confirmed again, then it works. */
export class StepUpRequiredError extends AuthError {
	constructor(traceId?: string, detail?: string) {
		super(403, traceId, detail);
		this.name = 'StepUpRequiredError';
	}
}

/** 404 — resource not found. `resource` (the request URL) is diagnostic only; never shown to users. */
export class NotFoundError extends ApiError {
	declare readonly status: 404;

	/** Go's own text, for logs and support; never shown. */
	readonly detail: string | undefined;

	constructor(
		public readonly resource: string,
		traceId?: string,
		detail?: string
	) {
		super(404, traceId);
		this.name = 'NotFoundError';
		this.detail = detail;
		this.message = NOT_FOUND_COPY;
	}
}

/** Who holds a mobile number another contact was saved with. */
export interface NumberHolder {
	kind: 'contact' | 'lead';
	id: string;
}

/** The record a `contact_duplicate` refusal names, if the error is one. */
export const heldNumberOf = (err: unknown): NumberHolder | undefined =>
	err instanceof ConflictError ? err.numberHolder : undefined;

/** 409 — conflict (slug taken, duplicate record, etc.). */
export class ConflictError extends ApiError {
	declare readonly status: 409;
	/** Go's own text, for logs and support; never shown. `copy` is a code's allowlisted wording (the code table). */
	readonly detail: string | undefined;
	/** 409 `role_in_use`: every member that holds the role (active or not); undefined for any other conflict. */
	readonly holders: number | undefined;
	/** 409 `role_in_use`: display names of up to 5 holders. Empty for any other conflict. */
	readonly holderNames: readonly string[];
	/** 409 `duplicate_phone`: the lead that already holds the number, when the caller may read it; else undefined. */
	readonly existingLeadId: string | undefined;
	/** 409 `credit_hold`: why the confirm stopped and the position judged; undefined for any other conflict. */
	readonly creditHold: CreditHold | undefined;
	/** 409 `inbox_row_duplicate`: the open Import inbox row the edit would repeat (to open it); else undefined. */
	readonly twinRowId: string | undefined;
	/** The field a conflict is on, as Go names it (`errors{mobile: [mobile_taken]}`): its first code per field. */
	readonly fields: Record<string, string>;
	/** 409 `order_has_cheques_in_hand`: the cheques still with the company; undefined for any other conflict. */
	readonly chequesInHand: readonly ChequeInHand[] | undefined;
	/** 409 `contact_duplicate`: the contact or lead that already holds the number; else undefined. */
	readonly numberHolder: NumberHolder | undefined;
	/** 409 `user_already_member`: the membership the person already has in the company; else undefined. */
	readonly memberId: string | undefined;

	constructor(
		copy?: string,
		traceId?: string,
		detail?: string,
		holders?: { count?: number; names?: readonly string[] },
		existingLeadId?: string,
		creditHold?: CreditHold,
		twinRowId?: string,
		fields: Record<string, string> = {},
		chequesInHand?: readonly ChequeInHand[],
		numberHolder?: NumberHolder,
		memberId?: string
	) {
		super(409, traceId);
		this.name = 'ConflictError';
		this.detail = detail;
		this.holders = holders?.count;
		this.holderNames = holders?.names ?? [];
		this.existingLeadId = existingLeadId;
		this.creditHold = creditHold;
		this.twinRowId = twinRowId;
		this.fields = fields;
		this.chequesInHand = chequesInHand;
		this.numberHolder = numberHolder;
		this.memberId = memberId;
		this.message = copy ?? CONFLICT_COPY;
	}
}

/**
 * Whether a refusal names fields, each with its first code: a validation error (400 / 422), or a conflict Go puts on
 * a field (409 `mobile_taken` on `mobile`). One that names none, or no refusal of the API, is said by the banner.
 */
export function refusesFields(err: unknown): err is ValidationError | ConflictError {
	return (
		(err instanceof ValidationError || err instanceof ConflictError) &&
		Object.keys(err.fields).length > 0
	);
}

/** The inbox row an `inbox_row_duplicate` body names, when it is a real id; anything else is dropped. */
function twinRowOf(body: ApiErrorBody | null): string | undefined {
	const id = body?.twin_row_id;
	return typeof id === 'string' && isUuid(id) ? id : undefined;
}

/** The lead a `duplicate_phone` body names, when it is a real id; anything else is dropped. */
function existingLeadOf(body: ApiErrorBody | null): string | undefined {
	const id = body?.existing_lead_id;
	return typeof id === 'string' && isUuid(id) ? id : undefined;
}

/** The holder a `contact_duplicate` body names: a known kind and a real id, else dropped. */
function numberHolderOf(body: ApiErrorBody | null): NumberHolder | undefined {
	const { holder_kind: kind, holder_id: id } = body ?? {};
	if ((kind !== 'contact' && kind !== 'lead') || typeof id !== 'string' || !isUuid(id))
		return undefined;
	return { kind, id };
}

const CREDIT_REASONS: ReadonlySet<string> = new Set(['over_limit', 'overdue', 'on_hold']);

/** The position a `credit_hold` body carries, typed; a body without a known reason is not a hold we can show. */
function creditHoldOf(body: ApiErrorBody | null): CreditHold | undefined {
	const reasons = Array.isArray(body?.reasons)
		? body.reasons.filter((r): r is CreditHold['reasons'][number] => CREDIT_REASONS.has(r))
		: [];
	if (reasons.length === 0) return undefined;
	const paise = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
	// a customer in credit has a negative exposure: the only figure of the hold that may be below nothing
	const exposure = body?.exposure_paise;
	return {
		reasons,
		exposurePaise: typeof exposure === 'number' && Number.isFinite(exposure) ? exposure : 0,
		limitPaise: paise(body?.limit_paise),
		creditToApplyPaise: paise(body?.credit_to_apply_paise)
	};
}

/** The cheques an `order_has_cheques_in_hand` body lists, typed; one without an id, a number, an amount or a known status is dropped. */
function chequesOf(body: ApiErrorBody | null): readonly ChequeInHand[] {
	if (!Array.isArray(body?.cheques)) return [];
	const out: ChequeInHand[] = [];
	for (const c of body.cheques as Record<string, unknown>[]) {
		const { id, number, amount_paise: paise, status } = c ?? {};
		if (
			typeof id === 'string' &&
			isUuid(id) &&
			text(number) &&
			typeof paise === 'number' &&
			Number.isSafeInteger(paise) &&
			(status === 'in_hand' || status === 'deposited')
		)
			out.push({ id, number, amountPaise: paise, status });
	}
	return out;
}

/** The holder fields of a `role_in_use` body, typed; anything malformed is dropped. */
function holdersOf(body: ApiErrorBody | null): { count?: number; names?: readonly string[] } {
	const count =
		typeof body?.holders === 'number' && Number.isInteger(body.holders) && body.holders >= 0
			? body.holders
			: undefined;
	const names = Array.isArray(body?.holder_names)
		? body.holder_names.filter((n): n is string => typeof n === 'string' && n.trim() !== '')
		: undefined;
	return { count, names };
}

/**
 * The operator scope is dead: 409 `scope_invalid` from the BFF proxy, or Go's
 * `invalid_tenant_scope` (400) / `tenant_scope_not_found` (404). Not a domain conflict: the
 * session guard sends the operator back to /operator/tenants whatever the status.
 * `message` is the fixed user copy; Go's technical text (if any) is `detail`. `code` keeps the original code.
 */
export class ScopeInvalidError extends ApiError {
	declare readonly status: number;

	constructor(
		public readonly detail?: string,
		traceId?: string,
		status = 409
	) {
		super(status, traceId, SCOPE_INVALID_CODE);
		this.name = 'ScopeInvalidError';
		this.message = codeCopy(SCOPE_INVALID_CODE) ?? SCOPE_EXPIRED_MESSAGE;
	}
}

/**
 * 409 `scope_changed` from the BFF proxy: the page that made the call shows another tenant context
 * than the (shared) scope cookie now names, typically because another tab entered or left one. The
 * call never reached Go. The session guard re-runs the (app) layout so the page catches up; this is
 * not a failed action, and its copy says what is happening.
 */
export class ScopeChangedError extends ApiError {
	declare readonly status: 409;
	readonly detail: string | undefined;

	constructor(detail?: string, traceId?: string) {
		super(409, traceId, SCOPE_CHANGED_CODE);
		this.name = 'ScopeChangedError';
		this.detail = detail;
		this.message = codeCopy(SCOPE_CHANGED_CODE) ?? SCOPE_CHANGED_MESSAGE;
	}
}

export interface DescribeErrorOptions {
	/** Line for anything that is not an `ApiError` (a thrown string, a bug). Default "Something went wrong". */
	fallback?: string;
	/**
	 * The caller's own line per status ("You don't have permission to suspend tenants."). It replaces
	 * the generic line for its status, never a known-code copy (tenant-context refusals).
	 */
	status?: { 400?: string; 401?: string; 403?: string; 404?: string; 409?: string; 422?: string };
}

type OwnLineStatus = 400 | 401 | 403 | 404 | 409 | 422;

/**
 * The one user-facing line for any failure: toasts, inline banners, list errors.
 * Precedence, first match wins:
 *   1. not an ApiError → `fallback`
 *   2. a code in the code table → its fixed copy, EXCEPT plain `forbidden`, which the caller's own
 *      line for the status replaces (it is more specific). So a caller's 403 line never beats a
 *      `tenant_scope_*` code, `grant_exceeds_authority` or `self_modification_forbidden`.
 *   3. a dead operator scope / an error without status → its own message
 *   4. a validation error: with field errors "Check the highlighted fields." (the fields reach the form);
 *      without, the caller's 400/422 line, else the generic "request was not accepted" line
 *   5. the caller's own line for the status
 *   6. the error's own message (fixed copy; Go's text is never one: it lives in `detail`)
 */
/**
 * A failure that may pass on its own (network, timeout, 5xx, 429): the answer the user already has
 * may still be right. Any other failure (403, 404, 409, 4xx, a session or scope refusal) is an
 * ANSWER about the record or the access: what was shown before is not to be trusted.
 */
export function isTransientError(err: unknown): boolean {
	return (
		err instanceof NetworkError ||
		err instanceof TimeoutError ||
		err instanceof ServerError ||
		err instanceof RateLimitError
	);
}

export function describeError(err: unknown, options?: DescribeErrorOptions): string {
	// A caller that passes its own lines is a form or a dialog with fields on screen. A caller that passes nothing (the
	// global mutation toast, a bulk summary) has no form: "Check the highlighted fields." would point at nothing there.
	const formOnScreen = options !== undefined;
	const opts = options ?? {};
	if (!(err instanceof ApiError)) return opts.fallback ?? 'Something went wrong';
	const own = err.status === undefined ? undefined : opts.status?.[err.status as OwnLineStatus];
	const known = codeCopy(err.code, err.copyValues);
	const callerLineWins = own !== undefined && CALLER_LINE_WINS_CODES.has(err.code ?? '');
	if (known !== undefined && !callerLineWins) return known;
	if (
		err instanceof ScopeInvalidError ||
		err instanceof ScopeChangedError ||
		err.status === undefined
	) {
		return err.message;
	}
	if (err instanceof ValidationError) {
		return err.hasFieldErrors && formOnScreen ? err.message : (own ?? VALIDATION_FALLBACK_COPY);
	}
	if (own === undefined) {
		return err.message;
	}
	return own;
}

/**
 * The failure of a "reason" dialog (suspend, deactivate, ...): a field error on
 * `reason` stays on the field; anything else is the one banner line from `describeError`.
 */
export function describeReasonError(
	err: unknown,
	opts: DescribeErrorOptions
): { reasonError: string | null; banner: string | null } {
	if (err instanceof ValidationError && err.fields.reason) {
		return { reasonError: err.fields.reason, banner: null };
	}
	return { reasonError: null, banner: describeError(err, opts) };
}

// ── Legacy compat ─────────────────────────────────────────────────────────

/** Type predicate — narrows `unknown` to `ApiError` safely. */
export function isApiError(value: unknown): value is ApiError {
	return value instanceof ApiError;
}

/** Sentinel codes used by bff-client.ts (preserved for backward compat). */
export const TRANSPORT_ERROR = 'transport';
export const REFRESH_FAILED = 'auth.refresh_failed';
