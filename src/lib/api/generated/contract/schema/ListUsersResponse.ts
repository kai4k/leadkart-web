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
		users: /*#__PURE__*/ z.array(UserDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		status_counts: /*#__PURE__*/ z
			.object({
				active: /*#__PURE__*/ z.number().int(),
				inactive: /*#__PURE__*/ z.number().int(),
				left: /*#__PURE__*/ z.number().int()
			})
			.passthrough()
			.optional()
	})
	.passthrough();
