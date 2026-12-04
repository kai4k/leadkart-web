/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `QuotationDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { OrderLineItemDto } from './OrderLineItemDto';
import { QuotationDiscount } from './QuotationDiscount';

export const QuotationDto = /*#__PURE__*/ z
	.object({
		subtotal_paise: z.number().int(),
		tax_paise: z.number().int(),
		grand_total_paise: z.number().int(),
		place_of_supply: z.string().regex(/^[0-9]{2}$/),
		company_state_code: z.string().regex(/^[0-9]{2}$/),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0),
		round_off_paise: z.number().int().gte(-50).lte(50),
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		number_display: z.string(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		customer_phone_e164: z.string().optional(),
		state: z.enum(['draft', 'approved', 'rejected']),
		revision_number: z.number().int(),
		items: z.array(OrderLineItemDto),
		rejection_reason: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		discount: QuotationDiscount.optional(),
		credit_terms_days: z.number().int().gte(0).lte(365).optional()
	})
	.passthrough();
