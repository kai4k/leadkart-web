/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MonthTotalsDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MonthTotalsDto = /*#__PURE__*/ z
	.object({
		present: /*#__PURE__*/ z.number().int(),
		late: /*#__PURE__*/ z.number().int(),
		half_days: /*#__PURE__*/ z.number().int(),
		absent: /*#__PURE__*/ z.number().int(),
		leave_days: /*#__PURE__*/ z.number(),
		worked_minutes: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
