/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `company` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse, StatusCounts } from './common';

export const CompanyGstRateDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		label: z.string().max(40),
		confirmed_by: z.string().max(120),
		confirmed_on: z.string(),
		active: z.boolean()
	})
	.passthrough();
export const CompanyScheduleClassDto = /*#__PURE__*/ z
	.object({ id: z.string().uuid(), label: z.string().max(40), active: z.boolean() })
	.passthrough();
export const CompanyApprovalTierLimits = /*#__PURE__*/ z
	.object({
		default: z.number().int().gte(0),
		team_lead: z.number().int().gte(0),
		manager: z.number().int().gte(0),
		senior_manager: z.number().int().gte(0)
	})
	.passthrough();
export const CompanyCommercePolicy = /*#__PURE__*/ z
	.object({
		expiry: z
			.object({
				business_day_utc_offset_minutes: z.number().int().gte(-720).lte(840),
				stop_months_before: z.number().int().gte(0).lte(24),
				warning_days: z.array(z.number().int().gte(1).lte(730)).max(4)
			})
			.passthrough(),
		fulfilment: z
			.object({
				shortage_allowed: z
					.array(z.enum(['hold', 'refuse', 'partial_backorder', 'partial_reduce']))
					.min(1),
				shortage_default: z.enum(['hold', 'refuse', 'partial_backorder', 'partial_reduce']),
				hold_keeps_available: z.boolean(),
				invoice_timing: z.enum(['at_pack', 'at_dispatch'])
			})
			.passthrough(),
		pricing: z
			.object({
				rate_override: z.boolean(),
				discount_enabled: z.boolean(),
				discount_max_bps: z.number().int().gte(0).lte(10000),
				scheme_enabled: z.boolean(),
				scheme_valuation: z.enum(['free_quantity', 'discount_equivalent'])
			})
			.passthrough(),
		invoice: z.object({ round_off: z.enum(['none', 'nearest_rupee']) }).passthrough(),
		tax: z
			.object({
				gst_rates: z.array(CompanyGstRateDto),
				credit_note_split: z.enum(['pro_rata', 'manual_by_rate']),
				annual_return_filed: z.record(z.string(), z.string())
			})
			.passthrough(),
		doc: z
			.object({
				invoice_prefix: z.string().regex(/^[A-Z0-9]{1,4}$/),
				credit_note_prefix: z.string().regex(/^[A-Z0-9]{1,4}$/)
			})
			.passthrough(),
		einvoice: z.object({ mode: z.enum(['off', 'manual_irn']) }).passthrough(),
		eway: z.object({ enforcement: z.enum(['warn', 'block']) }).passthrough(),
		payment: z
			.object({
				cheque_bounce_charge_paise: z.number().int().gte(0),
				cheque_in_hand_meets_gate: z.boolean(),
				advance_mode: z.enum(['none', 'any_amount', 'percent', 'fixed']),
				advance_value: z.number().int().gte(0),
				part_payments: z.boolean(),
				overpayment: z.enum(['refuse', 'customer_credit', 'refund_due']),
				dispatch_gate: z.enum(['none', 'advance_met', 'full_payment']),
				completion_rule: z.enum(['full_payment', 'on_delivery'])
			})
			.passthrough(),
		credit: z
			.object({
				enabled: z.boolean(),
				enforcement: z.enum(['warn', 'block']),
				default_limit_paise: z.number().int().gte(0),
				default_terms_days: z.number().int().gte(0).lte(365),
				block_on_overdue: z.boolean(),
				overdue_grace_days: z.number().int().gte(0).lte(365),
				due_soon_days: z.number().int().gte(0).lte(30)
			})
			.passthrough(),
		drug_schedule: z
			.object({
				mode: z.enum(['off', 'optional', 'required']),
				classes: z.array(CompanyScheduleClassDto).max(30)
			})
			.passthrough(),
		targets: z.object({ basis: z.enum(['billed', 'booked']) }).passthrough(),
		approvals: z
			.object({
				discount_limit_bps: CompanyApprovalTierLimits,
				write_off_limit_paise: CompanyApprovalTierLimits
			})
			.passthrough(),
		purchase: z
			.object({
				over_receipt_bps: z.number().int().gte(0).lte(1000),
				rate_tolerance_bps: z.number().int().gte(0).lte(2000),
				invoice_total_tolerance_paise: z.number().int().gte(0).lte(10000)
			})
			.passthrough()
	})
	.passthrough();
