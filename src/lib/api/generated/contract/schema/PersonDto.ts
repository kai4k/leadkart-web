/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PersonDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PersonDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		email: /*#__PURE__*/ z.string(),
		first_name: /*#__PURE__*/ z.string(),
		last_name: /*#__PURE__*/ z.string(),
		is_active: /*#__PURE__*/ z.boolean(),
		is_globally_suspended: /*#__PURE__*/ z.boolean(),
		global_suspension_reason: /*#__PURE__*/ z.string().optional(),
		globally_suspended_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		mfa_enrolled: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
