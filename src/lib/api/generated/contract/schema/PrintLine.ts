/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PrintBatch } from './PrintBatch';

export const PrintLine = /*#__PURE__*/ z
	.object({
		no: /*#__PURE__*/ z.number().int(),
		description: /*#__PURE__*/ z.string(),
		hsn: /*#__PURE__*/ z.string(),
		unit: /*#__PURE__*/ z.string(),
		batches: /*#__PURE__*/ z.array(PrintBatch).optional(),
		quantity: /*#__PURE__*/ z.number().int(),
		unit_mrp_paise: /*#__PURE__*/ z.number().int(),
		rate_paise: /*#__PURE__*/ z.number().int(),
		discount_bps: /*#__PURE__*/ z.number().int(),
		gst_rate_bps: /*#__PURE__*/ z.number().int(),
		taxable_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int(),
		amount_paise: /*#__PURE__*/ z.number().int(),
		free_quantity: /*#__PURE__*/ z.number().int().optional(),
		scheme_discount_paise: /*#__PURE__*/ z.number().int().optional()
	})
	.passthrough();
