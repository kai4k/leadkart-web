/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `roles` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse, StatusCounts } from './common';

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
export const ListRolesResponse = /*#__PURE__*/ z
	.object({ roles: z.array(RoleDto), status_counts: StatusCounts.optional() })
	.passthrough();
export const CreateRoleRequest = /*#__PURE__*/ z
	.object({
		name: z.string().min(2).max(100),
		hierarchy_level: z.number().int().gte(1).lte(99),
		parent_role_id: z.string().uuid().optional()
	})
	.passthrough();
export const UpdateRoleRequest = /*#__PURE__*/ z
	.object({
		name: z.string().min(2).max(100),
		hierarchy_level: z.number().int().gte(1).lte(99).nullable()
	})
	.partial()
	.passthrough();
export const SetRoleParentRequest = /*#__PURE__*/ z
	.object({
		parent_role_id: z.string().uuid().nullable(),
		reason: z.string().min(10).max(1024).optional()
	})
	.passthrough();
export const ReplaceRolePermissionsRequest = /*#__PURE__*/ z
	.object({ permissions: z.array(z.string()) })
	.passthrough();
export const RolePermissionRequest = /*#__PURE__*/ z
	.object({ permission: z.string() })
	.passthrough();

export { ErrorResponse, StatusCounts };
