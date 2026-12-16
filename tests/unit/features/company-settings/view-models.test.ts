/** Pure tests for the company-settings view-models: tables in, shapes out. */
import { describe, expect, it } from 'vitest';
import {
	advanceFieldOf,
	advanceValueAfterMode,
	changesOf,
	draftOf,
	formatIntList,
	fromWire,
	mayChange,
	parseIntList,
	reasonRequired,
	settingGroups,
	settingValue,
	toWire,
	validateDraft,
	type DraftValue
} from '#lib/features/company-settings/view-models.ts';
import { OPTIONS, settingsFixture } from './fixtures.ts';

const { policy } = settingsFixture();

describe('settingValue', () => {
	it('reads a dotted key out of the policy groups', () => {
		expect(settingValue(policy, 'expiry.stop_months_before')).toBe(1);
		expect(settingValue(policy, 'doc.invoice_prefix')).toBe('INV');
		expect(settingValue(policy, 'fulfilment.shortage_allowed')).toHaveLength(4);
	});
	it('is undefined for a key the policy does not carry', () => {
		expect(settingValue(policy, 'nope.nothing')).toBeUndefined();
	});
});

describe('draftOf', () => {
	it('holds every editable setting at its saved value, and none of the read-only date map', () => {
		const draft = draftOf(OPTIONS, policy);
		expect(draft['pricing.discount_max_bps']).toBe(2000);
		expect(draft['doc.credit_note_prefix']).toBeUndefined();
		expect(draft['tax.annual_return_filed']).toBeUndefined();
	});
	it('copies lists, so editing the draft never edits the cached policy', () => {
		const draft = draftOf(OPTIONS, policy);
		expect(draft['expiry.warning_days']).not.toBe(policy.expiry.warning_days);
		expect(draft['expiry.warning_days']).toEqual([180, 90, 30]);
	});
});

describe('changesOf', () => {
	it('is empty for an untouched draft', () => {
		expect(changesOf(OPTIONS, policy, draftOf(OPTIONS, policy))).toEqual({ changes: {}, keys: [] });
	});
	it('sends only what moved, nested group then setting as Go reads it', () => {
		const draft = {
			...draftOf(OPTIONS, policy),
			'pricing.discount_max_bps': 1500,
			'doc.invoice_prefix': 'LK'
		};
		expect(changesOf(OPTIONS, policy, draft)).toEqual({
			changes: { pricing: { discount_max_bps: 1500 }, doc: { invoice_prefix: 'LK' } },
			keys: ['pricing.discount_max_bps', 'doc.invoice_prefix']
		});
	});
	it('compares lists by value, in any order', () => {
		const draft = { ...draftOf(OPTIONS, policy), 'expiry.warning_days': [30, 90, 180] };
		expect(changesOf(OPTIONS, policy, draft).keys).toEqual([]);
		const moved = { ...draftOf(OPTIONS, policy), 'expiry.warning_days': [120, 60] };
		expect(changesOf(OPTIONS, policy, moved).changes).toEqual({
			expiry: { warning_days: [120, 60] }
		});
	});
});

describe('reasonRequired', () => {
	it('is needed when a tax, document or compliance setting moved (its option asks tax.manage)', () => {
		expect(reasonRequired(OPTIONS, ['doc.invoice_prefix'])).toBe(true);
		expect(reasonRequired(OPTIONS, ['pricing.discount_max_bps', 'fulfilment.invoice_timing'])).toBe(
			true
		);
	});
	it('is not needed for the ordinary settings', () => {
		expect(reasonRequired(OPTIONS, ['pricing.discount_max_bps'])).toBe(false);
		expect(reasonRequired(OPTIONS, [])).toBe(false);
	});
});

describe('mayChange', () => {
	const option = (key: string) => OPTIONS.find((o) => o.key === key)!;
	it('asks the permission the option names', () => {
		const ordinary = { manage: true, taxManage: false };
		const tax = { manage: false, taxManage: true };
		expect(mayChange(option('pricing.discount_enabled'), ordinary)).toBe(true);
		expect(mayChange(option('doc.invoice_prefix'), ordinary)).toBe(false);
		expect(mayChange(option('doc.invoice_prefix'), tax)).toBe(true);
		expect(mayChange(option('pricing.discount_enabled'), tax)).toBe(false);
	});
});

