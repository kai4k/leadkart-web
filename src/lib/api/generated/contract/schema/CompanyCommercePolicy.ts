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
		expiry: /*#__PURE__*/ z
			.object({
				business_day_utc_offset_minutes: /*#__PURE__*/ z.number().int().gte(-720).lte(840),
				stop_months_before: /*#__PURE__*/ z.number().int().gte(0).lte(24),
				warning_days: /*#__PURE__*/ z.array(/*#__PURE__*/ z.number().int().gte(1).lte(730)).max(4)
			})
			.passthrough(),
		fulfilment: /*#__PURE__*/ z
			.object({
				shortage_allowed: /*#__PURE__*/ z
					.array(/*#__PURE__*/ z.enum(['hold', 'refuse', 'partial_backorder', 'partial_reduce']))
					.min(1),
				shortage_default: /*#__PURE__*/ z.enum([
					'hold',
					'refuse',
					'partial_backorder',
					'partial_reduce'
				]),
				hold_keeps_available: /*#__PURE__*/ z.boolean(),
				invoice_timing: /*#__PURE__*/ z.enum(['at_pack', 'at_dispatch'])
			})
			.passthrough(),
		pricing: /*#__PURE__*/ z
			.object({
				rate_override: /*#__PURE__*/ z.boolean(),
				discount_enabled: /*#__PURE__*/ z.boolean(),
				discount_max_bps: /*#__PURE__*/ z.number().int().gte(0).lte(10000),
				scheme_enabled: /*#__PURE__*/ z.boolean(),
				scheme_valuation: /*#__PURE__*/ z.enum(['free_quantity', 'discount_equivalent'])
			})
			.passthrough(),
		invoice: /*#__PURE__*/ z
			.object({ round_off: /*#__PURE__*/ z.enum(['none', 'nearest_rupee']) })
			.passthrough(),
		tax: /*#__PURE__*/ z
			.object({
				gst_rates: /*#__PURE__*/ z.array(CompanyGstRateDto),
				credit_note_split: /*#__PURE__*/ z.enum(['pro_rata', 'manual_by_rate']),
				annual_return_filed: /*#__PURE__*/ z.record(
					/*#__PURE__*/ z.string(),
					/*#__PURE__*/ z.string()
				)
			})
			.passthrough(),
		doc: /*#__PURE__*/ z
			.object({
				invoice_prefix: /*#__PURE__*/ z.string().regex(/^[A-Z][A-Z0-9]{0,3}$/),
				credit_note_prefix: /*#__PURE__*/ z.string().regex(/^[A-Z][A-Z0-9]{0,3}$/)
			})
			.passthrough(),
		einvoice: /*#__PURE__*/ z
			.object({ mode: /*#__PURE__*/ z.enum(['off', 'manual_irn']) })
			.passthrough(),
		eway: /*#__PURE__*/ z
			.object({ enforcement: /*#__PURE__*/ z.enum(['warn', 'block']) })
			.passthrough(),
		payment: /*#__PURE__*/ z
			.object({
				cheque_bounce_charge_paise: /*#__PURE__*/ z.number().int().gte(0),
				cheque_in_hand_meets_gate: /*#__PURE__*/ z.boolean(),
				advance_mode: /*#__PURE__*/ z.enum(['none', 'any_amount', 'percent', 'fixed']),
				advance_value: /*#__PURE__*/ z.number().int().gte(0),
				part_payments: /*#__PURE__*/ z.boolean(),
				overpayment: /*#__PURE__*/ z.enum(['refuse', 'customer_credit', 'refund_due']),
				dispatch_gate: /*#__PURE__*/ z.enum(['none', 'advance_met', 'full_payment']),
				completion_rule: /*#__PURE__*/ z.enum(['full_payment', 'on_delivery'])
			})
			.passthrough(),
		credit: /*#__PURE__*/ z
			.object({
				enabled: /*#__PURE__*/ z.boolean(),
				enforcement: /*#__PURE__*/ z.enum(['warn', 'block']),
				default_limit_paise: /*#__PURE__*/ z.number().int().gte(0),
				default_terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365),
				block_on_overdue: /*#__PURE__*/ z.boolean(),
				overdue_grace_days: /*#__PURE__*/ z.number().int().gte(0).lte(365),
				due_soon_days: /*#__PURE__*/ z.number().int().gte(0).lte(30)
			})
			.passthrough(),
		drug_schedule: /*#__PURE__*/ z
			.object({
				mode: /*#__PURE__*/ z.enum(['off', 'optional', 'required']),
				classes: /*#__PURE__*/ z.array(CompanyScheduleClassDto).max(30)
			})
			.passthrough(),
		targets: /*#__PURE__*/ z
			.object({ basis: /*#__PURE__*/ z.enum(['billed', 'booked']) })
			.passthrough(),
		approvals: /*#__PURE__*/ z
			.object({
				discount_limit_bps: CompanyApprovalTierLimits,
				write_off_limit_paise: CompanyApprovalTierLimits
			})
			.passthrough(),
		purchase: /*#__PURE__*/ z
			.object({
				over_receipt_bps: /*#__PURE__*/ z.number().int().gte(0).lte(1000),
				rate_tolerance_bps: /*#__PURE__*/ z.number().int().gte(0).lte(2000),
				invoice_total_tolerance_paise: /*#__PURE__*/ z.number().int().gte(0).lte(10000)
			})
			.passthrough()
	})
	.passthrough();
