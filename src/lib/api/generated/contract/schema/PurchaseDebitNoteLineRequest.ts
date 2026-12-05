/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNoteLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseDebitNoteLineRequest = /*#__PURE__*/ z
	.object({
		batch_id: z.string().uuid().optional(),
		product_id: z.string().uuid().optional(),
		bill_line_no: z.number().int().gte(1).optional(),
		description: z.string().max(200).optional(),
		qty: z.number().int().gte(1),
		rate_paise: z.number().int().gte(1).optional()
	})
	.passthrough();
