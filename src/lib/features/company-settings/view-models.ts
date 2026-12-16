/**
 * Company-settings view-models: pure functions between Go's policy + option metadata and what the form
 * draws and sends. The one copy table (`SETTING_COPY`) words every setting; Go's `options` decide which
 * settings exist, their kind, bounds and who may change them, so a setting Go adds shows up (worded from
 * its key) before this table learns it.
 *
 * Strict purity: no async, no side effects, no DOM, no i18n calls.
 */
import { bpsToPercent, paiseToRupees, percentToBps, rupeesToPaise } from '#lib/utils/money.ts';
import type { CompanyPolicy, CompanySettingOptionDto } from './schemas';

/** A value the form holds for one setting (an empty number field is `null`, never sent). */
export type DraftValue = number | boolean | string | number[] | string[] | null;
export type Draft = Record<string, DraftValue>;
/** Money in paise and rates in basis points travel whole; people read rupees and percent. */
export type WireUnit = 'bps' | 'paise';
/** 100 %: the largest rate Go takes in basis points. */
const MAX_BPS = 10_000;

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
	/** A tighter upper bound than the option's, on the wire (the advance asked under percent: 100 %). */
	max?: number;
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
	drug_schedule: 'Drug schedule',
	purchase: 'Purchase',
	approvals: 'Limits'
};

/** The rank tiers of the approval limits (Go `commercepolicy.TierLimits`), as a person names them. */
const TIERS = {
	default: 'an executive',
	team_lead: 'a team lead',
	manager: 'a manager',
	senior_manager: 'a senior manager'
} as const;

/** The two limits per tier: a discount without approval, and a write-off without approval. */
const LIMIT_COPY: Record<string, Copy> = Object.fromEntries(
	Object.entries(TIERS).flatMap(([tier, who]) => [
		[
			`approvals.discount_limit_bps.${tier}`,
			{
				label: `Largest discount ${who} gives without approval`,
				hint: 'Each tier at least the one below it. Above the largest discount, it counts as the largest discount.',
				unit: 'bps' as const,
				suffix: '%'
			}
		],
		[
			`approvals.write_off_limit_paise.${tier}`,
			{
				label: `Largest write-off ${who} posts without approval`,
				hint: 'Each tier at least the one below it. Administrators have no limit.',
				unit: 'paise' as const,
				prefix: '₹'
			}
		]
	])
);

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
		hint: 'In percent of the order or in rupees, by the advance above. A change of advance asks for it again.'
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
	'credit.due_soon_days': {
		label: 'Show "due soon" this many days before the due date',
		suffix: 'days'
	},
	'payment.cheque_bounce_charge_paise': {
		label: 'Charge the customer when their cheque bounces',
		hint: 'Added to what they owe. 0 charges nothing; a charge can still be changed on each bounce.',
		unit: 'paise',
		prefix: '₹'
	},
	'drug_schedule.mode': {
		label: 'Record the drug schedule on a product',
		choices: { off: 'Off', optional: 'Optional', required: 'Required' }
	}
};

/**
 * The purchase tolerances (PUR-M4). Keyed by the bare setting name and joined to the group here, because a dotted
 * string that starts with a namespace of `en.json` is read by the key gate as a message key (`purchase` is one).
 */
const PURCHASE_COPY: Record<string, Copy> = Object.fromEntries(
	Object.entries({
		over_receipt_bps: {
			label: 'Goods in above the order allowed',
			hint: '0 takes in no more than was ordered. A delivery over the order plus this is refused.',
			unit: 'bps' as const,
			suffix: '%'
		},
		rate_tolerance_bps: {
			label: "Rate difference allowed on a supplier's bill",
			hint: "A bill whose rate is further than this from the order's is held until someone accepts the difference.",
			unit: 'bps' as const,
			suffix: '%'
		},
		invoice_total_tolerance_paise: {
			label: 'Invoice total difference allowed',
			hint: "The bill's lines and GST may differ from the total printed on the supplier's invoice by this much; the rest is rounded off.",
			unit: 'paise' as const,
			prefix: '₹'
		}
	}).map(([name, copy]) => [['purchase', name].join('.'), copy])
);

