/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillChargeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBillChargeRequest = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['freight', 'packing', 'insurance', 'other']),
		label: /*#__PURE__*/ z.string().max(60).optional(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		gst_rate_bps: /*#__PURE__*/ z
			.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()])
			.optional()
	})
	.passthrough();
