/**
 * Gateway layer for tenant user management. Tenant scope is the caller's
 * JWT tenant_id — no tenant_id parameter on any call. Every mutation answers the member as GET returns
 * it, or 204 when the caller cannot read it (ADR 0074): the gateway returns the member or `null`.
 */
import { seg } from '#lib/utils/path-segment.ts';
import { api } from '#lib/api/client.ts';
import {
	cursorQuery,
	fetchAllPages,
	MAX_PAGE_SIZE,
	toPage,
	type AllPages,
	type CursorParams,
	type Page
} from '#lib/api/pagination.ts';
import {
	listUsersResponseSchema,
	createUserResponseSchema,
	userDtoSchema,
	searchMembersResponseSchema,
	transferReportsResponseSchema,
	type SearchMembersResponseDto
} from './schemas';
import type {
	CreateUserRequest,
	CreateUserResponse,
	TransferReportsRequest,
	TransferReportsResult,
	DeactivateUserRequest,
	AssignUserRoleRequest,
	ReplacePermissionOverridesRequest,
	AssignManagerRequest,
	UserDto
} from './types';

/** Which members `GET /v1/users` lists: Go's `?status=` (active is its default). */
export type UserStatusFilter = 'active' | 'inactive' | 'all';
export const USER_STATUS_FILTERS: readonly UserStatusFilter[] = ['active', 'inactive', 'all'];
/** The whole tenant's member counts by status, sent with the first page whatever `status` is. */
export interface UserStatusCounts {
	active: number;
	inactive: number;
}
export interface UsersRead extends AllPages<UserDto> {
	/** From the first page; absent when Go did not send it. */
	counts?: UserStatusCounts;
}

/** GET /v1/users — one cursor page of the members with `status` (default active). The first page carries `status_counts`. */
async function readUsersPage(
	p: CursorParams,
	status: UserStatusFilter,
	signal?: AbortSignal
): Promise<{ page: Page<UserDto>; counts?: UserStatusCounts }> {
	const envelope = await api.get('/v1/users', listUsersResponseSchema, {
		query: { ...cursorQuery(p), status: status === 'active' ? undefined : status },
		signal
	});
	const counts = envelope.status_counts;
	return {
		page: toPage(envelope, 'users'),
		counts: counts ? { active: counts.active, inactive: counts.inactive } : undefined
	};
}

export async function listUsersPage(
	p: CursorParams,
	signal?: AbortSignal,
	status: UserStatusFilter = 'active'
): Promise<Page<UserDto>> {
	return (await readUsersPage(p, status, signal)).page;
}

/**
 * Every member with `status`, following next_cursor (the directory has no server-side search), and the
 * first page's counts for the status chips. `truncated` = the page cap stopped the read.
 */
export async function listAllUsers(
	status: UserStatusFilter = 'active',
	signal?: AbortSignal
): Promise<UsersRead> {
	let counts: UserStatusCounts | undefined;
	const all = await fetchAllPages(
		async (cursor) => {
			const read = await readUsersPage({ cursor, page_size: MAX_PAGE_SIZE }, status, signal);
			if (cursor === undefined) counts = read.counts;
			return read.page;
		},
		{ signal }
	);
	return { ...all, counts };
}

export function getUser(membershipId: string, signal?: AbortSignal): Promise<UserDto> {
	return api.get(`/v1/users/${seg(membershipId)}`, userDtoSchema, { signal });
}

/** 201 with the member (or just its `id`, when the caller cannot read it), or 204 (`null`). */
export function createUser(req: CreateUserRequest): Promise<CreateUserResponse | null> {
	return api.postResource('/v1/users', req, createUserResponseSchema);
}

/**
 * Every member write below answers the member as GET returns it (ADR 0074), or `null`: 204, the caller
 * cannot read the member (the write committed; the caller re-reads).
 */
export function deactivateUser(
	membershipId: string,
	body: DeactivateUserRequest
): Promise<UserDto | null> {
	return api.postResource(`/v1/users/${seg(membershipId)}/deactivate`, body, userDtoSchema);
}

export function reactivateUser(membershipId: string): Promise<UserDto | null> {
	return api.postResource(`/v1/users/${seg(membershipId)}/reactivate`, {}, userDtoSchema);
}

export function assignRole(
	membershipId: string,
	body: AssignUserRoleRequest
): Promise<UserDto | null> {
	return api.postResource(`/v1/users/${seg(membershipId)}/roles`, body, userDtoSchema);
}

export function revokeRole(membershipId: string, roleId: string): Promise<UserDto | null> {
	return api.deleteResource(
		`/v1/users/${seg(membershipId)}/roles/${seg(roleId)}`,
		undefined,
		userDtoSchema
	);
}

export function replacePermissionOverrides(
	membershipId: string,
	body: ReplacePermissionOverridesRequest
): Promise<UserDto | null> {
	return api.patchResource(
		`/v1/users/${seg(membershipId)}/permission-overrides`,
		body,
		userDtoSchema
	);
}

export function assignManager(
	membershipId: string,
	body: AssignManagerRequest
): Promise<UserDto | null> {
	return api.putResource(`/v1/users/${seg(membershipId)}/manager`, body, userDtoSchema);
}

export function removeManager(membershipId: string): Promise<UserDto | null> {
	return api.deleteResource(`/v1/users/${seg(membershipId)}/manager`, undefined, userDtoSchema);
}

/**
 * Move every direct report of a leaver to a new manager (ADR 0076 L8), for an active or inactive `userId`.
 * Answers its own envelope, not a member: `moved` (membership ids) and `skipped` (each with why). A new manager
 * Go refuses is a 422 `manager_not_eligible` for the whole call. Without `manager_id` Go uses the effective manager.
 */
export function transferReports(
	membershipId: string,
	body: TransferReportsRequest
): Promise<TransferReportsResult> {
	return api.postJson(
		`/v1/users/${seg(membershipId)}/reports/transfer`,
		body,
		transferReportsResponseSchema
	);
}

/**
 * The member picker (`GET /v1/users/search`, needs crm.leads.assign): ACTIVE members of the effective company
 * whose name contains `q` (2 to 100 characters), best first, at most 20. A hit is `membership_id`,
 * `display_name` and `designation` only: no email, no person id. An empty match is 200 with `members: []`.
 */
export const MEMBER_SEARCH_MIN = 2;
export const MEMBER_SEARCH_MAX = 100;
/** Go measures the text in characters, trimmed: one emoji is one. */
export function memberSearchReady(q: string): boolean {
	const n = [...q.trim()].length;
	return n >= MEMBER_SEARCH_MIN && n <= MEMBER_SEARCH_MAX;
}
export function searchMembers(q: string, signal?: AbortSignal): Promise<SearchMembersResponseDto> {
	return api.get('/v1/users/search', searchMembersResponseSchema, {
		query: { q: q.trim(), limit: 20 },
		signal
	});
}
