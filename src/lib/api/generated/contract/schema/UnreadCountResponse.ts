/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UnreadCountResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const UnreadCountResponse = /*#__PURE__*/ z
	.object({
		unread_count: /*#__PURE__*/ z.number().int(),
		latest_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
