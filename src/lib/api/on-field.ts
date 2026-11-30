/**
 * A refusal Go answers with a code and no field list (`invalid_date`, `cheque_duplicate`, `bounce_charge_needs_order`,
 * `credit_terms_need_manage`, ...) belongs on the field that caused it: the sheet or dialog throws it again as a field
 * error, so it shows beside the input and the first invalid field takes focus. A field message is always a catalogue
 * key, never a sentence (`field-error-copy.ts`), so each code that can land on a field has its line under
 * `form.errors` here. Anything else passes through unchanged.
 */
import { ApiError, ValidationError } from './errors.ts';

/** The form line of each code that can be said on a field. */
const FIELD_KEYS: Readonly<Record<string, string>> = {
	invalid_date: 'form.errors.invalidDate',
	cheque_duplicate: 'form.errors.chequeDuplicate',
	bounce_charge_needs_order: 'form.errors.bounceChargeNeedsOrder',
	cheque_payment_use_register: 'form.errors.chequePaymentUseRegister',
	credit_terms_need_manage: 'form.errors.creditTermsNeedManage',
	invoice_total_mismatch: 'form.errors.invoiceTotalMismatch'
};

/** `byCode` maps a Go error code to the form field it is about. */
export function onField(err: unknown, byCode: Readonly<Record<string, string>>): unknown {
	if (!(err instanceof ApiError) || err.code === undefined) return err;
	if (!Object.hasOwn(byCode, err.code) || !Object.hasOwn(FIELD_KEYS, err.code)) return err;
	if (err instanceof ValidationError && err.hasFieldErrors) return err;
	const wrapped = new ValidationError({ [byCode[err.code]]: FIELD_KEYS[err.code] }, 422);
	wrapped.code = err.code;
	return wrapped;
}
