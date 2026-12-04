/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseOrderRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseOrderRow = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		state: z.string(),
		expected_on: z.string().optional(),
		total_paise: z.number().int(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
