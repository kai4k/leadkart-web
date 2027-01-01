/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReportTallyDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ReportTallyDto = /*#__PURE__*/ z
	.object({
		submitted: /*#__PURE__*/ z.number().int(),
		approved: /*#__PURE__*/ z.number().int(),
		returned: /*#__PURE__*/ z.number().int(),
		missing: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
