/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseReceiptCancellation` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseReceiptCancellation = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string(),
		requested_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		requested_by_name: /*#__PURE__*/ z.string(),
		step: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		cancelled_at: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		failure_code: /*#__PURE__*/ z
			.enum(['material_used', 'batch_not_found', 'stock_moved', 'abandoned'])
			.optional(),
		failure_batch_number: /*#__PURE__*/ z.string().optional(),
		failure_short_qty: /*#__PURE__*/ z.number().int().optional(),
		stalled: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
