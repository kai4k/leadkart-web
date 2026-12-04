/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateUserRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateUserRequest = /*#__PURE__*/ z
	.object({
		email: z.string().email(),
		password: z.string().min(8),
		first_name: z.string(),
		last_name: z.string(),
		manager_id: z.string().uuid().optional(),
		manager_reason: z.string().max(500).optional()
	})
	.passthrough();
