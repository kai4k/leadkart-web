/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReverseRefundRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ReverseRefundRequest = /*#__PURE__*/ z
	.object({ reason: /*#__PURE__*/ z.string().min(10).max(1000) })
	.passthrough();