describe('the purchase tolerances (PUR-M4)', () => {
	const purchase = settingGroups(OPTIONS).find((g) => g.id === 'purchase');

	it('are a Purchase group of three settings, each said in its own unit', () => {
		expect(purchase?.title).toBe('Purchase');
		expect(purchase?.fields.map((f) => [f.option.key, f.unit, f.suffix ?? f.prefix])).toEqual([
			['purchase.over_receipt_bps', 'bps', '%'],
			['purchase.rate_tolerance_bps', 'bps', '%'],
			['purchase.invoice_total_tolerance_paise', 'paise', '₹']
		]);
	});

	it('read from the policy and change by their dotted keys', () => {
		const draft = {
			...draftOf(OPTIONS, policy),
			'purchase.rate_tolerance_bps': 300,
			'purchase.invoice_total_tolerance_paise': 500
		};
		expect(draftOf(OPTIONS, policy)['purchase.rate_tolerance_bps']).toBe(200);
		expect(changesOf(OPTIONS, policy, draft).changes).toEqual({
			purchase: { rate_tolerance_bps: 300, invoice_total_tolerance_paise: 500 }
		});
	});

	it('are money controls: only a caller with tax.manage changes them, and saying why is asked (GOR-M13)', () => {
		const held = { manage: true, taxManage: false };
		for (const field of purchase?.fields ?? []) {
			expect(mayChange(field.option, held)).toBe(false);
			expect(mayChange(field.option, { ...held, taxManage: true })).toBe(true);
		}
		expect(reasonRequired(OPTIONS, ['purchase.rate_tolerance_bps'])).toBe(true);
	});

	it('are bounded where Go bounds them: goods in over the order at most 10%, a rate difference at most 20%', () => {
		const draft = (key: string, bps: number) => ({ ...draftOf(OPTIONS, policy), [key]: bps });
		expect(validateDraft(OPTIONS, draft('purchase.over_receipt_bps', 1000))).toEqual({});
		expect(validateDraft(OPTIONS, draft('purchase.over_receipt_bps', 1001))).toEqual({
			'purchase.over_receipt_bps': 'out_of_range'
		});
		expect(validateDraft(OPTIONS, draft('purchase.rate_tolerance_bps', 2000))).toEqual({});
		expect(validateDraft(OPTIONS, draft('purchase.rate_tolerance_bps', 2001))).toEqual({
			'purchase.rate_tolerance_bps': 'out_of_range'
		});
	});
});

describe('settingGroups', () => {
	const groups = settingGroups(OPTIONS);
	it('keeps Go order and titles each group', () => {
		expect(groups.map((g) => g.id)).toEqual(['expiry', 'pricing', 'credit', 'purchase']);
		expect(groups.find((g) => g.id === 'credit')?.title).toBeTruthy();
	});
	it('drops the date map: it is shown, not edited', () => {
		expect(groups.flatMap((g) => g.fields.map((f) => f.option.key))).not.toContain(
			'tax.annual_return_filed'
		);
	});
	it('hides a setting nothing reads yet, and never puts it in a draft (RCV-M15)', () => {
		const stored = {
			key: 'payment.cheque_in_hand_meets_gate',
			kind: 'bool',
			group: 'payment',
			permission: 'manage',
			default: false
		} as (typeof OPTIONS)[number];
		const withIt = [...OPTIONS, stored];
		expect(settingGroups(withIt).flatMap((g) => g.fields.map((f) => f.option.key))).not.toContain(
			'payment.cheque_in_hand_meets_gate'
		);
		expect(draftOf(withIt, policy)['payment.cheque_in_hand_meets_gate']).toBeUndefined();
	});
	it('hides the 17 settings no Go code reads yet, and never puts them in a draft', () => {
		const unread = [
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
		];
		const stored = unread.map(
			(key) =>
				({
					key,
					kind: 'bool',
					group: key.split('.')[0],
					permission: 'manage',
					default: false
				}) as (typeof OPTIONS)[number]
		);
		const withThem = [...OPTIONS, ...stored];
		const shown = settingGroups(withThem).flatMap((g) => g.fields.map((f) => f.option.key));
		const draft = draftOf(withThem, policy);
		for (const key of unread) {
			expect(shown).not.toContain(key);
			expect(draft[key]).toBeUndefined();
		}
	});
	it('labels a field and gives money and rates their unit', () => {
		const fields = groups.flatMap((g) => g.fields);
		const discount = fields.find((f) => f.option.key === 'pricing.discount_max_bps')!;
		expect(discount.label).toBe('Largest discount');
		expect(discount.unit).toBe('bps');
		expect(fields.find((f) => f.option.key === 'credit.default_limit_paise')?.unit).toBe('paise');
	});
	it('reads a raw enum value as words', () => {
		const option = {
			key: 'expiry.handling',
			group: 'expiry',
			kind: 'enum',
			options: ['partial_backorder'],
			default: 'partial_backorder',
			permission: 'manage'
		} as never;
		const field = settingGroups([option])[0]!.fields[0]!;
		expect(field.choices.map((c) => c.label)).toEqual(['Partial backorder']);
	});
	// approvals design 2026-11-29: the per-tier limits render through the generic settings view-model
	it('groups the approval limits as Limits, a discount in percent and a write-off in rupees', () => {
		const option = (key: string, max: number) =>
			({
				key,
				group: 'approvals',
				kind: 'int',
				min: 0,
				max,
				default: 0,
				permission: 'manage'
			}) as never;
		const [limits] = settingGroups([
			option('approvals.discount_limit_bps.team_lead', 10_000),
			option('approvals.write_off_limit_paise.manager', 1_125_899_906_842_624)
		]);
		expect(limits.title).toBe('Limits');
		expect(limits.fields.map((f) => [f.label, f.unit])).toEqual([
			['Largest discount a team lead gives without approval', 'bps'],
			['Largest write-off a manager posts without approval', 'paise']
		]);
	});
});

