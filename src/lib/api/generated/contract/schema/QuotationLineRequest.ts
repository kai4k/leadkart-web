/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `QuotationLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const QuotationLineRequest = /*#__PURE__*/ z.object({
	product_id: z.string().uuid(),
	quantity: z.number().int().gte(1),
	discount_bps: z.number().int().gte(0).lte(9999).optional(),
	unit_rate_paise: z.number().int().gte(1).optional()
});
