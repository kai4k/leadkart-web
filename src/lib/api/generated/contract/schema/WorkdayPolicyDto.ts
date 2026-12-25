/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WorkdayPolicyDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const WorkdayPolicyDto = /*#__PURE__*/ z
	.object({
		version: /*#__PURE__*/ z.number().int(),
		work_start_minute: /*#__PURE__*/ z.number().int(),
		late_grace_minutes: /*#__PURE__*/ z.number().int(),
		half_day_min_minutes: /*#__PURE__*/ z.number().int(),
		full_day_min_minutes: /*#__PURE__*/ z.number().int(),
		weekly_off_weekdays: /*#__PURE__*/ z.array(/*#__PURE__*/ z.number().int()),
		saturday_off_weeks: /*#__PURE__*/ z.array(/*#__PURE__*/ z.number().int()),
		leave_year_start_month: /*#__PURE__*/ z.number().int().gte(1).lte(12),
		report_mode: /*#__PURE__*/ z.enum(['off', 'optional', 'required']),
		report_due_minute: /*#__PURE__*/ z.number().int().gte(0).lte(1439),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