export const CompanySettingOption = /*#__PURE__*/ z
	.object({
		key: z.string(),
		group: z.string(),
		kind: z.enum(['int', 'bool', 'enum', 'enum_set', 'int_list', 'code', 'date_map']),
		options: z.array(z.string()).optional(),
		min: z.number().int().optional(),
		max: z.number().int().optional(),
		max_items: z.number().int().optional(),
		default: z.unknown(),
		permission: z.enum(['manage', 'tax.manage'])
	})
	.passthrough();
export const CompanySettingsDto = /*#__PURE__*/ z
	.object({
		tenant_id: z.string().uuid(),
		version: z.number().int(),
		policy: CompanyCommercePolicy,
		options: z.array(CompanySettingOption),
		updated_at: z.string().datetime({ offset: true }).optional(),
		updated_by_membership_id: z.string().uuid().optional()
	})
	.passthrough();
export const PatchCompanySettingsRequest = /*#__PURE__*/ z
	.object({
		expected_version: z.number().int().gte(0),
		reason: z.string().max(500).optional(),
		changes: z.record(z.string(), z.object({}).partial().passthrough())
	})
	.passthrough();
export const CompanySettingsHistoryEntry = /*#__PURE__*/ z
	.object({
		version: z.number().int(),
		policy: CompanyCommercePolicy,
		changed_keys: z.array(z.string()),
		reason: z.string(),
		actor_membership_id: z.string().uuid().optional(),
		changed_by_support: z.boolean().optional(),
		changed_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListCompanySettingsHistoryResponse = /*#__PURE__*/ z
	.object({
		items: z.array(CompanySettingsHistoryEntry),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const ListCompanyGstRatesResponse = /*#__PURE__*/ z
	.object({ policy_version: z.number().int(), items: z.array(CompanyGstRateDto) })
	.passthrough();
export const CreateCompanyGstRateRequest = /*#__PURE__*/ z
	.object({
		rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		label: z.string().max(40),
		confirmed_by: z.string().max(120),
		confirmed_on: z.string(),
		reason: z.string().max(500)
	})
	.passthrough();
export const CompanyGstRateChangedDto = /*#__PURE__*/ CompanyGstRateDto.and(
	z.object({ policy_version: z.number().int() }).passthrough()
);
export const PatchCompanyGstRateRequest = /*#__PURE__*/ z
	.object({
		label: z.string().max(40).optional(),
		confirmed_by: z.string().max(120).optional(),
		confirmed_on: z.string().optional(),
		active: z.boolean().optional(),
		reason: z.string().max(500)
	})
	.passthrough();
export const BankAccountDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		name: z.string(),
		bank: z.string(),
		branch: z.string(),
		ifsc: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
		account_number_masked: z.string(),
		active: z.boolean(),
		label: z.string(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListBankAccountsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(BankAccountDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const BankAccountRequest = /*#__PURE__*/ z
	.object({
		name: z.string().min(1).max(100),
		bank: z.string().min(1).max(100),
		branch: z.string().max(100).optional(),
		ifsc: z.string().regex(/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/),
		account_number: z.string().regex(/^[0-9]{6,20}$/)
	})
	.passthrough();
export const CompanyScheduleClassesDto = /*#__PURE__*/ z
	.object({
		policy_version: z.number().int(),
		mode: z.enum(['off', 'optional', 'required']).optional(),
		items: z.array(CompanyScheduleClassDto),
		class: CompanyScheduleClassDto.optional(),
		status_counts: StatusCounts.optional()
	})
	.passthrough();
export const CreateCompanyScheduleClassRequest = /*#__PURE__*/ z
	.object({ label: z.string().max(40), reason: z.string().max(500) })
	.passthrough();
export const PatchCompanyScheduleClassRequest = /*#__PURE__*/ z
	.object({ label: z.string().max(40), reason: z.string().max(500) })
	.passthrough();
export const CompanyScheduleClassStatusRequest = /*#__PURE__*/ z
	.object({ reason: z.string().max(500) })
	.passthrough();

export { ErrorResponse, StatusCounts };
