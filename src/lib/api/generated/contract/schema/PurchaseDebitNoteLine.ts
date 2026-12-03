/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNoteLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseDebitNoteLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int(),
		product_id: z.string().uuid().optional(),
		batch_id: z.string().uuid().optional(),
		grn_id: z.string().uuid().optional(),
		grn_line_no: z.number().int().optional(),
		bill_line_no: z.number().int().optional(),
		description: z.string().max(200),
		hsn: z.string().optional(),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		qty: z.number().int().gte(1),
		rate_paise: z.number().int().gte(1),
		cgst_paise: z.number().int(),
		sgst_paise: z.number().int(),
		igst_paise: z.number().int()
	})
	.passthrough();
