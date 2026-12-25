/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeavePreviewDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { LeaveHolidayDto } from './LeaveHolidayDto';

export const LeavePreviewDto = /*#__PURE__*/ z
	.object({
		half_days: /*#__PURE__*/ z.number().int(),
		holidays_in_range: /*#__PURE__*/ z.array(LeaveHolidayDto),
		unlimited: /*#__PURE__*/ z.boolean(),
		available_after_half_days: /*#__PURE__*/ z.number().int(),
		refusal_code: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
