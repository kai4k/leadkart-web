/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MemberHitDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MemberHitDto = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		display_name: z.string(),
		designation: z.string().optional(),
		status: z.enum(['active', 'inactive'])
	})
	.passthrough();
