/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateRoleRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UpdateRoleRequest = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string().min(2).max(100),
		hierarchy_level: /*#__PURE__*/ z.number().int().gte(1).lte(99).nullable()
	})
	.partial()
	.passthrough();
