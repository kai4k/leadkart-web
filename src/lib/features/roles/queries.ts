/**
 * TanStack Query hooks for the roles feature.
 *
 * Scope: the BFF auto-injects X-Tenant-Id from the lk_op_tenant cookie
 * when the operator is inside /operator/scope/*. The frontend never
 * sees or passes the tenant identifier.
 *
 * Cache discipline: see `#lib/api/mutations.ts`.
 */
import { createQuery, type QueryClient } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { ListRolesResponse, RoleDto, RoleStatus, UpdateRoleRequest } from './types';

export const rolesKeys = {
	all: queryRoots.roles,
	list: () => [...rolesKeys.all, 'list'] as const,
	/** The shared read of one status: under `list()`, so one invalidation marks it stale with every listing. */
	read: (status: RoleStatus) => [...rolesKeys.all, 'list', 'read', status] as const,
	detail: (id: string) => [...rolesKeys.all, 'detail', id] as const
};

/**
 * Go's answer for one status, shared by every reader: the list pane (a paged list) and a picker (a plain read) both
 * want it, at the same moment on a roles page. `fetchQuery` joins a read in flight and answers a fresh one from the
 * cache, so the roles are asked for once, not once per query that shows them.
 */
export function readRoles(
	qc: QueryClient,
	status: RoleStatus,
	via?: LoadTransport
): Promise<ListRolesResponse> {
	// no caller's signal: one reader leaving (a filter changed, a pane closed) must not cancel the read the others wait for
	return qc.fetchQuery({
		queryKey: rolesKeys.read(status),
		queryFn: ({ signal }) => api.listRoles({ status }, signal, via),
		staleTime: 30_000
	});
}

// Each read is one key and one call, shared by the query and the first screen a page's load reads (`first-screen.ts`).

/** The company's active roles (a picker's options, a member row's role names). */
export const activeRolesRead = (via?: LoadTransport) => ({
	queryKey: rolesKeys.list(),
	queryFn: ({ client }: { client: QueryClient }) => readRoles(client, 'active', via)
});

/** The roles of one status as the list pane's one page; the chips' counts are its `meta`. */
export const rolesPageRead = (status: RoleStatus, via?: LoadTransport) => ({
	queryKey: [...rolesKeys.list(), 'pages', status] as const,
	queryFn: async ({ client }: { client: QueryClient }) => {
		const read = await readRoles(client, status, via);
		return {
			items: read.roles,
			has_more: false,
			...(read.status_counts ? { meta: read.status_counts } : {})
		};
	}
});

/** The company's active roles: what a picker offers. */
export function rolesListQuery() {
	return createQuery(() => activeRolesRead());
}

/**
 * The roles of one status, read as the list pane reads a list. Go answers the whole collection (a company holds a
 * few dozen roles), so it is ONE page that says it is the last; the pane, its states and its footer are the same
 * the day Go pages it. Under `list()`, so a role changing status re-reads every listing. The chips' counts are its
 * `meta` (Go sends them whatever the status): the screen reads the roles once.
 */
export function rolesList(getStatus: () => RoleStatus): InfiniteList<RoleDto, RoleStatusCounts> {
	return createInfiniteList<RoleDto, RoleStatusCounts>({
		queryKey: () => rolesPageRead(getStatus()).queryKey,
		queryFn: (ctx) => rolesPageRead(getStatus()).queryFn(ctx)
	});
}

type RoleStatusCounts = NonNullable<ListRolesResponse['status_counts']>;

export function roleDetailQuery(getRoleId: () => string) {
	return createQuery(() => {
		const roleId = getRoleId();
		return {
			queryKey: rolesKeys.detail(roleId),
			queryFn: ({ signal }) => api.getRole(roleId, signal),
			enabled: Boolean(roleId)
		};
	});
}

export function updateRoleMutation() {
	return createResourceMutation({
		fn: ({ id, req }: { id: string; req: UpdateRoleRequest }) => api.updateRole(id, req),
		// the answer is the role as GET returns it (ADR 0074): it fills the detail; a 204 re-reads it
		writes: ({ id }, role) => [[rolesKeys.detail(id), role]],
		refreshesCapabilities: true,
		invalidate: () => [rolesKeys.list()],
		successToast: 'Role updated',
		inlineErrors: true
	});
}

export function replaceRolePermissionsMutation() {
	return createResourceMutation({
		fn: ({ id, permissions }: { id: string; permissions: string[] }) =>
			api.replaceRolePermissions(id, { permissions }),
		writes: ({ id }, role) => [[rolesKeys.detail(id), role]],
		refreshesCapabilities: true,
		invalidate: () => [rolesKeys.list()],
		successToast: 'Permissions saved',
		inlineErrors: true
	});
}

/**
 * Roles are never deleted (ADR 0073): a role is made inactive and can come back. Both calls move the role between
 * the active and inactive listings and their counts, so every listing is re-read (one prefix) and the answer, the
 * role as GET returns it, fills its detail; a 204 re-reads the detail. Holders are untouched (Go refuses while a
 * member holds the role), so no users refresh; the capabilities do, as a role's permissions come and go with it.
 */
function roleStatusMutation(fn: (id: string) => Promise<RoleDto | null>, successToast: string) {
	return createResourceMutation({
		fn,
		writes: (id, role) => [[rolesKeys.detail(id), role]],
		refreshesCapabilities: true,
		invalidate: () => [rolesKeys.list()],
		successToast,
		inlineErrors: true
	});
}

export function deactivateRoleMutation() {
	return roleStatusMutation((id) => api.deactivateRole(id), 'Role deactivated');
}

export function reactivateRoleMutation() {
	return roleStatusMutation((id) => api.reactivateRole(id), 'Role reactivated');
}

export function setRoleParentMutation() {
	return createResourceMutation({
		fn: ({ id, parent_role_id }: { id: string; parent_role_id: string | null }) =>
			api.setRoleParent(id, { parent_role_id }),
		writes: ({ id }, role) => [[rolesKeys.detail(id), role]],
		refreshesCapabilities: true,
		invalidate: () => [rolesKeys.list()],
		successToast: ({ parent_role_id }) =>
			parent_role_id ? 'Parent role set' : 'Parent role cleared',
		inlineErrors: true
	});
}
