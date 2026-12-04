/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TopupLeadCreditsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TopupLeadCreditsRequest = /*#__PURE__*/ z
	.object({
		tenant_id: z.string().uuid(),
		delta: z.number().int().gte(1),
		reason: z.string().min(1)
	})
	.passthrough();
