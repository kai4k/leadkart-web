/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateRoleRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateRoleRequest = /*#__PURE__*/ z
	.object({
		name: z.string().min(2).max(100),
		hierarchy_level: z.number().int().gte(1).lte(99).nullable()
	})
	.partial()
	.passthrough();