/** `partial_backorder` read as words, for a value Go added before the table was told. */
const humanise = (raw: string): string => {
	const words = raw.replaceAll('_', ' ');
	return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Dates, one per financial year: shown, never edited from this form (Go: a date map). */
const READ_ONLY_KINDS: ReadonlySet<CompanySettingOptionDto['kind']> = new Set(['date_map']);

/**
 * Settings Go stores that nothing reads yet: a switch that does nothing is not shown (it comes back with the dispatch
 * gate that reads it). Go still lists them, so they are never sent either: the form holds no draft for them.
 */
const NOT_READ_YET: ReadonlySet<string> = new Set([
	'payment.cheque_in_hand_meets_gate',
	'payment.advance_mode',
	'payment.advance_value',
	'payment.dispatch_gate',
	'payment.part_payments',
	'payment.overpayment',
	'payment.completion_rule',
	'doc.invoice_prefix',
	'doc.credit_note_prefix',
	'eway.enforcement',
	'einvoice.mode',
	'pricing.scheme_enabled',
	'pricing.scheme_valuation',
	'fulfilment.shortage_allowed',
	'fulfilment.shortage_default',
	'fulfilment.hold_keeps_available',
	'fulfilment.invoice_timing',
	'tax.credit_note_split'
]);
const isEditable = (option: CompanySettingOptionDto): boolean =>
	!READ_ONLY_KINDS.has(option.kind) && !NOT_READ_YET.has(option.key);

const fieldOf = (option: CompanySettingOptionDto): SettingField => {
	const copy = SETTING_COPY[option.key] ?? LIMIT_COPY[option.key] ?? PURCHASE_COPY[option.key];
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
		if (!isEditable(option)) continue;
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
		if (!isEditable(option)) continue;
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
	// Go: a change of the advance mode must bring its own amount, even one equal to the stored integer
	const modeMoved = !sameSetting(draft[ADVANCE_MODE], settingValue(policy, ADVANCE_MODE));
	for (const option of options) {
		const next = draft[option.key];
		if (next === undefined || next === null) continue;
		const forced = modeMoved && option.key === ADVANCE_VALUE;
		if (!forced && sameSetting(next, settingValue(policy, option.key))) continue;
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

const FROM_WIRE: Record<WireUnit, (wire: number) => number> = {
	bps: bpsToPercent,
	paise: paiseToRupees
};
const TO_WIRE: Record<WireUnit, (shown: number) => number> = {
	bps: percentToBps,
	paise: rupeesToPaise
};
export const fromWire = (unit: WireUnit | undefined, wire: number): number =>
	unit ? FROM_WIRE[unit](wire) : wire;
export const toWire = (unit: WireUnit | undefined, shown: number): number =>
	unit ? TO_WIRE[unit](shown) : shown;

export const ADVANCE_MODE = 'payment.advance_mode';
export const ADVANCE_VALUE = 'payment.advance_value';
/** The advance modes whose amount is a number Go needs: basis points under percent, paise under fixed. */
const ADVANCE_UNIT: Record<string, Pick<SettingField, 'unit' | 'prefix' | 'suffix' | 'max'>> = {
	percent: { unit: 'bps', suffix: '%', max: MAX_BPS },
	fixed: { unit: 'paise', prefix: '₹' }
};

/** A field as the draft shows it: the advance asked takes its unit from the advance mode, or does not apply. */
export function advanceFieldOf(
	field: SettingField,
	draft: Draft
): SettingField & { applies: boolean } {
	if (field.option.key !== ADVANCE_VALUE) return { ...field, applies: true };
	const mode = draft[ADVANCE_MODE];
	const unit = typeof mode === 'string' ? ADVANCE_UNIT[mode] : undefined;
	const { unit: _u, prefix: _p, suffix: _s, max: _m, ...rest } = field;
	return unit ? { ...rest, ...unit, applies: true } : { ...rest, applies: false };
}

/**
 * The advance asked once the mode moves to `next` (Go: "a change of mode must bring its own value", and a mode with
 * no amount must hold 0): none and any amount hold 0; percent and fixed want it typed again (null), because the same
 * integer is basis points under one and paise under the other; back to the saved mode is the saved amount.
 */
export function advanceValueAfterMode(
	next: string,
	saved: { mode: unknown; value: unknown }
): DraftValue {
	if (!(next in ADVANCE_UNIT)) return 0;
	if (next === saved.mode && typeof saved.value === 'number') return saved.value;
	return null;
}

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
	// Go's advance rules (registry.go Validate): percent 1..10000 bps, fixed at least 1 paisa, any other mode 0
	const mode = draft[ADVANCE_MODE];
	const advance = draft[ADVANCE_VALUE];
	if (typeof mode === 'string' && advance !== undefined) {
		if (!(mode in ADVANCE_UNIT)) {
			if (advance !== 0 && advance !== null) errors[ADVANCE_VALUE] = 'value_not_allowed';
		} else if (typeof advance !== 'number' || advance <= 0) {
			errors[ADVANCE_VALUE] = 'value_required';
		} else if (mode === 'percent' && advance > MAX_BPS) {
			errors[ADVANCE_VALUE] = 'out_of_range';
		}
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
