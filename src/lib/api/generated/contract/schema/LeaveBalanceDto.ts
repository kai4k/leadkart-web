/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaveBalanceDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeaveBalanceDto = /*#__PURE__*/ z
	.object({
		leave_type_id: /*#__PURE__*/ z.string().uuid(),
		granted_half_days: /*#__PURE__*/ z.number().int(),
		carried_half_days: /*#__PURE__*/ z.number().int(),
		carried_out_half_days: /*#__PURE__*/ z.number().int(),
		adjusted_half_days: /*#__PURE__*/ z.number().int(),
		taken_half_days: /*#__PURE__*/ z.number().int(),
		pending_half_days: /*#__PURE__*/ z.number().int(),
		available_half_days: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
