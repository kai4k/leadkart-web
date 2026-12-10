/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `InvoiceTaxLineDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const InvoiceTaxLineDto = /*#__PURE__*/ z
	.object({
		hsn_code: /*#__PURE__*/ z.string().min(4),
		uqc: /*#__PURE__*/ z.literal('PAC'),
		quantity: /*#__PURE__*/ z.number().int().gte(1),
		gst_rate_bps: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.literal(0),
			/*#__PURE__*/ z.literal(500),
			/*#__PURE__*/ z.literal(1800),
			/*#__PURE__*/ z.literal(4000)
		]),
		taxable_value_paise: /*#__PURE__*/ z.number().int().gte(0),
		cgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		sgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		igst_paise: /*#__PURE__*/ z.number().int().gte(0),
		tax_amount_paise: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
