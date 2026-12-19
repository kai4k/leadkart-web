/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CheckoutLineDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CheckoutLineDto = /*#__PURE__*/ z
	.object({
		lead_id: /*#__PURE__*/ z.string().uuid(),
		result: /*#__PURE__*/ z.enum([
			'requested',
			'lead_sold_out',
			'already_owned',
			'purchase_pending',
			'lead_not_found',
			'allowance_exhausted',
			'daily_cap_reached'
		]),
		purchase_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
