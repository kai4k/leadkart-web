/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallanReceiptLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseChallanReceiptLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int().gte(1),
		qty_returned: z.number().int().gte(0).optional(),
		qty_consumed: z.number().int().gte(0).optional(),
		qty_lost: z.number().int().gte(0).optional()
	})
	.passthrough();
