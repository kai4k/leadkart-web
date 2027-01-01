/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaveBalanceRegisterRowDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { LeaveBalanceDto } from './LeaveBalanceDto';
import { RegisterMemberDto } from './RegisterMemberDto';

export const LeaveBalanceRegisterRowDto = /*#__PURE__*/ z
	.object({ member: RegisterMemberDto, balances: /*#__PURE__*/ z.array(LeaveBalanceDto) })
	.passthrough();
