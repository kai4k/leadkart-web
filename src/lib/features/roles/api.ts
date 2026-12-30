import { seg } from '#lib/utils/path-segment.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { listRolesResponseSchema, roleDtoSchema, createRoleResponseSchema } from './schemas';
import type {
	ListRolesResponse,
	RoleDto,
	CreateRoleRequest,
	CreateRoleResponse,
	UpdateRoleRequest,
	ReplaceRolePermissionsRequest,
	RolePermissionRequest,
	RoleStatus
} from './types';

/** The active roles by default (no parameter sent), or the status named. */
export function listRoles(
	params: { status?: RoleStatus } = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<ListRolesResponse> {
	return api.get('/v1/roles', listRolesResponseSchema, {
		signal,
		via,
		query: { status: params.status === 'active' ? undefined : params.status }
	});
}

export function getRole(roleId: string, signal?: AbortSignal): Promise<RoleDto> {
	return api.get(`/v1/roles/${seg(roleId)}`, roleDtoSchema, { signal });
}

export function createRole(req: CreateRoleRequest): Promise<CreateRoleResponse> {
	return api.postJson('/v1/roles', req, createRoleResponseSchema);
}

/**
 * Every role write answers the role as GET returns it (ADR 0074), or `null`: 204, the caller cannot read
 * the role (the write committed; the caller re-reads).
 */
export function updateRole(roleId: string, req: UpdateRoleRequest): Promise<RoleDto | null> {
	return api.patchResource(`/v1/roles/${seg(roleId)}`, req, roleDtoSchema);
}

export function replaceRolePermissions(
	roleId: string,
	req: ReplaceRolePermissionsRequest
): Promise<RoleDto | null> {
	return api.putResource(`/v1/roles/${seg(roleId)}/permissions`, req, roleDtoSchema);
}

export function grantRolePermission(
	roleId: string,
	req: RolePermissionRequest
): Promise<RoleDto | null> {
	return api.postResource(`/v1/roles/${seg(roleId)}/permissions/grant`, req, roleDtoSchema);
}

export function revokeRolePermission(
	roleId: string,
	req: RolePermissionRequest
): Promise<RoleDto | null> {
	return api.postResource(`/v1/roles/${seg(roleId)}/permissions/revoke`, req, roleDtoSchema);
}

/**
 * "Delete" on screen is `POST /v1/roles/{id}/deactivate` (ADR 0073: roles are never deleted, only made
 * inactive). 200 with the updated role, or 204 (`null`) when the caller cannot read it any more;
 * 409 `role_in_use` while an active member holds it.
 */
export function deactivateRole(roleId: string): Promise<RoleDto | null> {
	return api.postResource(`/v1/roles/${seg(roleId)}/deactivate`, {}, roleDtoSchema);
}

/**
 * `POST /v1/roles/{id}/reactivate` (`identity.roles.manage`): an inactive role is active again. 200 with the role,
 * or 204 (`null`) when the caller cannot read it; 409 `role_name_taken` when a newer active role has its name.
 */
export function reactivateRole(roleId: string): Promise<RoleDto | null> {
	return api.postResource(`/v1/roles/${seg(roleId)}/reactivate`, {}, roleDtoSchema);
}

/**
 * Set or clear the role's parent (single-parent organisational hierarchy,
 * ADR 0054). Pass `parent_role_id: null` to detach. Answers the role, or `null` (204).
 *
 * Server-enforced invariants:
 *   - No cycles
 *   - parent must be in the same tenant
 *   - Protected roles (super_admin, system_default) cannot be parented
 */
export function setRoleParent(
	roleId: string,
	body: { parent_role_id: string | null }
): Promise<RoleDto | null> {
	return api.patchResource(`/v1/roles/${seg(roleId)}/parent`, body, roleDtoSchema);
}
