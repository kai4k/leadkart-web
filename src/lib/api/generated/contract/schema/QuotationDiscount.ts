/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `QuotationDiscount` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const QuotationDiscount = /*#__PURE__*/ z
	.object({
		bps: /*#__PURE__*/ z.number().int(),
		limit_bps: /*#__PURE__*/ z.number().int(),
		approval: /*#__PURE__*/ z
			.object({
				request_id: /*#__PURE__*/ z.string().uuid(),
				state: /*#__PURE__*/ z.enum(['pending', 'approved', 'rejected', 'withdrawn', 'superseded']),
				decision_reason: /*#__PURE__*/ z.string().optional()
			})
			.passthrough()
			.optional()
	})
	.passthrough();
