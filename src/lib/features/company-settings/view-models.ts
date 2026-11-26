/**
 * Company-settings view-models: pure functions between Go's policy + option metadata and what the form
 * draws and sends. The one copy table (`SETTING_COPY`) words every setting; Go's `options` decide which
 * settings exist, their kind, bounds and who may change them, so a setting Go adds shows up (worded from
 * its key) before this table learns it.
 *
 * Strict purity: no async, no side effects, no DOM, no i18n calls.
 */
import type { CompanyPolicy, CompanySettingOptionDto } from './schemas';

/** A value the form holds for one setting (an empty number field is `null`, never sent). */
export type DraftValue = number | boolean | string | number[] | string[] | null;
export type Draft = Record<string, DraftValue>;
/** Money in paise and rates in basis points travel whole; people read rupees and percent. */
export type WireUnit = 'bps' | 'paise';

interface SettingChoice {
	value: string;
	label: string;
}
export interface SettingField {
	option: CompanySettingOptionDto;
	label: string;
	hint?: string;
	unit?: WireUnit;
	prefix?: string;
	suffix?: string;
	choices: SettingChoice[];
}
export interface SettingGroup {
	id: string;
	title: string;
	fields: SettingField[];
}

const SHORTAGE = {
	hold: 'Hold the order',
	refuse: 'Refuse the order',
	partial_backorder: 'Part ship, back-order the rest',
	partial_reduce: 'Part ship, reduce the order'
};
const WARN_BLOCK = { warn: 'Warn only', block: 'Block' };

interface Copy {
	label: string;
	hint?: string;
	unit?: WireUnit;
	prefix?: string;
	suffix?: string;
	choices?: Record<string, string>;
}

const GROUP_TITLES: Record<string, string> = {
	expiry: 'Expiry',
	fulfilment: 'Fulfilment',
	pricing: 'Pricing',
	invoice: 'Invoice',
	tax: 'Tax',
	doc: 'Documents',
	einvoice: 'E-invoicing',
	eway: 'E-way bill',
	payment: 'Payments',
	credit: 'Credit',
	drug_schedule: 'Drug schedule'
};

