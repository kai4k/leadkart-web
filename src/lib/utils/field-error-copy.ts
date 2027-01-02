/**
 * What a field's error says, from ONE place: the only way a field message reaches the screen. It arrives in one of
 * two shapes, and `fieldMessageText` turns each into the sentence the user reads:
 *
 *   - an i18n KEY (`auth.errors.emailRequired`): what a request schema carries as its message. The schema is shared
 *     with server actions, which cannot call `$_`, so the stable key travels and the renderer translates it;
 *   - an API CODE (`required`, `too_long`, `invalid_characters`): the Go API names a refused field with a code,
 *     never a sentence.
 *
 * Anything else is NOT shown: a Zod default for a rule outside the few `zodDefaultKey` names, a sentence nobody
 * put in the catalogue, a code this table does not know, a key `en.json` lacks, a key outside the error namespaces,
 * a key that names a branch or a sentence with a placeholder all read `form.invalid`. There is no branch that returns
 * the message itself, so no library or server text reaches a user whatever a schema forgot.
 * (A unit test enumerates every key the schemas can produce and fails on one the catalogue lacks.)
 */
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';

const CODE_KEYS: Record<string, string> = {
	required: 'form.required',
	// a supplier's credit note whose tax by rate does not add up, or charges more than its rate
	total_mismatch: 'form.errors.creditNoteTotal',
	above_rate: 'form.errors.taxAboveRate',
	too_long: 'form.tooLong',
	invalid_characters: 'form.invalidCharacters',
	// a refused number or length on a filter or an audit reason (`errors{<param>: [too_small]}`), and the two format codes
	too_small: 'form.tooSmall',
	too_large: 'form.tooLarge',
	invalid_email: 'form.errors.emailInvalid',
	tcs_too_high: 'form.errors.tcsTooHigh',
	field_not_set: 'form.errors.fieldNotSet',
	invalid_slug: 'form.errors.slugLength',
	// value-object refusals (identity/ports/errcodes.go FieldCode*): one code each, the copy states the format
	invalid_gstin: 'form.errors.gstinInvalid',
	invalid_pan: 'form.errors.panInvalid',
	invalid_drug_licence: 'form.errors.drugLicenceInvalid',
	invalid_phone: 'form.errors.phoneInvalid',
	// a drug licence that would end before it starts
	before_valid_from: 'form.errors.beforeValidFrom',
	// a member's mobile another current member of the company holds (409 `errors{mobile: [mobile_taken]}`, lane OW)
	mobile_taken: 'form.errors.mobileTaken',
	// a reminder moved to a time that has passed (422 `due_in_past`, put on the time field by its gateway)
	due_in_past: 'form.errors.dueInPast',
	// an address a member of this company or a person current elsewhere holds (409 `errors{email: [email_taken]}`)
	email_taken: 'form.errors.emailTaken',
	// a fill-only field another write filled first (422 `field_already_set`), an opening bill's number the party's
	// bill of that date has (409 `bill_number_taken`) or an entry that is no bill (`not_a_bill`; lane OA), a value
	// another record holds (409 `already_exists`: neutral here; the batch fill sheet says it in batch words, lane LN)
	field_already_set: 'form.errors.fieldAlreadySet',
	bill_number_taken: 'form.errors.billNumberTaken',
	not_a_bill: 'form.errors.notABill',
	already_exists: 'form.errors.alreadyExists',
	// caught on this side only: `already_exists` on a batch number, refined by the batch gateway (`conflictCodeOnField`)
	batch_number_taken: 'form.errors.batchNumberTaken',
	// the postal address names its part (`address.pincode`): required / too_long above, these two below
	invalid_pincode: 'form.errors.pinInvalid',
	invalid_city: 'form.errors.cityPincodeMismatch',
	// caught on this side only: the PAN typed is not the PAN inside the GSTIN (Go answers a field-less `tenant_invalid`)
	gstin_pan_mismatch: 'form.errors.gstinPanMismatch',
	gstin_state_mismatch: 'form.errors.gstinStateMismatch',
	// the whole-address fallback under `address`
	invalid_address: 'form.errors.addressInvalid',
	// a date after the business day (`errors.received_on`, `bill_date`, `paid_on`, a challan's date), and a GST rate
	// outside the slabs (`errors.rate_bps`)
	date_in_future: 'form.errors.dateInFuture',
	not_a_gst_slab: 'form.errors.notAGstSlab',
	// a company GST rate: confirmed on a day still to come (`errors.confirmed_on`), and the same slab under a name the
	// list already has, any case (`errors.label`)
	in_future: 'form.errors.dateInFuture',
	duplicate: 'form.errors.duplicate',
	// distribution rules (`errors{"rules[0].members": [...]}`)
	not_a_member: 'form.errors.notAMember',
	territory_needs_an_area: 'form.errors.territoryArea',
	invalid_pincode_prefix: 'form.errors.pincodePrefix',
	invalid_district: 'form.errors.district',
	invalid_state: 'form.errors.state',
	too_many: 'form.errors.tooMany',
	out_of_range: 'form.errors.outOfRange',
	// a line or a customer whose record misses a field the action needs (a product without an HSN, a customer without a
	// state): the form names the record and the field above the fields (`MissingFieldError.missing`)
	missing_field: 'form.errors.missingField',
	// a credit note's line past what it still stands for, or not a line of the invoice
	credit_note_exceeds_invoice: 'form.errors.creditNoteExceedsLine',
	credit_note_invalid: 'form.errors.creditNoteLineInvalid',
	return_exceeds_shipped: 'form.errors.returnExceedsShipped',
	batch_not_on_line: 'form.errors.batchNotOnLine',
	invalid_batch: 'form.errors.invalidBatch',
	// Go's refusal of a credit line (`errors["applications[i].amount_paise"]`), the money's date and a choice that does not apply
	exceeds_outstanding: 'form.errors.exceedsOutstanding',
	exceeds_credit: 'form.errors.exceedsCredit',
	payment_duplicate_reference: 'form.errors.paymentDuplicateReference',
	target_not_open: 'form.errors.targetNotOpen',
	// an invoice of a cancelled order still settling, an invoice whose balance is still opening, a bill that is gone
	order_settling: 'form.errors.orderSettling',
	receivable_opening: 'form.errors.receivableOpening',
	credit_target_not_found: 'form.errors.creditTargetNotFound',
	source_not_credit: 'form.errors.sourceNotCredit',
	not_same_party: 'form.errors.notSameParty',
	applied_before_document: 'form.errors.appliedBeforeDocument',
	before_money: 'form.errors.beforeMoney',
	conflicts_with_received_at: 'form.errors.conflictsWithReceivedAt',
	not_allowed: 'form.errors.notAllowed',
	// `revoked` of the permission overrides: a name listed in both arrays
	also_granted: 'form.errors.alsoGranted',
	// a breached or common password (Go's field-less 422, put on the password field by its gateway: `codeOnField`)
	password_breached: 'account.security.changePassword.errors.breached',
	// the password rule codes of `password_policy_violation` (`errors.new_password: [min_length, ...]`)
	min_length: 'form.passwordRule.min_length',
	max_length: 'form.passwordRule.max_length',
	requires_uppercase: 'form.passwordRule.requires_uppercase',
	requires_lowercase: 'form.passwordRule.requires_lowercase',
	requires_digit: 'form.passwordRule.requires_digit',
	requires_symbol: 'form.passwordRule.requires_symbol'
};

