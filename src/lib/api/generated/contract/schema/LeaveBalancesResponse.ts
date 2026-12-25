/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaveBalancesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { LeaveBalanceDto } from './LeaveBalanceDto';
import { LeaveTypeDto } from './LeaveTypeDto';

export const LeaveBalancesResponse = /*#__PURE__*/ z
	.object({
		year: /*#__PURE__*/ z.number().int(),
		membership_id: /*#__PURE__*/ z.string().uuid(),
		types: /*#__PURE__*/ z.array(LeaveTypeDto),
		balances: /*#__PURE__*/ z.array(LeaveBalanceDto)
	})
	.passthrough();