const SETTING_COPY: Record<string, Copy> = {
	'expiry.stop_months_before': {
		label: 'Stop selling before expiry',
		hint: '0 sells to the last day of the printed month; 1 stops at the start of it.',
		suffix: 'months'
	},
	'expiry.warning_days': {
		label: 'Expiry alerts',
		hint: 'Days before the last sellable day, up to four, separated by commas.',
		suffix: 'days'
	},
	'fulfilment.shortage_allowed': {
		label: 'Allowed when stock falls short',
		hint: 'What a person confirming an order may choose.',
		choices: SHORTAGE
	},
	'fulfilment.shortage_default': {
		label: 'Default when stock falls short',
		hint: 'Must be one of the allowed ones.',
		choices: SHORTAGE
	},
	'fulfilment.hold_keeps_available': {
		label: 'A held order keeps its stock available',
		hint: 'Off releases the stock for other orders until the hold ends.'
	},
	'fulfilment.invoice_timing': {
		label: 'Invoice at',
		choices: { at_pack: 'Packing', at_dispatch: 'Dispatch' }
	},
	'pricing.rate_override': { label: 'Reps may change the rate on an order' },
	'pricing.discount_enabled': { label: 'Allow discounts' },
	'pricing.discount_max_bps': { label: 'Largest discount', unit: 'bps', suffix: '%' },
	'pricing.scheme_enabled': { label: 'Allow schemes (free quantity)' },
	'pricing.scheme_valuation': {
		label: 'Value a scheme as',
		choices: { free_quantity: 'Free quantity', discount_equivalent: 'Equivalent discount' }
	},
	'invoice.round_off': {
		label: 'Round the invoice total',
		choices: { none: 'Do not round', nearest_rupee: 'To the nearest rupee' }
	},
	'tax.credit_note_split': {
		label: 'Split a credit note across GST rates',
		choices: { pro_rata: 'Pro rata', manual_by_rate: 'Manually, by rate' }
	},
	'doc.invoice_prefix': {
		label: 'Invoice number prefix',
		hint: 'One to four capital letters or digits.'
	},
	'doc.credit_note_prefix': {
		label: 'Credit note number prefix',
		hint: 'One to four capital letters or digits, different from the invoice prefix.'
	},
	'einvoice.mode': {
		label: 'E-invoicing',
		choices: { off: 'Off', manual_irn: 'Enter the IRN by hand' }
	},
	'eway.enforcement': { label: 'Dispatch without an e-way bill', choices: WARN_BLOCK },
	'payment.advance_mode': {
		label: 'Advance payment',
		choices: {
			none: 'Not asked',
			any_amount: 'Any amount',
			percent: 'A percent of the order',
			fixed: 'A fixed sum'
		}
	},
	'payment.advance_value': {
		label: 'Advance asked',
		hint: 'A percent of the order, or a sum in rupees, by the advance above.'
	},
	'payment.part_payments': { label: 'Allow part payments' },
	'payment.overpayment': {
		label: 'When a customer pays too much',
		choices: {
			refuse: 'Refuse the payment',
			customer_credit: 'Keep it as customer credit',
			refund_due: 'Mark a refund due'
		}
	},
	'payment.dispatch_gate': {
		label: 'Dispatch only after',
		choices: {
			none: 'No condition',
			advance_met: 'The advance is paid',
			full_payment: 'Full payment'
		}
	},
	'payment.completion_rule': {
		label: 'An order completes on',
		choices: { full_payment: 'Full payment', on_delivery: 'Delivery' }
	},
	'credit.enabled': { label: 'Sell on credit' },
	'credit.enforcement': { label: 'Past the credit limit', choices: WARN_BLOCK },
	'credit.default_limit_paise': {
		label: 'Default credit limit',
		hint: 'For a customer with no limit of their own.',
		unit: 'paise',
		prefix: '₹'
	},
	'credit.default_terms_days': { label: 'Default payment terms', suffix: 'days' },
	'credit.block_on_overdue': { label: 'Block a customer with an overdue invoice' },
	'credit.overdue_grace_days': { label: 'Grace before overdue blocks', suffix: 'days' },
	'drug_schedule.mode': {
		label: 'Record the drug schedule on a product',
		choices: { off: 'Off', optional: 'Optional', required: 'Required' }
	}
};