/** `namespace.camelCase` path: letters and digits in dotted segments that each start with a letter. */
const KEY_SHAPE = /^[a-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)+$/;
/** The catalogue branches a field message may read from: `form.*`, `errors.*`, `<feature>.errors.*`. */
const ERROR_NAMESPACE = /^(?:form\.|(?:[a-z][A-Za-z0-9]*\.)*errors\.)/;

export const isCopyKey = (message: string): boolean => KEY_SHAPE.test(message);

/**
 * The library's own English default for a rule nobody gave a key (zod 4 `en` locale: "Too big: expected string to
 * have <=500 characters"), read as the RULE it names, never shown. Only a length ceiling, a minimum length and a
 * numeric floor / ceiling are known; every other default (an enum, a format, a type) is not.
 */
const ZOD_LENGTH_CEILING = /^Too big: expected (?:string|array|set) to have <=\d+ /;
const ZOD_NUMBER_CEILING = /^Too big: expected number to be <=?-?[\d.]+$/;
const ZOD_LENGTH_FLOOR = /^Too small: expected (?:string|array|set) to have >=(\d+) /;
const ZOD_NUMBER_FLOOR = /^Too small: expected number to be (>=?)(-?[\d.]+)$/;

function zodDefaultKey(message: string): string | undefined {
	if (ZOD_LENGTH_CEILING.test(message)) return 'form.tooLong';
	if (ZOD_NUMBER_CEILING.test(message)) return 'form.tooLarge';
	const length = ZOD_LENGTH_FLOOR.exec(message);
	if (length) return Number(length[1]) <= 1 ? 'form.required' : 'form.tooShort';
	const floor = ZOD_NUMBER_FLOOR.exec(message);
	if (floor) {
		const [, op, n] = floor;
		if (op === '>=' && n === '0') return 'form.errors.notNegative';
		if (op === '>=' && n === '1') return 'form.errors.atLeastOne';
		if (op === '>' && n === '0') return 'form.errors.greaterThanZero';
		return 'form.tooSmall';
	}
	return undefined;
}

/**
 * A catalogue lookup that is copy: a string with no placeholder (`{min}` would reach the screen raw), from the error
 * namespaces. A lookup that finds nothing answers with the key itself (a missing key), a branch answers with an object.
 */
function copyAt(key: string, t: (key: string) => string): string | undefined {
	const text: unknown = t(key);
	return typeof text === 'string' && text !== '' && text !== key && !text.includes('{')
		? text
		: undefined;
}

export function fieldMessageText(message: string, t: (key: string) => string): string {
	const codeKey = CODE_KEYS[message] ?? zodDefaultKey(message);
	if (codeKey) return copyAt(codeKey, t) ?? t('form.invalid');
	if (isCopyKey(message) && ERROR_NAMESPACE.test(message))
		return copyAt(message, t) ?? t('form.invalid');
	return t('form.invalid');
}

export function fieldErrorCopy(message: string): string {
	return fieldMessageText(message, (key) => get(_)(key));
}

export function fieldErrorsCopy(fields: Record<string, string>): Record<string, string> {
	return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fieldErrorCopy(v)]));
}
