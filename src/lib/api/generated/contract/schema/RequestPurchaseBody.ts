/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RequestPurchaseBody` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RequestPurchaseBody = /*#__PURE__*/ z
	.object({
		lead_id: /*#__PURE__*/ z.string().uuid(),
		assign_to_membership_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
