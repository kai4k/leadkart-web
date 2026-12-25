/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateLeaveTypeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateLeaveTypeRequest = /*#__PURE__*/ z
	.object({
		code: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		paid: /*#__PURE__*/ z.boolean().optional(),
		unlimited: /*#__PURE__*/ z.boolean().optional(),
		yearly_quota_half_days: /*#__PURE__*/ z.number().int().optional(),
		carry_forward_max_half_days: /*#__PURE__*/ z.number().int().optional(),
		half_day_allowed: /*#__PURE__*/ z.boolean().optional()
	})
	.passthrough();
