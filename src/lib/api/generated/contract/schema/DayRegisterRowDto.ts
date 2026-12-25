/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DayRegisterRowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { RegisterMemberDto } from './RegisterMemberDto';

export const DayRegisterRowDto = /*#__PURE__*/ z
	.object({
		report_state: /*#__PURE__*/ z.string().optional(),
		member: RegisterMemberDto,
		status: /*#__PURE__*/ z.enum([
			'present',
			'late',
			'half_day',
			'absent',
			'on_leave',
			'half_day_leave',
			'holiday',
			'weekly_off',
			'working',
			'not_started',
			'not_ended',
			'not_joined',
			'left'
		]),
		started_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		ended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		late_minutes: /*#__PURE__*/ z.number().int(),
		worked_minutes: /*#__PURE__*/ z.number().int(),
		first_sign_in_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		leave_type_code: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
