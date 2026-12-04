/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HandoverRequestDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HandoverRequestDto = /*#__PURE__*/ z
	.object({
		work: z
			.object({ to: z.enum(['manager', 'member', 'auto']), membership_id: z.string().uuid() })
			.partial()
			.passthrough(),
		reports_to_membership_id: z.string().uuid().optional()
	})
	.passthrough();
