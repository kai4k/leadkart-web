/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RoleDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RoleDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		is_active: /*#__PURE__*/ z.boolean(),
		is_system_default: /*#__PURE__*/ z.boolean(),
		is_super_admin: /*#__PURE__*/ z.boolean(),
		hierarchy_level: /*#__PURE__*/ z.number().int(),
		permissions: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		member_count: /*#__PURE__*/ z.number().int().gte(0).optional(),
		parent_role_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
