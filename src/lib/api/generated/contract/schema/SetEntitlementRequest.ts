/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetEntitlementRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SetEntitlementRequest = /*#__PURE__*/ z.object({
	mode: /*#__PURE__*/ z.enum(['paid', 'complimentary']),
	allowance_total: /*#__PURE__*/ z.number().int().gte(1).lte(1000000).nullish(),
	ends_on: /*#__PURE__*/ z.string().nullish(),
	daily_cap: /*#__PURE__*/ z.number().int().gte(1).lte(1000000).nullish(),
	reason: /*#__PURE__*/ z.string().min(1).max(500)
});
