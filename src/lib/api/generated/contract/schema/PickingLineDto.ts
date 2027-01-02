/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PickingLineDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PickingLineDto = /*#__PURE__*/ z
	.object({
		product_name: /*#__PURE__*/ z.string(),
		batch_number: /*#__PURE__*/ z.string(),
		expiry_date: /*#__PURE__*/ z.string().datetime({ offset: true }),
		quantity: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
