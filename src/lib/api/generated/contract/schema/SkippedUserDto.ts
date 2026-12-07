/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SkippedUserDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SkippedUserDto = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		name: z.string().optional(),
		email: z.string().email().optional(),
		code: z.enum(['not_inactive', 'left', 'not_found', 'insufficient_rank', 'forbidden', 'changed'])
	})
	.passthrough();
