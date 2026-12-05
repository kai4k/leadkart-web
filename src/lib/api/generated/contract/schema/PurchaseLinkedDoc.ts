/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseLinkedDoc` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseLinkedDoc = /*#__PURE__*/ z
	.object({
		kind: z.enum(['goods_receipt', 'bill']),
		id: z.string().uuid(),
		number: z.string(),
		label: z.string().optional()
	})
	.passthrough();
