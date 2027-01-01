/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TeamTasksDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const TeamTasksDto = /*#__PURE__*/ z
	.object({
		open: /*#__PURE__*/ z.number().int(),
		overdue: /*#__PURE__*/ z.number().int(),
		in_review: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
