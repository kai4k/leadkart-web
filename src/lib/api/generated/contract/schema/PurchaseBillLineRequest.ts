/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBillLineRequest = /*#__PURE__*/ z
	.object({
		grn_id: /*#__PURE__*/ z.string().uuid(),
		grn_line_no: /*#__PURE__*/ z.number().int().gte(1),
		qty: /*#__PURE__*/ z.number().int().gte(1),
		rate_paise: /*#__PURE__*/ z.number().int().gte(0).optional(),
		trade_discount_bps: /*#__PURE__*/ z.number().int().gte(0).lte(10000).optional().default(0),
		scheme_discount_paise: /*#__PURE__*/ z.number().int().gte(0).optional().default(0),
		cash_discount_bps: /*#__PURE__*/ z.number().int().gte(0).lte(10000).optional().default(0)
	})
	.passthrough();