/** `partial_backorder` read as words, for a value Go added before the table was told. */
const humanise = (raw: string): string => {
	const words = raw.replaceAll('_', ' ');
	return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Dates, one per financial year: shown, never edited from this form (Go: a date map). */
const READ_ONLY_KINDS: ReadonlySet<CompanySettingOptionDto['kind']> = new Set(['date_map']);

const fieldOf = (option: CompanySettingOptionDto): SettingField => {
	const copy = SETTING_COPY[option.key];
	const name = option.key.split('.').slice(1).join('.');
	return {
		option,
		label: copy?.label ?? humanise(name),
		hint: copy?.hint,
		unit: copy?.unit,
		prefix: copy?.prefix,
		suffix: copy?.suffix,
		choices: (option.options ?? []).map((value) => ({
			value,
			label: copy?.choices?.[value] ?? humanise(value)
		}))
	};
};

/** The editable settings, grouped in the order Go lists them. */
export function settingGroups(options: readonly CompanySettingOptionDto[]): SettingGroup[] {
	const groups = new Map<string, SettingGroup>();
	for (const option of options) {
		if (READ_ONLY_KINDS.has(option.kind)) continue;
		const group = groups.get(option.group) ?? {
			id: option.group,
			title: GROUP_TITLES[option.group] ?? humanise(option.group),
			fields: []
		};
		group.fields.push(fieldOf(option));
		groups.set(option.group, group);
	}
	return [...groups.values()];
}

/** One setting by its dotted key (`expiry.stop_months_before`) out of the policy's groups. */
export function settingValue(policy: CompanyPolicy, key: string): unknown {
	let at: unknown = policy;
	for (const part of key.split('.')) {
		if (typeof at !== 'object' || at === null) return undefined;
		at = (at as Record<string, unknown>)[part];
	}
	return at;
}

const isList = (v: unknown): v is unknown[] => Array.isArray(v);

/** Every editable setting at its saved value (lists copied: the form never edits the cached policy). */
export function draftOf(options: readonly CompanySettingOptionDto[], policy: CompanyPolicy): Draft {
	const draft: Draft = {};
	for (const option of options) {
		if (READ_ONLY_KINDS.has(option.kind)) continue;
		const value = settingValue(policy, option.key);
		if (value !== undefined) draft[option.key] = (isList(value) ? [...value] : value) as DraftValue;
	}
	return draft;
}

/** Equal by value; lists in any order (a warning-days list is a set). */
export const sameSetting = (a: unknown, b: unknown): boolean =>
	isList(a) && isList(b)
		? a.length === b.length && [...a].sort().join('\u0000') === [...b].sort().join('\u0000')
		: a === b;

export interface Changes {
	/** `{ group: { setting: value } }`, as the PATCH reads it. */
	changes: Record<string, Record<string, unknown>>;
	/** The dotted keys that moved, in option order. */
	keys: string[];
}

/** What differs from the saved policy: nothing else is sent (Go: a supplied-key partial update). */
export function changesOf(
	options: readonly CompanySettingOptionDto[],
	policy: CompanyPolicy,
	draft: Draft
): Changes {
	const out: Changes = { changes: {}, keys: [] };
	for (const option of options) {
		const next = draft[option.key];
		if (next === undefined || next === null) continue;
		if (sameSetting(next, settingValue(policy, option.key))) continue;
		const [group = '', ...rest] = option.key.split('.');
		(out.changes[group] ??= {})[rest.join('.')] = next;
		out.keys.push(option.key);
	}
	return out;
}

/** Go asks a reason when a tax, document or compliance setting moves: the options that need `tax.manage`. */
export function reasonRequired(
	options: readonly CompanySettingOptionDto[],
	keys: readonly string[]
): boolean {
	return options.some((o) => o.permission === 'tax.manage' && keys.includes(o.key));
}

/** Which of the two write permissions the caller holds (`company_settings.manage`, `company_settings.tax.manage`). */
export interface HeldWrites {
	manage: boolean;
	taxManage: boolean;
}

/** May the caller change this setting? The permission its option names (Go stays the enforcer). */
export function mayChange(
	option: Pick<CompanySettingOptionDto, 'permission'>,
	held: HeldWrites
): boolean {
	return option.permission === 'tax.manage' ? held.taxManage : held.manage;
}

export const fromWire = (unit: WireUnit | undefined, wire: number): number =>
	unit ? wire / 100 : wire;
export const toWire = (unit: WireUnit | undefined, shown: number): number =>
	unit ? Math.round(shown * 100) : shown;

export interface IntListRule {
	min?: number;
	max?: number;
	maxItems?: number;
}
export type IntListResult = { ok: true; value: number[] } | { ok: false; code: string };

/** "30, 90 180" to `[180, 90, 30]`: whole numbers inside the bounds, no repeats, largest first (how Go stores it). */
export function parseIntList(text: string, rule: IntListRule): IntListResult {
	const parts = text.split(/[\s,]+/).filter(Boolean);
	if (parts.some((p) => !/^\d+$/.test(p))) return { ok: false, code: 'invalid_type' };
	const numbers = parts.map(Number);
	if (numbers.some((n) => n < (rule.min ?? 0) || n > (rule.max ?? Number.MAX_SAFE_INTEGER))) {
		return { ok: false, code: 'out_of_range' };
	}
	if (new Set(numbers).size !== numbers.length) return { ok: false, code: 'duplicate' };
	if (rule.maxItems !== undefined && numbers.length > rule.maxItems) {
		return { ok: false, code: 'too_many' };
	}
	return { ok: true, value: numbers.sort((a, b) => b - a) };
}
export const formatIntList = (values: readonly number[]): string => values.join(', ');

const PREFIX = /^[A-Z0-9]{1,4}$/;
const MAX_BPS = 10_000;

/**
 * The refusals Go would answer, found before the request (a field's code, as Go names it), so the form
 * says them at once. Go stays the authority: its 422 renders as ever.
 */
export function validateDraft(
	options: readonly CompanySettingOptionDto[],
	draft: Draft
): Record<string, string> {
	const errors: Record<string, string> = {};
	for (const option of options) {
		const value = draft[option.key];
		if (value === undefined) continue;
		if (option.kind === 'int') {
			if (value === null) errors[option.key] = 'required';
			else if (
				typeof value === 'number' &&
				(value < (option.min ?? 0) || value > (option.max ?? Number.MAX_SAFE_INTEGER))
			) {
				errors[option.key] = 'out_of_range';
			}
		} else if (option.kind === 'int_list' && typeof value === 'string') {
			// text typed into a list field that does not read as the list Go accepts: refused, never dropped
			const typed = parseIntList(value, {
				min: option.min,
				max: option.max,
				maxItems: option.max_items
			});
			if (!typed.ok) errors[option.key] = typed.code;
		} else if (option.kind === 'enum_set' && isList(value) && value.length === 0) {
			errors[option.key] = 'required';
		} else if (option.kind === 'code') {
			if (value === '') errors[option.key] = 'required';
			else if (typeof value === 'string' && !PREFIX.test(value))
				errors[option.key] = 'invalid_format';
		}
	}
	const allowed = draft['fulfilment.shortage_allowed'];
	const chosen = draft['fulfilment.shortage_default'];
	if (
		isList(allowed) &&
		typeof chosen === 'string' &&
		allowed.length > 0 &&
		!allowed.includes(chosen as never)
	) {
		errors['fulfilment.shortage_default'] = 'not_in_allowed';
	}
	const mode = draft['payment.advance_mode'];
	const advance = draft['payment.advance_value'];
	if ((mode === 'percent' || mode === 'fixed') && !errors['payment.advance_value']) {
		if (typeof advance !== 'number' || advance <= 0)
			errors['payment.advance_value'] = 'value_required';
		else if (mode === 'percent' && advance > MAX_BPS)
			errors['payment.advance_value'] = 'out_of_range';
	}
	if (
		draft['doc.invoice_prefix'] !== undefined &&
		draft['doc.invoice_prefix'] === draft['doc.credit_note_prefix'] &&
		!errors['doc.credit_note_prefix']
	) {
		errors['doc.credit_note_prefix'] = 'duplicate';
	}
	return errors;
}

/** One sentence per code Go (or `validateDraft`) names; a code not listed falls back to a plain line. */
export function settingErrorCopy(code: string): string {
	return ERROR_COPY[code] ?? 'This value is not accepted.';
}
/** The reason Go asks with a tax, document or compliance change (1 to 500 characters, one line). */
export const REASON_MAX = 500;
export function reasonErrorCopy(code: string): string {
	return (
		{
			required: 'Say why this changes: it goes on the record.',
			too_long: `Keep the reason under ${REASON_MAX} characters.`,
			invalid_characters: 'Use plain text, on one line.'
		}[code] ?? 'This reason is not accepted.'
	);
}

const ERROR_COPY: Record<string, string> = {
	required: 'Enter a value.',
	out_of_range: 'This is outside the allowed range.',
	invalid_type: 'Enter whole numbers only.',
	invalid_format: 'Use one to four capital letters or digits.',
	not_an_option: 'Choose one of the listed options.',
	not_in_allowed: 'Pick one of the allowed handlings above.',
	duplicate: 'This must be different, with no repeats.',
	too_many: 'Too many values.',
	value_required: 'Enter the advance asked.',
	value_not_allowed: 'This does not apply to the advance chosen.',
	in_future: 'A date cannot be in the future.',
	unknown_setting: 'This setting is not available.',
	managed_elsewhere: 'This changes somewhere else.',
	schedule_in_use: 'A product still carries a drug schedule.'
};
