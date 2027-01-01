/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LogMovementResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const LogMovementResponse = /*#__PURE__*/ z
	.object({
		movement_id: /*#__PURE__*/ z.string().uuid(),
		quantity_on_hand_after: /*#__PURE__*/ z.number().int().gte(0),
		quantity_quarantined_after: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
