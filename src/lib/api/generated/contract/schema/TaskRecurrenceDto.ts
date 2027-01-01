/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TaskRecurrenceDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const TaskRecurrenceDto = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['daily', 'weekly', 'monthly']),
		weekdays: /*#__PURE__*/ z.array(/*#__PURE__*/ z.number().int().gte(0).lte(6)).optional(),
		month_day: /*#__PURE__*/ z.number().int().gte(1).lte(31).optional()
	})
	.passthrough();
