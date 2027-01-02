/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReverseMovementResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ReverseMovementResponse = /*#__PURE__*/ z
	.object({
		request_id: /*#__PURE__*/ z.string().uuid(),
		movement_id: /*#__PURE__*/ z.string().uuid()
	})
	.partial()
	.passthrough();
