/**
 * Gateway layer for tenant user management. Tenant scope is the caller's
 * JWT tenant_id — no tenant_id parameter on any call. Every mutation answers the member as GET returns
 * it, or 204 when the caller cannot read it (ADR 0074): the gateway returns the member or `null`.
 */
import { seg } from '#lib/utils/path-segment.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { codeOnField } from '#lib/api/api-errors.ts';
import {
	reactivateUserResponseSchema,
	temporaryPasswordSchema,
	type ReactivateUserAnswer,
	type TemporaryPassword
} from '#lib/features/account-recovery/schemas.ts';
import {
	cursorQuery,
	fetchEveryPage,
	MAX_PAGE_SIZE,
	toPage,
	type CursorParams,
	type Page
} from '#lib/api/pagination.ts';
import {
	listUsersResponseSchema,
	handoverPreviewSchema,
	createUserResponseSchema,
	userDtoSchema,
	searchMembersResponseSchema,
	transferReportsResponseSchema,
	activateUsersResponseSchema,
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
	MarkUserLeftRequest,
	ActivateUsersRequest,
	ActivateUsersResponse,
	HandoverPreview,
	AssignUserRoleRequest,
	ReplacePermissionOverridesRequest,
	AssignManagerRequest,
	SetEmploymentRequest,
	UpdateMemberProfileRequest,
	UserDto,
	UserFilters,
	UserStatusFilter
} from './types';

/** The whole tenant's member counts by status, sent with the first page whatever `status` is. */
export interface UserStatusCounts {
	active: number;
	inactive: number;
	left: number;
}
export interface UsersRead {
	items: UserDto[];
	/** From the first page; absent when Go did not send it. */
	counts?: UserStatusCounts;
}

/** GET /v1/users — one cursor page of the members with `status` (default active). The first page carries `status_counts`. */
async function readUsersPage(
	p: CursorParams,
	status: UserStatusFilter,
	signal?: AbortSignal,
	filters: UserFilters = {},
	via?: LoadTransport
): Promise<{ page: Page<UserDto, UserStatusCounts>; counts?: UserStatusCounts }> {
	const envelope = await api.get('/v1/users', listUsersResponseSchema, {
		query: {
			...cursorQuery(p),
			// Go lists EVERY status for `reports_to` when none is named; the web always names the one it wants.
			status: status === 'active' && !filters.reports_to ? undefined : status,
			q: filters.q,
			reports_to: filters.reports_to,
			manager: filters.manager,
			role: filters.role,
			import_id: filters.import_id,
			department: filters.department,
			employment_type: filters.employment_type,
			sort: filters.sort
		},
		signal,
		via
	});
	const counts = envelope.status_counts;
	return {
		page: toPage(envelope, 'users'),
		counts: counts
			? { active: counts.active, inactive: counts.inactive, left: counts.left }
			: undefined
	};
}

/** One page of the directory; the first carries the whole company's status counts (whatever the filters) as `meta`. */
export async function listUsersPage(
	p: CursorParams,
	signal?: AbortSignal,
	status: UserStatusFilter = 'active',
	filters: UserFilters = {},
	via?: LoadTransport
): Promise<Page<UserDto, UserStatusCounts>> {
	const { page, counts } = await readUsersPage(p, status, signal, filters, via);
	return counts ? { ...page, meta: counts } : page;
}

/**
 * Every member with `status`, following next_cursor, and the
 * first page's counts for the status chips.
 */
export async function listAllUsers(
	status: UserStatusFilter = 'active',
	signal?: AbortSignal,
	filters: UserFilters = {},
	via?: LoadTransport
): Promise<UsersRead> {
	let counts: UserStatusCounts | undefined;
	const items = await fetchEveryPage(
		async (cursor) => {
			const read = await readUsersPage(
				{ cursor, page_size: MAX_PAGE_SIZE },
				status,
				signal,
				filters,
				via
			);
			if (cursor === undefined) counts = read.counts;
			return read.page;
		},
		{ signal }
	);
	return { items, counts };
}

export function getUser(membershipId: string, signal?: AbortSignal): Promise<UserDto> {
	return api.get(`/v1/users/${seg(membershipId)}`, userDtoSchema, { signal });
}

/** 201 with the member (or just its `id`, when the caller cannot read it), or 204 (`null`). */
export function createUser(req: CreateUserRequest): Promise<CreateUserResponse | null> {
	// A blank "Reports to" is no manager (and no reason for one): Go would refuse '' as an invalid id. A blank mobile is none.
	const { manager_id, manager_reason, mobile, ...member } = req;
	const body = {
		...member,
		...(manager_id ? { manager_id, ...(manager_reason ? { manager_reason } : {}) } : {}),
		...(mobile ? { mobile } : {})
	};
	return api.postResource('/v1/users', body, createUserResponseSchema).catch((err: unknown) => {
		// Go names no field on a breached or common temporary password: it is the initial password's
		throw codeOnField(err, 'password_breached', 'password');
	});
}

