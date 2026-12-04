/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ConfirmOrderRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ConfirmOrderRequest = /*#__PURE__*/ z
	.object({
		credit_override_reason: z.string().min(1).max(300),
		credit_terms_days: z.number().int().gte(0).lte(365)
	})
	.partial()
	.passthrough();
