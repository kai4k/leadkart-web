/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CheckoutBody` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CheckoutBody = /*#__PURE__*/ z
	.object({
		lead_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).min(1).max(50),
		assign_to_membership_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
