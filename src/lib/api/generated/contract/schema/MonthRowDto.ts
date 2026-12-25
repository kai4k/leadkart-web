/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MonthRowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MonthDayDto } from './MonthDayDto';
import { RegisterMemberDto } from './RegisterMemberDto';

export const MonthRowDto = /*#__PURE__*/ z
	.object({
		member: RegisterMemberDto,
		days: /*#__PURE__*/ z.array(MonthDayDto),
		present: /*#__PURE__*/ z.number().int(),
		late: /*#__PURE__*/ z.number().int(),
		half_days: /*#__PURE__*/ z.number().int(),
		absent: /*#__PURE__*/ z.number().int(),
		leave_days: /*#__PURE__*/ z.number(),
		worked_minutes: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