describe('wire units', () => {
	it('shows basis points as percent and paise as rupees, and sends them back whole', () => {
		expect(fromWire('bps', 2050)).toBe(20.5);
		expect(toWire('bps', 20.5)).toBe(2050);
		expect(fromWire('paise', 5_000_000)).toBe(50_000);
		expect(toWire('paise', 49_999.99)).toBe(4_999_999);
	});
	it('leaves plain counts alone', () => {
		expect(fromWire(undefined, 30)).toBe(30);
		expect(toWire(undefined, 30)).toBe(30);
	});
});

describe('parseIntList', () => {
	const rule = { min: 1, max: 730, maxItems: 4 };
	it('reads commas and spaces, largest first (how Go stores it)', () => {
		expect(parseIntList('30, 90 180', rule)).toEqual({ ok: true, value: [180, 90, 30] });
	});
	it('refuses what Go refuses, as a code', () => {
		expect(parseIntList('', rule)).toEqual({ ok: true, value: [] });
		expect(parseIntList('30, x', rule)).toEqual({ ok: false, code: 'invalid_type' });
		expect(parseIntList('0, 30', rule)).toEqual({ ok: false, code: 'out_of_range' });
		expect(parseIntList('731', rule)).toEqual({ ok: false, code: 'out_of_range' });
		expect(parseIntList('30, 30', rule)).toEqual({ ok: false, code: 'duplicate' });
		expect(parseIntList('1 2 3 4 5', rule)).toEqual({ ok: false, code: 'too_many' });
	});
	it('formats back the way it is typed', () => {
		expect(formatIntList([180, 90, 30])).toBe('180, 90, 30');
	});
});

describe('validateDraft', () => {
	// hidden from the form (NOT_READ_YET) but still checked as Go checks them, for when Go reads them again
	const DORMANT = [
		'payment.advance_mode',
		'payment.advance_value',
		'doc.invoice_prefix',
		'doc.credit_note_prefix',
		'fulfilment.shortage_allowed',
		'fulfilment.shortage_default'
	];
	const base = () => ({
		...draftOf(OPTIONS, policy),
		...Object.fromEntries(DORMANT.map((k) => [k, settingValue(policy, k) as DraftValue]))
	});
	it('is clean for the saved policy', () => {
		expect(validateDraft(OPTIONS, base())).toEqual({});
	});
	it('wants the default shortage handling to be one of the allowed ones', () => {
		const draft = {
			...base(),
			'fulfilment.shortage_allowed': ['refuse'],
			'fulfilment.shortage_default': 'hold'
		};
		expect(validateDraft(OPTIONS, draft)['fulfilment.shortage_default']).toBe('not_in_allowed');
	});
	it('wants an advance amount when the advance is a percent or a fixed sum', () => {
		const draft = { ...base(), 'payment.advance_mode': 'percent', 'payment.advance_value': 0 };
		expect(validateDraft(OPTIONS, draft)['payment.advance_value']).toBe('value_required');
	});
	it('keeps the invoice and credit-note prefixes apart, and each 1 to 4 capitals or digits', () => {
		expect(
			validateDraft(OPTIONS, { ...base(), 'doc.credit_note_prefix': 'INV' })[
				'doc.credit_note_prefix'
			]
		).toBe('duplicate');
		expect(
			validateDraft(OPTIONS, { ...base(), 'doc.invoice_prefix': 'in-v' })['doc.invoice_prefix']
		).toBe('invalid_format');
		expect(
			validateDraft(OPTIONS, { ...base(), 'doc.invoice_prefix': '' })['doc.invoice_prefix']
		).toBe('required');
	});
	it('holds a list that was typed but does not read as numbers (it is kept as typed, never dropped)', () => {
		const typed = { ...base(), 'expiry.warning_days': '30, x' };
		expect(validateDraft(OPTIONS, typed)['expiry.warning_days']).toBe('invalid_type');
		expect(
			validateDraft(OPTIONS, { ...base(), 'expiry.warning_days': '999' })['expiry.warning_days']
		).toBe('out_of_range');
	});
	it('wants at least one allowed shortage handling', () => {
		expect(
			validateDraft(OPTIONS, { ...base(), 'fulfilment.shortage_allowed': [] })[
				'fulfilment.shortage_allowed'
			]
		).toBe('required');
	});
	it('refuses an advance amount for an advance that takes none (Go: value_not_allowed)', () => {
		for (const mode of ['none', 'any_amount']) {
			const draft = { ...base(), 'payment.advance_mode': mode, 'payment.advance_value': 500 };
			expect(validateDraft(OPTIONS, draft)['payment.advance_value'], mode).toBe(
				'value_not_allowed'
			);
		}
	});
	it('wants the advance re-entered after a switch to a percent or a fixed sum (null until typed)', () => {
		for (const mode of ['percent', 'fixed']) {
			const draft = { ...base(), 'payment.advance_mode': mode, 'payment.advance_value': null };
			expect(validateDraft(OPTIONS, draft)['payment.advance_value'], mode).toBe('value_required');
		}
	});
});

