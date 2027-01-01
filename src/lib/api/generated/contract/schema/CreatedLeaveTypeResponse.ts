/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreatedLeaveTypeResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CreatedLeaveTypeResponse = /*#__PURE__*/ z
	.object({ id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
