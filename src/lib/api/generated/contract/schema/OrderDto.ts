/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { OrderLineItemDto } from './OrderLineItemDto';
import { OrderReceivableDto } from './OrderReceivableDto';

export const OrderDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		number_display: z.string(),
		approved_quotation_id: z.string().uuid(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		customer_phone_e164: z.string().optional(),
		state: z.enum([
			'quotation_draft',
			'quotation_approved',
			'token_paid',
			'confirmed',
			'packed',
			'invoiced',
			'dispatched',
			'delivered',
			'complete',
			'cancelled'
		]),
		items: z.array(OrderLineItemDto),
		subtotal_paise: z.number().int(),
		tax_paise: z.number().int(),
		grand_total_paise: z.number().int(),
		place_of_supply: z.string().regex(/^[0-9]{2}$/),
		company_state_code: z.string().regex(/^[0-9]{2}$/),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0),
		round_off_paise: z.number().int().gte(-50).lte(50),
		invoice_id: z.string().uuid().optional(),
		consignment_note_id: z.string().uuid().optional(),
		confirmed_at: z.string().datetime({ offset: true }).optional(),
		packed_at: z.string().datetime({ offset: true }).optional(),
		invoiced_at: z.string().datetime({ offset: true }).optional(),
		dispatched_at: z.string().datetime({ offset: true }).optional(),
		delivered_at: z.string().datetime({ offset: true }).optional(),
		completed_at: z.string().datetime({ offset: true }).optional(),
		cancelled_at: z.string().datetime({ offset: true }).optional(),
		cancellation_reason: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		receivable: OrderReceivableDto.optional(),
		credit_terms_days: z.number().int().gte(0).lte(365).optional(),
		credit_override: z
			.object({
				by_membership_id: z.string().uuid(),
				by_name: z.string(),
				reason: z.string(),
				at: z.string().datetime({ offset: true })
			})
			.passthrough()
			.optional(),
		credit_warnings: z.array(z.enum(['over_limit', 'overdue', 'on_hold'])).optional()
	})
	.passthrough();
