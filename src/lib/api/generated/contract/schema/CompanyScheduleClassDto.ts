/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyScheduleClassDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CompanyScheduleClassDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		label: /*#__PURE__*/ z.string().max(40),
		active: /*#__PURE__*/ z.boolean(),
		prescription_schedule: /*#__PURE__*/ z
			.enum(['schedule_h', 'schedule_h1', 'schedule_x'])
			.optional()
	})
	.passthrough();
