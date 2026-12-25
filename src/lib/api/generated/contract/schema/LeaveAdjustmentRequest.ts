/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaveAdjustmentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeaveAdjustmentRequest = /*#__PURE__*/ z
	.object({
		membership_id: /*#__PURE__*/ z.string().uuid(),
		leave_type_id: /*#__PURE__*/ z.string().uuid(),
		year: /*#__PURE__*/ z.number().int(),
		half_days: /*#__PURE__*/ z.number().int(),
		reason: /*#__PURE__*/ z.string()
	})
	.passthrough();
