/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseLinkedDoc` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseLinkedDoc = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['goods_receipt', 'bill']),
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		label: /*#__PURE__*/ z.string().optional(),
		status: /*#__PURE__*/ z.enum(['pending', 'received', 'failed']).optional()
	})
	.passthrough();
