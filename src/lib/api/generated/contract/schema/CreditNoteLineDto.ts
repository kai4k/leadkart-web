/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreditNoteLineDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreditNoteLineDto = /*#__PURE__*/ z
	.object({
		line: z.number().int().gte(0),
		product_id: z.string().uuid(),
		hsn_code: z.string().min(4),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		taxable_value_paise: z.number().int().gte(1),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0)
	})
	.passthrough();
