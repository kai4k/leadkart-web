/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseOrderLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseOrderLineRequest = /*#__PURE__*/ z
	.object({
		kind: z.enum(['product', 'material']),
		item_id: z.string().uuid(),
		ordered_qty: z.number().int().gte(1),
		free_qty: z.number().int().gte(0).optional(),
		rate_paise: z.number().int().gte(0)
	})
	.passthrough();
