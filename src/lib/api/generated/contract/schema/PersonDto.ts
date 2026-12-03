/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PersonDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PersonDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		email: z.string(),
		first_name: z.string(),
		last_name: z.string(),
		is_active: z.boolean(),
		is_globally_suspended: z.boolean(),
		global_suspension_reason: z.string().optional(),
		globally_suspended_at: z.string().datetime({ offset: true }).optional(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
