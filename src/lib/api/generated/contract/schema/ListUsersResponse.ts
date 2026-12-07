/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListUsersResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { UserDto } from './UserDto';

export const ListUsersResponse = /*#__PURE__*/ z
	.object({
		users: z.array(UserDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional(),
		status_counts: z
			.object({ active: z.number().int(), inactive: z.number().int(), left: z.number().int() })
			.passthrough()
			.optional()
	})
	.passthrough();
