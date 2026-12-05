/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RoleDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RoleDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		name: z.string(),
		is_active: z.boolean(),
		is_system_default: z.boolean(),
		is_super_admin: z.boolean(),
		hierarchy_level: z.number().int(),
		permissions: z.array(z.string()),
		created_at: z.string().datetime({ offset: true }),
		member_count: z.number().int().gte(0).optional(),
		parent_role_id: z.string().uuid().optional()
	})
	.passthrough();
