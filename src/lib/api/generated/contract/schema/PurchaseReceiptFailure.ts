/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseReceiptFailure` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseReceiptFailure = /*#__PURE__*/ z
	.object({
		code: /*#__PURE__*/ z.enum([
			'product_not_found',
			'product_inactive',
			'batch_mismatch',
			'batch_expired',
			'invalid_batch',
			'abandoned'
		]),
		line_no: /*#__PURE__*/ z.number().int().gte(1).optional(),
		field: /*#__PURE__*/ z.string().optional(),
		field_code: /*#__PURE__*/ z.string().optional(),
		failed_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
