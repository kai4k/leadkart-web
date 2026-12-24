/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AttendanceDayDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const AttendanceDayDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		membership_id: /*#__PURE__*/ z.string().uuid(),
		business_date: /*#__PURE__*/ z.string(),
		started_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		ended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		late: /*#__PURE__*/ z.boolean(),
		late_minutes: /*#__PURE__*/ z.number().int(),
		worked_minutes: /*#__PURE__*/ z.number().int(),
		start_note: /*#__PURE__*/ z.string(),
		end_note: /*#__PURE__*/ z.string()
	})
	.passthrough();
