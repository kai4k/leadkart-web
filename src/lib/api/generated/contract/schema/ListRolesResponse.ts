/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListRolesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { RoleDto } from './RoleDto';
import { StatusCounts } from './StatusCounts';

export const ListRolesResponse = /*#__PURE__*/ z
	.object({
		has_more: /*#__PURE__*/ z.boolean(),
		roles: /*#__PURE__*/ z.array(RoleDto),
		status_counts: /*#__PURE__*/ StatusCounts.optional()
	})
	.passthrough();
