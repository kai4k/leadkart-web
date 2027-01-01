/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaveHolidayDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const LeaveHolidayDto = /*#__PURE__*/ z
	.object({ date: /*#__PURE__*/ z.string(), name: /*#__PURE__*/ z.string() })
	.passthrough();
