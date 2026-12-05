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
		id: z.string().uuid(),
		order_id: z.string().uuid(),
		number_display: z.string(),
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
		tax_lines: z.array(InvoiceTaxLineDto),
		issued_at: z.string().datetime({ offset: true })
	})
	.passthrough();
