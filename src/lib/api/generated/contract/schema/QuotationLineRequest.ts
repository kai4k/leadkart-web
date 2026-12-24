/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `QuotationLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const QuotationLineRequest = /*#__PURE__*/ z.object({
	product_id: /*#__PURE__*/ z.string().uuid(),
	quantity: /*#__PURE__*/ z.number().int().gte(1),
	scheme_id: /*#__PURE__*/ z.string().uuid().optional(),
	discount_bps: /*#__PURE__*/ z.number().int().gte(0).lte(9999).optional(),
	unit_rate_paise: /*#__PURE__*/ z.number().int().gte(1).optional()
});
