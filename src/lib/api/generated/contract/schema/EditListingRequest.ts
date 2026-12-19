/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `EditListingRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const EditListingRequest = /*#__PURE__*/ z.object({
	tier: /*#__PURE__*/ z.enum(['standard', 'priority', 'premium']).optional(),
	sale_limit: /*#__PURE__*/ z.number().int().gte(1).optional(),
	price_override_paisa: /*#__PURE__*/ z.number().int().gte(0).nullish(),
	gst_verified: /*#__PURE__*/ z.boolean().optional(),
	public_note: /*#__PURE__*/ z.string().max(500).optional(),
	reason: /*#__PURE__*/ z.string().min(1).max(500)
});
