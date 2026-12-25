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
		licence_warning: /*#__PURE__*/ z
			.enum(['none', 'expired', 'expiring_soon', 'unknown_expiry', 'missing'])
			.optional(),
		subtotal_paise: /*#__PURE__*/ z.number().int(),
		tax_paise: /*#__PURE__*/ z.number().int(),
		grand_total_paise: /*#__PURE__*/ z.number().int(),
		place_of_supply: /*#__PURE__*/ z.string().regex(/^[0-9]{2}$/),
		company_state_code: /*#__PURE__*/ z.string().regex(/^[0-9]{2}$/),
		cgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		sgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		igst_paise: /*#__PURE__*/ z.number().int().gte(0),
		round_off_paise: /*#__PURE__*/ z.number().int().gte(-50).lte(50),
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		number_display: /*#__PURE__*/ z.string(),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		customer_phone_e164: /*#__PURE__*/ z.string().optional(),
		state: /*#__PURE__*/ z.enum(['draft', 'approved', 'rejected']),
		revision_number: /*#__PURE__*/ z.number().int(),
		items: /*#__PURE__*/ z.array(OrderLineItemDto),
		rejection_reason: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		discount: /*#__PURE__*/ QuotationDiscount.optional(),
		credit_terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365).optional()
	})
	.passthrough();
