/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MintOpeningCreditNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const MintOpeningCreditNoteRequest = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string().min(1),
		lines: /*#__PURE__*/ z
			.array(
				/*#__PURE__*/ z
					.object({
						product_id: /*#__PURE__*/ z.string().uuid(),
						batch_id: /*#__PURE__*/ z.string().uuid(),
						qty: /*#__PURE__*/ z.number().int().gte(1),
						condition: /*#__PURE__*/ z.enum(['saleable', 'expired', 'damaged']),
						unit_taxable_paise: /*#__PURE__*/ z.number().int().gte(0).optional(),
						gst_rate_bps: /*#__PURE__*/ z.union([
							/*#__PURE__*/ z.literal(0),
							/*#__PURE__*/ z.literal(500),
							/*#__PURE__*/ z.literal(1200),
							/*#__PURE__*/ z.literal(1800),
							/*#__PURE__*/ z.literal(2800),
							/*#__PURE__*/ z.literal(4000)
						]),
						free: /*#__PURE__*/ z.boolean().optional()
					})
					.passthrough()
			)
			.min(1)
	})
	.passthrough();
