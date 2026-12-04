/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyCommercePolicy` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyApprovalTierLimits } from './CompanyApprovalTierLimits';
import { CompanyGstRateDto } from './CompanyGstRateDto';
import { CompanyScheduleClassDto } from './CompanyScheduleClassDto';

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
