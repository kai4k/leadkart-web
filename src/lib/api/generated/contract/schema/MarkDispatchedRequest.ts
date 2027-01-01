/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MarkDispatchedRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const MarkDispatchedRequest = /*#__PURE__*/ z
	.object({ docket_number: /*#__PURE__*/ z.string().min(1) })
	.passthrough();
