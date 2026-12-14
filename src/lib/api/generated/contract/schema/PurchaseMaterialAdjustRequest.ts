/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMaterialAdjustRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseMaterialAdjustRequest = /*#__PURE__*/ z
	.object({
		delta: /*#__PURE__*/ z.number().int(),
		reason: /*#__PURE__*/ z.string().max(200).optional()
	})
	.passthrough();
