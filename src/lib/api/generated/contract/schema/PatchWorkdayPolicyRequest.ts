/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PatchWorkdayPolicyRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PatchWorkdayPolicyRequest = /*#__PURE__*/ z
	.object({
		expected_version: /*#__PURE__*/ z.number().int(),
		work_start_minute: /*#__PURE__*/ z.number().int().optional(),
		late_grace_minutes: /*#__PURE__*/ z.number().int().optional(),
		half_day_min_minutes: /*#__PURE__*/ z.number().int().optional(),
		full_day_min_minutes: /*#__PURE__*/ z.number().int().optional(),
		weekly_off_weekdays: /*#__PURE__*/ z.array(/*#__PURE__*/ z.number().int()).optional(),
		saturday_off_weeks: /*#__PURE__*/ z.array(/*#__PURE__*/ z.number().int()).optional(),
		leave_year_start_month: /*#__PURE__*/ z.number().int().gte(1).lte(12).optional(),
		report_mode: /*#__PURE__*/ z.enum(['off', 'optional', 'required']).optional(),
		report_due_minute: /*#__PURE__*/ z.number().int().gte(0).lte(1439).optional()
	})
	.passthrough();
