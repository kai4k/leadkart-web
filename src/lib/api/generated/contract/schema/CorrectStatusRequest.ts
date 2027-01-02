/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CorrectStatusRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CorrectStatusRequest = /*#__PURE__*/ z
	.object({
		from_status: /*#__PURE__*/ z.enum(['in_transit', 'delivered', 'failed']),
		reason: /*#__PURE__*/ z.string().min(1).max(1000)
	})
	.passthrough();