describe('the advance asked follows the advance mode (Go: bps under percent, paise under fixed)', () => {
	// hidden from the form (NOT_READ_YET): the field is built by hand, the mode rules stay ready for when Go reads them
	const advance = {
		option: OPTIONS.find((o) => o.key === 'payment.advance_value')!,
		label: 'Advance asked',
		choices: []
	} as unknown as Parameters<typeof advanceFieldOf>[0];
	const withMode = (mode: string) => ({
		...draftOf(OPTIONS, policy),
		'payment.advance_mode': mode
	});

	it('a percent of the order is typed in percent and travels as basis points', () => {
		const field = advanceFieldOf(advance, withMode('percent'));
		expect(field).toMatchObject({ unit: 'bps', suffix: '%', applies: true, max: 10_000 });
		expect(field.prefix).toBeUndefined();
		expect(toWire(field.unit, 25)).toBe(2500); // 25 % is 2500 bps, not 25 bps (0.25 %)
	});
	it('a fixed sum is typed in rupees and travels as paise', () => {
		const field = advanceFieldOf(advance, withMode('fixed'));
		expect(field).toMatchObject({ unit: 'paise', prefix: '₹', applies: true });
		expect(field.suffix).toBeUndefined();
		expect(toWire(field.unit, 500)).toBe(50_000); // ₹500 is 50,000 paise, not ₹5
	});
	it.each(['none', 'any_amount'])('%s takes no amount: the field does not apply', (mode) => {
		expect(advanceFieldOf(advance, withMode(mode)).applies).toBe(false);
	});
	it('leaves every other field as it is', () => {
		const other = settingGroups(OPTIONS)[0]!.fields[0]!;
		expect(advanceFieldOf(other, withMode('fixed'))).toEqual({ ...other, applies: true });
	});

	it('a switch to none or any amount sets the amount to 0', () => {
		expect(advanceValueAfterMode('none', { mode: 'percent', value: 2500 })).toBe(0);
		expect(advanceValueAfterMode('any_amount', { mode: 'fixed', value: 50_000 })).toBe(0);
	});
	it('a switch to percent or fixed clears the amount: the same integer means another thing', () => {
		expect(advanceValueAfterMode('fixed', { mode: 'percent', value: 2500 })).toBeNull();
		expect(advanceValueAfterMode('percent', { mode: 'none', value: 0 })).toBeNull();
	});
	it('back to the saved mode restores the saved amount', () => {
		expect(advanceValueAfterMode('percent', { mode: 'percent', value: 2500 })).toBe(2500);
	});

	it('sends the amount with a change of mode even when the number typed equals the stored one', () => {
		const pct = settingsFixture();
		pct.policy.payment.advance_mode = 'percent';
		pct.policy.payment.advance_value = 2500;
		const draft = {
			...draftOf(OPTIONS, pct.policy),
			'payment.advance_mode': 'fixed',
			'payment.advance_value': 2500
		};
		expect(changesOf(OPTIONS, pct.policy, draft).changes).toEqual({
			payment: { advance_mode: 'fixed', advance_value: 2500 }
		});
	});
});
