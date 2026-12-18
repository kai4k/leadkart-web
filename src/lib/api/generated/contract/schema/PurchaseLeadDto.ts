/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseLeadDto = /*#__PURE__*/ z
	.object({
		masked_name: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string(),
		district: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.string(),
		tier: /*#__PURE__*/ z.string()
	})
	.passthrough();
