/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaveBalanceRegisterResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { LeaveBalanceRegisterRowDto } from './LeaveBalanceRegisterRowDto';
import { LeaveTypeDto } from './LeaveTypeDto';

export const LeaveBalanceRegisterResponse = /*#__PURE__*/ z
	.object({
		year: /*#__PURE__*/ z.number().int(),
		types: /*#__PURE__*/ z.array(LeaveTypeDto),
		items: /*#__PURE__*/ z.array(LeaveBalanceRegisterRowDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
