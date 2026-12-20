/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillPreviewRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBillPreviewRequest = /*#__PURE__*/ z
	.object({
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		invoice_no: /*#__PURE__*/ z.string().optional(),
		bill_date: /*#__PURE__*/ z.string().optional(),
		itc_eligible: /*#__PURE__*/ z.boolean().optional().default(true),
		invoice_total_paise: /*#__PURE__*/ z
			.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()])
			.optional(),
		lines: /*#__PURE__*/ z
			.array(
				/*#__PURE__*/ z
					.object({
						grn_id: /*#__PURE__*/ z.string(),
						grn_line_no: /*#__PURE__*/ z.number().int(),
						qty: /*#__PURE__*/ z.number().int(),
						rate_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
						trade_discount_bps: /*#__PURE__*/ z.number().int().gte(0).lte(10000),
						scheme_discount_paise: /*#__PURE__*/ z.number().int().gte(0),
						cash_discount_bps: /*#__PURE__*/ z.number().int().gte(0).lte(10000)
					})
					.partial()
					.passthrough()
			)
			.optional(),
		charges: /*#__PURE__*/ z
			.array(
				/*#__PURE__*/ z
					.object({
						kind: /*#__PURE__*/ z.enum(['', 'freight', 'packing', 'insurance', 'other']),
						label: /*#__PURE__*/ z.string().max(60),
						amount_paise: /*#__PURE__*/ z.number().int().gte(0),
						gst_rate_bps: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()])
					})
					.partial()
					.passthrough()
			)
			.optional(),
		tcs_paise: /*#__PURE__*/ z.number().int().gte(0).optional().default(0)
	})
	.passthrough();