/**
 * Every member write below answers the member as GET returns it (ADR 0074), or `null`: 204, the caller
 * cannot read the member (the write committed; the caller re-reads).
 */
export function getHandoverPreview(
	membershipId: string,
	signal?: AbortSignal
): Promise<HandoverPreview> {
	return api.get(`/v1/users/${seg(membershipId)}/handover-previews`, handoverPreviewSchema, {
		signal
	});
}

/** Mark a member as left (ADR 0079): the hand-over rides the body (ADR 0077). An active or a switched-off member. */
export function markMemberLeft(
	membershipId: string,
	body: MarkUserLeftRequest
): Promise<UserDto | null> {
	return api.postResource(`/v1/users/${seg(membershipId)}/departures`, body, userDtoSchema);
}

/** Switch an active member off (ADR 0079): they cannot sign in until activated; their work stays with them. */
export function switchOffMember(membershipId: string, reason: string): Promise<UserDto | null> {
	return api.postResource(`/v1/users/${seg(membershipId)}/switch-offs`, { reason }, userDtoSchema);
}

/** Activate switched-off members (chosen ones or all of them): what was activated, skipped and left over. */
export function activateMembers(req: ActivateUsersRequest): Promise<ActivateUsersResponse> {
	return api.postJson('/v1/users/activations', req, activateUsersResponseSchema);
}

/**
 * Re-send a leaver's hand-over that needs attention (ADR 0077, `POST /users/{id}/handover-retries`): idempotent,
 * the member as GET returns it (hand-over running again), or `null` on 204.
 */
export function retryHandover(membershipId: string): Promise<UserDto | null> {
	return api.postResource(`/v1/users/${seg(membershipId)}/handover-retries`, {}, userDtoSchema);
}

/**
 * A company admin brings a member who has left back (ADR 0078, ADR 0079): Go answers `201 {temporary_password}`
 * (`Cache-Control: no-store`), not the member: a fresh temporary password for this company's login (a login is
 * (company, email), ADR 0079 amendment of 2026-12-09), shown ONCE. No command id
 * (Go ignores one on this route). The member is read again by the caller; the password is never stored, logged or replayed.
 */
export function reactivateUser(membershipId: string): Promise<ReactivateUserAnswer> {
	return api.postJson(
		`/v1/users/${seg(membershipId)}/reactivate`,
		{},
		reactivateUserResponseSchema
	);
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

/**
 * A member's profile, replaced whole (`PATCH /v1/users/{id}/profile`): an admin sets another member's mobile with it
 * (lane OW, the Administrator tier: `403 admin_tier_required` below it; `409 mobile_taken` on the field). The member as
 * `GET` returns it, or `null` on 204.
 */
export function updateMemberProfile(
	membershipId: string,
	body: UpdateMemberProfileRequest
): Promise<UserDto | null> {
	return api.patchResource(`/v1/users/${seg(membershipId)}/profile`, body, userDtoSchema);
}

/** The member's joining date and employment type, replaced whole. */
export function setMemberEmployment(
	membershipId: string,
	body: SetEmploymentRequest
): Promise<UserDto | null> {
	return api.putResource(`/v1/users/${seg(membershipId)}/employment-details`, body, userDtoSchema);
}

/**
 * A company admin changes a member's sign-in email (ADR 0078): the member as `GET` returns it, or `null` on 204 (the
 * caller may not read it).
 */
export function changeMemberEmail(membershipId: string, email: string): Promise<UserDto | null> {
	return api.putResource(`/v1/users/${seg(membershipId)}/email`, { email }, userDtoSchema);
}

/**
 * A company admin resets a member's password (ADR 0078): the temporary password, answered ONCE (Go sends
 * `Cache-Control: no-store`, the BFF keeps it so). Never replayed by the web, never logged.
 */
export function resetMemberPassword(membershipId: string): Promise<TemporaryPassword> {
	return api.postJson(
		`/v1/users/${seg(membershipId)}/password-resets`,
		{},
		temporaryPasswordSchema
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
 * (2 to 100 characters, `searchReady` in `#lib/utils/search-text.ts`), best first, at most 20. Every lead and task
 * assignee picker uses it. A hit is `membership_id`, `display_name` and `designation` only: no email, no person id.
 * An empty match is 200 with `members: []`.
 */

/**
 * Who the picker is for: a LEAD's owner (Go's default, gated by `crm.leads.assign`) or a TASK's owner (gated by
 * `tasks.work_items.manage` or `reassign`, bounded by Go's target rule: self, reports and colleagues unless the
 * caller holds `tasks.work_items.assign_outside_team` or reads all tasks).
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
