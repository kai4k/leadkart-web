/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseAllocation` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseAllocation = /*#__PURE__*/ z
	.object({
		bill_id: /*#__PURE__*/ z.string().uuid().optional(),
		opening_payable_id: /*#__PURE__*/ z.string().uuid().optional(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1)
	})
	.passthrough();
