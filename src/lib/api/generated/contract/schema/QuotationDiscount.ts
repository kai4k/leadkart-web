/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `QuotationDiscount` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const QuotationDiscount = /*#__PURE__*/ z
	.object({
		bps: z.number().int(),
		limit_bps: z.number().int(),
		approval: z
			.object({
				request_id: z.string().uuid(),
				state: z.enum(['pending', 'approved', 'rejected', 'withdrawn', 'superseded']),
				decision_reason: z.string().optional()
			})
			.passthrough()
			.optional()
	})
	.passthrough();
