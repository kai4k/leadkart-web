/**
 * A realistic company commerce policy as `GET /v1/company/commerce-settings` serves it: an Indian
 * pharma distributor on the defaults, with the option metadata the registry
 * (`internal/common/commercepolicy/registry.go`) publishes. Built on the generated types.
 */
import type { z } from 'zod';
import type {
	CompanySettingOption,
	CompanySettingsDto,
	DocumentSettingsDto
} from '#lib/api/generated/index.ts';

type Option = z.output<typeof CompanySettingOption>;
type Settings = z.output<typeof CompanySettingsDto>;

type OptionIn = Pick<Option, 'key' | 'kind' | 'default'> &
	Partial<Pick<Option, 'options' | 'min' | 'max' | 'max_items' | 'in_use'>>;
const manage = (o: OptionIn): Option => ({
	in_use: true,
	...o,
	group: o.key.split('.')[0] ?? '',
	permission: 'manage'
});
const tax = (o: OptionIn): Option => ({ ...manage(o), permission: 'tax.manage' });

const SHORTAGE = ['hold', 'refuse', 'partial_backorder', 'partial_reduce'] as const;

export const OPTIONS: Option[] = [
	manage({ key: 'expiry.stop_months_before', kind: 'int', min: 0, max: 24, default: 1 }),
	manage({
		key: 'expiry.warning_days',
		kind: 'int_list',
		min: 1,
		max: 730,
		max_items: 4,
		default: [180, 90, 30]
	}),
	manage({
		key: 'fulfilment.shortage_allowed',
		in_use: false,
		kind: 'enum_set',
		options: [...SHORTAGE],
		default: [...SHORTAGE]
	}),
	manage({
		key: 'fulfilment.shortage_default',
		in_use: false,
		kind: 'enum',
		options: [...SHORTAGE],
		default: 'hold'
	}),
	manage({ key: 'fulfilment.hold_keeps_available', in_use: false, kind: 'bool', default: false }),
	tax({
		key: 'fulfilment.invoice_timing',
		in_use: false,
		kind: 'enum',
		options: ['at_pack', 'at_dispatch'],
		default: 'at_dispatch'
	}),
	manage({ key: 'pricing.discount_enabled', kind: 'bool', default: true }),
	manage({ key: 'pricing.discount_max_bps', kind: 'int', min: 0, max: 10000, default: 2000 }),
	tax({ key: 'tax.annual_return_filed', in_use: false, kind: 'date_map', default: {} }),
	tax({ key: 'doc.invoice_prefix', kind: 'code', default: 'INV' }),
	tax({ key: 'doc.credit_note_prefix', kind: 'code', default: 'CDN' }),
	manage({
		key: 'payment.advance_mode',
		kind: 'enum',
		options: ['none', 'any_amount', 'percent', 'fixed'],
		default: 'none'
	}),
	manage({ key: 'payment.advance_value', kind: 'int', min: 0, max: 1125899906842624, default: 0 }),
	manage({
		key: 'credit.default_limit_paise',
		kind: 'int',
		min: 0,
		max: 1125899906842624,
		default: 0
	}),
	manage({ key: 'credit.enabled', kind: 'bool', default: true }),
	manage({ key: 'credit.default_terms_days', kind: 'int', min: 0, max: 365, default: 30 }),
	// GOR-M13: the purchase tolerances are money controls (tax.manage), capped at 10% and 20%
	tax({ key: 'purchase.over_receipt_bps', kind: 'int', min: 0, max: 1000, default: 0 }),
	tax({ key: 'purchase.rate_tolerance_bps', kind: 'int', min: 0, max: 2000, default: 200 }),
	tax({
		key: 'purchase.invoice_total_tolerance_paise',
		kind: 'int',
		min: 0,
		max: 10000,
		default: 100
	})
];

export function settingsFixture(over: Partial<Settings> = {}): Settings {
	return {
		tenant_id: '3f6c2b1e-8a4d-4c55-9d1e-2b7a5c0e9f10',
		version: 3,
		options: OPTIONS,
		policy: {
			expiry: {
				business_day_utc_offset_minutes: 330,
				stop_months_before: 1,
				warning_days: [180, 90, 30]
			},
			fulfilment: {
				shortage_allowed: [...SHORTAGE],
				shortage_default: 'hold',
				hold_keeps_available: false,
				invoice_timing: 'at_dispatch'
			},
			pricing: {
				rate_override: false,
				discount_enabled: true,
				discount_max_bps: 2000,
				scheme_enabled: true,
				scheme_valuation: 'free_quantity'
			},
			invoice: { round_off: 'nearest_rupee' },
			tax: { gst_rates: [], credit_note_split: 'pro_rata', annual_return_filed: {} },
			doc: { invoice_prefix: 'INV', credit_note_prefix: 'CDN' },
			einvoice: { mode: 'off' },
			eway: { enforcement: 'warn' },
			payment: {
				advance_mode: 'none',
				advance_value: 0,
				part_payments: true,
				overpayment: 'customer_credit',
				dispatch_gate: 'none',
				completion_rule: 'full_payment',
				cheque_bounce_charge_paise: 0,
				cheque_in_hand_meets_gate: false
			},
			credit: {
				enabled: true,
				enforcement: 'warn',
				default_limit_paise: 5_000_000,
				default_terms_days: 30,
				block_on_overdue: false,
				overdue_grace_days: 7,
				due_soon_days: 3
			},
			drug_schedule: { mode: 'optional', classes: [] },
			purchase: {
				over_receipt_bps: 0,
				rate_tolerance_bps: 200,
				invoice_total_tolerance_paise: 100
			},
			targets: { basis: 'billed' },
			approvals: {
				discount_limit_bps: { default: 500, team_lead: 800, manager: 1200, senior_manager: 1500 },
				write_off_limit_paise: {
					default: 0,
					team_lead: 0,
					manager: 50_000,
					senior_manager: 200_000
				}
			}
		},
		updated_at: '2026-11-20T09:15:00+05:30',
		...over
	};
}

/** `GET /v1/company/document-settings` after a first save. */
export const documentSettingsFixture = (
	over: Partial<z.output<typeof DocumentSettingsDto>> = {}
): z.output<typeof DocumentSettingsDto> => ({
	version: 2,
	phone: '+919876543210',
	email: 'billing@sunrise.example',
	signatory_name: 'R. Mehta',
	signatory_title: 'Authorised Signatory',
	show_upi_qr: false,
	invoice_terms: 'Goods once sold will not be taken back.',
	copy_labels: { invoice: ['Original for Recipient', 'Duplicate for Transporter'] },
	...over
});
