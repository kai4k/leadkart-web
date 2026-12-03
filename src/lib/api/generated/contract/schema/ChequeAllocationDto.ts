/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeAllocationDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChequeAllocationDto = /*#__PURE__*/ z
	.object({
		order_id: z.string().uuid(),
		amount_paise: z.number().int().gte(1),
		order_number: z.string().optional(),
		invoice_number: z.string().optional()
	})
	.passthrough();
