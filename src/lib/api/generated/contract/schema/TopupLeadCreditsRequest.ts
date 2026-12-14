/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TopupLeadCreditsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TopupLeadCreditsRequest = /*#__PURE__*/ z
	.object({
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		delta: /*#__PURE__*/ z.number().int().gte(1),
		reason: /*#__PURE__*/ z.string().min(1)
	})
	.passthrough();
