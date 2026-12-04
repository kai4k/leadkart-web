/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseCreatedResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseCreatedResponse = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string().optional(),
		warnings: z.array(z.enum(['past_sellable_cutoff', 'cash_over_limit'])).optional()
	})
	.passthrough();
