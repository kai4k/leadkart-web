/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBillLineRequest = /*#__PURE__*/ z
	.object({
		grn_id: z.string().uuid(),
		grn_line_no: z.number().int().gte(1),
		qty: z.number().int().gte(1),
		rate_paise: z.number().int().gte(0).optional()
	})
	.passthrough();
