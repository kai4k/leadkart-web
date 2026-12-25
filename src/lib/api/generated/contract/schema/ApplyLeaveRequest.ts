/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ApplyLeaveRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ApplyLeaveRequest = /*#__PURE__*/ z
	.object({
		leave_type_id: /*#__PURE__*/ z.string().uuid(),
		from_date: /*#__PURE__*/ z.string(),
		to_date: /*#__PURE__*/ z.string(),
		from_half: /*#__PURE__*/ z.enum(['full', 'first_half', 'second_half']).optional(),
		to_half: /*#__PURE__*/ z.enum(['full', 'first_half', 'second_half']).optional(),
		reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
