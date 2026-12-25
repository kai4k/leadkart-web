/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaveTypeDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeaveTypeDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		code: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		paid: /*#__PURE__*/ z.boolean(),
		unlimited: /*#__PURE__*/ z.boolean(),
		yearly_quota_half_days: /*#__PURE__*/ z.number().int(),
		carry_forward_max_half_days: /*#__PURE__*/ z.number().int(),
		half_day_allowed: /*#__PURE__*/ z.boolean(),
		active: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
