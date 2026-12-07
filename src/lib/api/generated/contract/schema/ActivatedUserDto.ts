/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ActivatedUserDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ActivatedUserDto = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		name: z.string(),
		email: z.string().email(),
		temporary_password: z.string().min(16).optional(),
		person_existed: z.boolean()
	})
	.passthrough();
