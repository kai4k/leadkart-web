/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseLeadResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseLeadResponse = /*#__PURE__*/ z
	.object({
		purchase_id: /*#__PURE__*/ z.string().uuid(),
		platform_lead_id: /*#__PURE__*/ z.string().uuid()
	})
	.passthrough();
