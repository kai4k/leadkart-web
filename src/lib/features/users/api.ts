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
	memberNamesResponseSchema,
	reportingHistoryResponseSchema,
	type MemberName,
	type ReportingChange,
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
/** The whole tenant's member counts by status, sent with the first page whatever `status` is. */
export interface UserStatusCounts {
	active: number;
	inactive: number;
}
export interface UsersRead extends AllPages<UserDto> {
	/** From the first page; absent when Go did not send it. */
	counts?: UserStatusCounts;
}

/**
 * Go's directory filters (ADR 0076 G4d), combined with each other and with `status`: `reports_to` = direct reports
 * of that member, `manager=none` = no manager, `manager=inactive` = reports to a member who has left, `role` = a role id.
 */
export interface UserFilters {
	reports_to?: string;
	manager?: 'none' | 'inactive';
	role?: string;
}

/** GET /v1/users — one cursor page of the members with `status` (default active). The first page carries `status_counts`. */
async function readUsersPage(
	p: CursorParams,
	status: UserStatusFilter,
	signal?: AbortSignal,
	filters: UserFilters = {}
): Promise<{ page: Page<UserDto>; counts?: UserStatusCounts }> {
	const envelope = await api.get('/v1/users', listUsersResponseSchema, {
		query: {
			...cursorQuery(p),
			// Go lists EVERY status for `reports_to` when none is named; the web always names the one it wants.
			status: status === 'active' && !filters.reports_to ? undefined : status,
			reports_to: filters.reports_to,
			manager: filters.manager,
			role: filters.role
		},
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
	status: UserStatusFilter = 'active',
	filters: UserFilters = {}
): Promise<Page<UserDto>> {
	return (await readUsersPage(p, status, signal, filters)).page;
}

/** The whole company's active / inactive counts: the first page of the directory, cut to one row. */
export async function getUserStatusCounts(signal?: AbortSignal): Promise<UserStatusCounts | null> {
	return (await readUsersPage({ page_size: 1 }, 'active', signal)).counts ?? null;
}

/**
 * Every member with `status`, following next_cursor (the directory has no server-side search), and the
 * first page's counts for the status chips. `truncated` = the page cap stopped the read.
 */
export async function listAllUsers(
	status: UserStatusFilter = 'active',
	signal?: AbortSignal,
	filters: UserFilters = {}
): Promise<UsersRead> {
	let counts: UserStatusCounts | undefined;
	const all = await fetchAllPages(
		async (cursor) => {
			const read = await readUsersPage(
				{ cursor, page_size: MAX_PAGE_SIZE },
				status,
				signal,
				filters
			);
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
	// A blank "Reports to" is no manager (and no reason for one): Go would refuse '' as an invalid id.
	const { manager_id, manager_reason, ...member } = req;
	const body = manager_id
		? { ...member, manager_id, ...(manager_reason ? { manager_reason } : {}) }
		: member;
	return api.postResource('/v1/users', body, createUserResponseSchema);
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

/** Go answers 400 `too_many_ids` above this many ids in one `GET /v1/users/names`. */
export const MAX_NAME_IDS = 100;

/**
 * Names for attribution (`GET /v1/users/names`): the id's member, active or not. Batched in Go's limit, each
 * id once; an id Go does not know (or of another company) is simply absent from the map.
 */
export async function getMemberNames(
	ids: readonly string[],
	signal?: AbortSignal
): Promise<Map<string, MemberName>> {
	const unique = [...new Set(ids)];
	const chunks: string[][] = [];
	for (let i = 0; i < unique.length; i += MAX_NAME_IDS)
		chunks.push(unique.slice(i, i + MAX_NAME_IDS));
	// the chunks are independent reads: ask for them together, not one after another
	const answers = await Promise.all(
		chunks.map((chunk) =>
			api.get('/v1/users/names', memberNamesResponseSchema, {
				query: { ids: chunk.join(',') },
				signal
			})
		)
	);
	const out = new Map<string, MemberName>();
	for (const res of answers) for (const n of res.names) out.set(n.id, n);
	return out;
}

/** GET /v1/users/{id}/reporting-history — one keyset page, newest first (the member may have left). */
export async function listReportingHistory(
	membershipId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<ReportingChange>> {
	return toPage(
		await api.get(
			`/v1/users/${seg(membershipId)}/reporting-history`,
			reportingHistoryResponseSchema,
			{
				query: cursorQuery(params),
				signal
			}
		),
		'changes'
	);
}

/**
 * The ASSIGNEE picker (`GET /v1/users/search`, needs crm.leads.assign): the ACTIVE members the caller may assign a
 * lead to (ADR 0076 W5: everyone for a caller who reads all leads, their reporting tree for a team lead or manager,
 * themself otherwise; the bound is inside Go's search, so "no match" is true), whose name contains `q`
 * (2 to 100 characters), best first, at most 20. Every lead and task assignee picker uses it. A hit is `membership_id`,
 * `display_name` and `designation` only: no email, no person id. An empty match is 200 with `members: []`.
 */
export const MEMBER_SEARCH_MIN = 2;
export const MEMBER_SEARCH_MAX = 100;
/** Go measures the text in characters, trimmed: one emoji is one. */
export function memberSearchReady(q: string): boolean {
	const n = [...q.trim()].length;
	return n >= MEMBER_SEARCH_MIN && n <= MEMBER_SEARCH_MAX;
}

/**
 * Who the picker is for: a LEAD's owner (Go's default, gated by `crm.leads.assign`) or a TASK's owner (gated by
 * `tasks.work_items.reassign`, bounded by the tasks scope: an own-scope reassigner may only target themself).
 */
export type MemberSearchPurpose = 'lead' | 'task';

export function searchMembers(
	q: string,
	signal?: AbortSignal,
	purpose: MemberSearchPurpose = 'lead'
): Promise<SearchMembersResponseDto> {
	return api.get('/v1/users/search', searchMembersResponseSchema, {
		// Go's `for=tasks` (4o): the permission and the scope of the task module; the lead search sends nothing extra.
		query: { q: q.trim(), limit: 20, for: purpose === 'task' ? 'tasks' : undefined },
		signal
	});
}
