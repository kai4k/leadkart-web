/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `InvoiceDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { InvoiceTaxLineDto } from './InvoiceTaxLineDto';
import { OrderLineItemDto } from './OrderLineItemDto';

export const InvoiceDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		order_id: /*#__PURE__*/ z.string().uuid(),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		buyer: /*#__PURE__*/ z
			.object({ name: /*#__PURE__*/ z.string(), gstin: /*#__PURE__*/ z.string() })
			.passthrough(),
		number_display: /*#__PURE__*/ z.string(),
		items: /*#__PURE__*/ z.array(OrderLineItemDto),
		subtotal_paise: /*#__PURE__*/ z.number().int(),
		tax_paise: /*#__PURE__*/ z.number().int(),
		grand_total_paise: /*#__PURE__*/ z.number().int(),
		place_of_supply: /*#__PURE__*/ z.string().regex(/^[0-9]{2}$/),
		company_state_code: /*#__PURE__*/ z.string().regex(/^[0-9]{2}$/),
		cgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		sgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		igst_paise: /*#__PURE__*/ z.number().int().gte(0),
		round_off_paise: /*#__PURE__*/ z.number().int().gte(-50).lte(50),
		tax_lines: /*#__PURE__*/ z.array(InvoiceTaxLineDto),
		issued_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		issued_by_support: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
