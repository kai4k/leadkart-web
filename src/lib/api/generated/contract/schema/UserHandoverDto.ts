/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UserHandoverDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UserHandoverDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		status: z.enum(['running', 'done', 'needs_owner', 'needs_attention']),
		requests_cancelled: z.number().int(),
		reports: z
			.object({
				to: z.string().uuid().optional(),
				moved: z.number().int(),
				skipped: z.number().int()
			})
			.passthrough(),
		work: z.array(
			z
				.object({
					kind: z.enum(['leads', 'tasks']),
					to: z.string().uuid().optional(),
					chosen: z.enum(['manager', 'member', 'auto', 'fallback']),
					assigned: z.number().int(),
					left: z.number().int()
				})
				.passthrough()
		)
	})
	.passthrough();
