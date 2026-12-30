/**
 * A refusal Go answers with a code and no field list (`invalid_date`, `cheque_duplicate`, `bounce_charge_needs_order`,
 * `credit_terms_need_manage`, ...) belongs on the field that caused it: the sheet or dialog throws it again as a field
 * error, so it shows beside the input and the first invalid field takes focus. A field message is always a catalogue
 * key, never a sentence (`field-error-copy.ts`), so each code that can land on a field has its line under
 * `form.errors` here. Anything else passes through unchanged.
 */
import { lineKey } from '#lib/utils/line-errors.ts';
import { ApiError, ConflictError, MissingFieldError, ValidationError } from './api-errors.ts';

/** The form line of each code that can be said on a field. */
const FIELD_KEYS: Readonly<Record<string, string>> = {
	invalid_date: 'form.errors.invalidDate',
	cheque_duplicate: 'form.errors.chequeDuplicate',
	bounce_charge_needs_order: 'form.errors.bounceChargeNeedsOrder',
	cheque_payment_use_register: 'form.errors.chequePaymentUseRegister',
	credit_terms_need_manage: 'form.errors.creditTermsNeedManage',
	invoice_total_mismatch: 'form.errors.invoiceTotalMismatch',
	// Purchase (5g): the batch of a goods receipt or a return, the line of a short note, the payment's on-account money
	invalid_batch: 'form.errors.invalidBatch',
	batch_not_from_supplier: 'form.errors.batchNotFromSupplier',
	bill_line_required: 'form.errors.billLineRequired',
	credit_note_recorded: 'form.errors.creditNoteRecorded',
	exceeds_outstanding: 'form.errors.exceedsOutstanding',
	// a reference already on another payment
	payment_duplicate_reference: 'form.errors.paymentDuplicateReference',
	drug_licence_duplicate: 'form.errors.drugLicenceDuplicate',
	// apply credit: a line of the bills, the date of the money
	exceeds_credit: 'form.errors.exceedsCredit',
	target_not_open: 'form.errors.targetNotOpen',
	source_not_credit: 'form.errors.sourceNotCredit',
	not_same_party: 'form.errors.notSameParty',
	applied_before_document: 'form.errors.appliedBeforeDocument',
	before_money: 'form.errors.beforeMoney',
	not_allowed: 'form.errors.notAllowed',
	date_in_future: 'form.errors.dateInFuture',
	// GOR-I1: a lead's state is a code of Go's one list (a field-less 422 from CRM)
	state_code_invalid: 'form.errors.stateCodeInvalid',
	gstin_invalid: 'form.errors.gstinInvalid'
};

/**
 * Go names a refused line of a list by its place in the request (`items[2].product_id`, a product without an HSN): each
 * refused line's code is kept under that line (`items.2`, `line-errors.ts`) and the first under the list (`items`), so
 * the line editor says it on the line. The form's lines must be sent in their order. Everything else (the other
 * fields, an error that is not a field refusal) is kept as it is. A `missing_field` refusal stays a `MissingFieldError`
 * with the record it names, so a form whose note says it (`says={saidByNote}`) still knows it and says it once.
 *
 * A form that sends only some of its lines (the credit lines with an amount) passes `formIndex`: the line of the form a
 * sent line came from. Go may answer a line refusal as a 409 (`exceeds_outstanding`): it is read the same, and answered
 * as a `ValidationError` with the 409 and the code it had.
 */
export function onLines(
	err: unknown,
	list: string,
	formIndex: (sent: number) => number = (sent) => sent
): unknown {
	if (!(err instanceof ValidationError) && !(err instanceof ConflictError)) return err;
	const at = new RegExp(`^${list}\\[(\\d+)\\]`);
	const fields: Record<string, string> = {};
	let first: string | undefined;
	for (const [field, code] of Object.entries(err.fields)) {
		const index = at.exec(field)?.[1];
		if (index === undefined) {
			fields[field] = code;
			continue;
		}
		first ??= code;
		fields[lineKey(list, formIndex(Number(index)))] ??= code;
	}
	if (first === undefined) return err;
	fields[list] = first;
	if (err instanceof MissingFieldError)
		return new MissingFieldError(err.missing, fields, err.detail, err.traceId);
	const wrapped = new ValidationError(fields, err.status, err.detail, err.traceId);
	wrapped.code = err.code;
	return wrapped;
}

/** `byCode` maps a Go error code to the form field it is about. */
export function onField(err: unknown, byCode: Readonly<Record<string, string>>): unknown {
	if (!(err instanceof ApiError) || err.code === undefined) return err;
	if (!Object.hasOwn(byCode, err.code) || !Object.hasOwn(FIELD_KEYS, err.code)) return err;
	if (err instanceof ValidationError && err.hasFieldErrors) return err;
	const wrapped = new ValidationError({ [byCode[err.code]]: FIELD_KEYS[err.code] }, 422);
	wrapped.code = err.code;
	return wrapped;
}

/**
 * Go names a field by its own word (`paid_on`, an order refund's day) where the form calls it by another
 * (`refunded_on`): the refusal is said again under the form's name, with the codes it had. Anything that is not a
 * field refusal passes through unchanged.
 */
export function onFieldNames(err: unknown, byField: Readonly<Record<string, string>>): unknown {
	if (!(err instanceof ValidationError) || err instanceof MissingFieldError) return err;
	if (!Object.keys(err.fields).some((f) => Object.hasOwn(byField, f))) return err;
	const fields = Object.fromEntries(
		Object.entries(err.fields).map(([field, code]) => [
			Object.hasOwn(byField, field) ? byField[field] : field,
			code
		])
	);
	const renamed = new ValidationError(fields, err.status, err.detail, err.traceId);
	renamed.code = err.code;
	return renamed;
}
