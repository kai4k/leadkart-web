/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaveRequestDetailDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { LeaveBalanceDto } from './LeaveBalanceDto';
import { LeaveRequestDto } from './LeaveRequestDto';

export const LeaveRequestDetailDto = /*#__PURE__*/ LeaveRequestDto.and(
	/*#__PURE__*/ z
		.object({ balance: LeaveBalanceDto, overlapping: /*#__PURE__*/ z.array(LeaveRequestDto) })
		.passthrough()
);
