/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TopupLeadCreditsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TopupLeadCreditsResponse = /*#__PURE__*/ z
	.object({
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		new_balance: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
