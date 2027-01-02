/** Pure tests for the company-settings view-models: tables in, shapes out. */
import { describe, expect, it } from 'vitest';
import {
	changesOf,
	draftOf,
	formatIntList,
	fromWire,
	mayChange,
	parseIntList,
	reasonRequired,
	settingGroups,
	advanceFieldOf,
	noMoneyCheck,
	settingValue,
	toWire,
	validateDraft
} from '#lib/features/company-settings/view-models.ts';
import { OPTIONS, settingsFixture } from './company-settings-fixtures.ts';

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
		expect(draft['doc.credit_note_prefix']).toBe('CDN');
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
		expect(groups.map((g) => g.id)).toEqual([
			'expiry',
			'pricing',
			'doc',
			'payment',
			'credit',
			'purchase'
		]);
		expect(groups.find((g) => g.id === 'doc')?.title).toBe('Documents');
		expect(groups.find((g) => g.id === 'credit')?.title).toBe('Credit');
	});
	it('drops the date map: it is shown, not edited', () => {
		expect(groups.flatMap((g) => g.fields.map((f) => f.option.key))).not.toContain(
			'tax.annual_return_filed'
		);
	});
	it('shows only settings Go reads (in_use), drops an emptied group and holds no draft', () => {
		const option = (key: string, in_use: boolean) =>
			({
				key,
				kind: 'bool',
				group: key.split('.')[0],
				permission: 'manage',
				in_use,
				default: false
			}) as (typeof OPTIONS)[number];
		const withMixed = [
			option('pricing.rate_override', true),
			option('pricing.scheme_enabled', false),
			option('eway.enforcement', false)
		];
		expect(settingGroups(withMixed).map((g) => [g.id, g.fields.map((f) => f.option.key)])).toEqual([
			['pricing', ['pricing.rate_override']]
		]);
		expect(draftOf(withMixed, policy)).toEqual({ 'pricing.rate_override': false });
	});
	it('shows both document prefixes: Go prints them on every invoice and credit note', () => {
		const keys = groups.flatMap((g) => g.fields.map((f) => f.option.key));
		expect(keys).toContain('doc.invoice_prefix');
		expect(keys).toContain('doc.credit_note_prefix');
	});
	it('labels a field and gives money and rates their unit', () => {
		const fields = groups.flatMap((g) => g.fields);
		const discount = fields.find((f) => f.option.key === 'pricing.discount_max_bps')!;
		expect(discount.label).toBe('Largest discount');
		expect(discount.unit).toBe('bps');
		expect(fields.find((f) => f.option.key === 'credit.default_limit_paise')?.unit).toBe('paise');
	});
	it('reads a raw enum value as words', () => {
		const option: Parameters<typeof settingGroups>[0][number] = {
			key: 'expiry.handling',
			group: 'expiry',
			in_use: true,
			kind: 'enum',
			options: ['partial_backorder'],
			default: 'partial_backorder',
			permission: 'manage'
		};
		const field = settingGroups([option])[0]!.fields[0]!;
		expect(field.choices.map((c) => c.label)).toEqual(['Partial backorder']);
	});
	// approvals design 2026-11-29: the per-tier limits render through the generic settings view-model
	it('groups the approval limits as Limits, a discount in percent and a write-off in rupees', () => {
		const option = (key: string, max: number): Parameters<typeof settingGroups>[0][number] => ({
			key,
			group: 'approvals',
			in_use: true,
			kind: 'int',
			min: 0,
			max,
			default: 0,
			permission: 'manage'
		});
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
	const base = () => draftOf(OPTIONS, policy);
	it('is clean for the saved policy', () => {
		expect(validateDraft(OPTIONS, base())).toEqual({});
	});
	it('holds a list that was typed but does not read as numbers (it is kept as typed, never dropped)', () => {
		const typed = { ...base(), 'expiry.warning_days': '30, x' };
		expect(validateDraft(OPTIONS, typed)['expiry.warning_days']).toBe('invalid_type');
		expect(
			validateDraft(OPTIONS, { ...base(), 'expiry.warning_days': '999' })['expiry.warning_days']
		).toBe('out_of_range');
	});

	describe('a document prefix (Go: validation_failed on the key)', () => {
		const INVOICE = 'doc.invoice_prefix';
		const CREDIT = 'doc.credit_note_prefix';
		const reason = (key: string, value: string) =>
			validateDraft(OPTIONS, { ...base(), [key]: value })[key];

		it('is wanted', () => {
			expect(reason(INVOICE, '')).toBe('required');
		});
		it.each(['in-v', 'inv', '1AB', 'A B', '_AB'])(
			'%s is not a capital letter then capitals or digits',
			(value) => expect(reason(INVOICE, value)).toBe('invalid_format')
		);
		it('is at most four characters, so a number stays within 16', () => {
			expect(reason(INVOICE, 'A1B2')).toBeUndefined();
			expect(reason(INVOICE, 'ABCDE')).toBe('too_long');
		});
		it('is judged on its shape before its length', () => {
			expect(reason(INVOICE, '12345')).toBe('invalid_format');
		});
		it('differs from the other kind, on both keys', () => {
			const same = validateDraft(OPTIONS, { ...base(), [CREDIT]: 'INV' });
			expect(same[CREDIT]).toBe('duplicate');
			expect(validateDraft(OPTIONS, { ...base(), [INVOICE]: 'CDN' })[INVOICE]).toBe('duplicate');
		});
		it('is never CN: the cancellation notes print it', () => {
			expect(reason(INVOICE, 'CN')).toBe('duplicate');
			expect(reason(CREDIT, 'CN')).toBe('duplicate');
		});
	});
});

describe('noMoneyCheck', () => {
	it('is true only with no advance and no credit', () => {
		const at = (mode: string, credit: boolean) =>
			noMoneyCheck({ 'payment.advance_mode': mode, 'credit.enabled': credit });
		expect(at('none', false)).toBe(true);
		expect(at('none', true)).toBe(false);
		expect(at('percent', false)).toBe(false);
	});
});

describe('the advance value follows the advance mode', () => {
	const field = settingGroups(OPTIONS)
		.flatMap((g) => g.fields)
		.find((f) => f.option.key === 'payment.advance_value')!;

	it('is not asked when no advance or any amount', () => {
		expect(advanceFieldOf(field, 'none')).toBeNull();
		expect(advanceFieldOf(field, 'any_amount')).toBeNull();
		expect(advanceFieldOf(field, undefined)).toBeNull();
	});

	it('is a percent in basis points, or rupees in paise', () => {
		expect(advanceFieldOf(field, 'percent')).toMatchObject({
			unit: 'bps',
			suffix: '%',
			option: { min: 1, max: 10000 }
		});
		expect(advanceFieldOf(field, 'fixed')).toMatchObject({
			unit: 'paise',
			prefix: '₹',
			option: { min: 1 }
		});
	});

	it('refuses a percent above 100 or a zero amount', () => {
		const draft = (mode: string, value: number) => ({
			...draftOf(OPTIONS, policy),
			'payment.advance_mode': mode,
			'payment.advance_value': value
		});
		expect(validateDraft(OPTIONS, draft('percent', 10001))['payment.advance_value']).toBe(
			'out_of_range'
		);
		expect(validateDraft(OPTIONS, draft('fixed', 0))['payment.advance_value']).toBe('out_of_range');
		expect(validateDraft(OPTIONS, draft('none', 0))['payment.advance_value']).toBeUndefined();
	});
});
