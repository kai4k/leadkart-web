/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MonthDayDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MonthDayDto = /*#__PURE__*/ z
	.object({
		date: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.string(),
		late_minutes: /*#__PURE__*/ z.number().int().optional(),
		leave_type_code: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
