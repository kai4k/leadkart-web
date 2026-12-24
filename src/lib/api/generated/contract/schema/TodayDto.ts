/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TodayDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TodayDto = /*#__PURE__*/ z
	.object({
		state: /*#__PURE__*/ z.enum(['not_started', 'working', 'ended']),
		business_date: /*#__PURE__*/ z.string(),
		started_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		ended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		late: /*#__PURE__*/ z.boolean(),
		late_minutes: /*#__PURE__*/ z.number().int(),
		worked_minutes: /*#__PURE__*/ z.number().int(),
		work_start_minute: /*#__PURE__*/ z.number().int(),
		holiday: /*#__PURE__*/ z.string().optional(),
		weekly_off: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
