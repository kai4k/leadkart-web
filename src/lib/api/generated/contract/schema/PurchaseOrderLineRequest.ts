/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseOrderLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseOrderLineRequest = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['product', 'material']),
		item_id: /*#__PURE__*/ z.string().uuid(),
		ordered_qty: /*#__PURE__*/ z.number().int().gte(1),
		free_qty: /*#__PURE__*/ z.number().int().gte(0).optional(),
		rate_paise: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
