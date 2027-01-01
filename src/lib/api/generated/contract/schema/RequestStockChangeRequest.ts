/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RequestStockChangeRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const RequestStockChangeRequest = /*#__PURE__*/ z
	.object({
		batch_id: /*#__PURE__*/ z.string().uuid(),
		type: /*#__PURE__*/ z.enum(['inbound', 'outbound', 'write_off', 'adjustment', 'rebatch']),
		direction: /*#__PURE__*/ z.enum(['up', 'down']).optional(),
		target_batch_id: /*#__PURE__*/ z.string().uuid().optional(),
		quantity: /*#__PURE__*/ z.number().int().gte(1),
		reason: /*#__PURE__*/ z.string().min(1).max(500)
	})
	.passthrough();
