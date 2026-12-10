/**
 * TanStack Query hooks for tenant user management.
 *
 * Scope: the BFF auto-injects X-Tenant-Id from the lk_op_tenant cookie
 * when the operator is inside /operator/scope/*. The frontend never
 * sees or passes the tenant identifier — every call here is the
 * scope-agnostic gateway function.
 *
 * Cache discipline: see `#lib/api/mutations.ts` (mutations invalidate, no
 * DTO is written into the cache, the global MutationCache toasts errors).
 */
import type { OneShot } from '#lib/utils/one-shot.ts';
import type { LoadTransport } from '#lib/api/client.ts';
import {
	createQuery,
	keepPreviousData,
	useQueryClient,
	type QueryClient
} from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { ApiError } from '#lib/api/errors.ts';
import { searchReady } from '#lib/utils/search-text.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import * as api from './api';
import type { RecoveryTarget } from '#lib/features/account-recovery/types.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import type { MemberName, ReportingChange } from './schemas';
import { TEAM_PAGE_SIZE } from './view-models-team';
import { handoverPollDelay } from './view-models-handover';
import type {
	CreateUserRequest,
	MarkUserLeftRequest,
	ActivateUsersRequest,
	ReplacePermissionOverridesRequest,
	UserDto,
	UserFilters,
	UserStatusFilter
} from './types';

export const usersKeys = {
	all: queryRoots.users,
	/** `list()` is the prefix of every status read, so one invalidation reaches Active, Inactive and All. */
	list: (status?: UserStatusFilter) =>
		status ? ([...sharedKeys.memberLists(), status] as const) : sharedKeys.memberLists(),
	/** A directory read narrowed by Go's filters: under `list(status)`, so one invalidation still reaches it. */
	filtered: (status: UserStatusFilter, filters: UserFilters) =>
		[...sharedKeys.memberLists(), status, filters] as const,
	/**
	 * Who still reports to a leaver. Beside `list()`, not under it: a write that cannot move it (a role, a new
	 * member) does not re-read it. The writes that can (status, reporting lines) name it.
	 */
	leaverReports: () => [...usersKeys.all, 'leaver-reports'] as const,
	/** Names for attribution: the prefix of every names read. */
	names: sharedKeys.memberNames,
	/** One member's name (`MemberName | null`): the per-id cache behind every names read. */
	name: (id: string) => [...sharedKeys.memberNames(), 'id', id] as const,
	reportingHistory: (id: string) => [...usersKeys.all, 'reporting-history', id] as const,
	/** The prefix of every member's history: a change of reporting lines re-reads them. */
	reportingHistories: () => [...usersKeys.all, 'reporting-history'] as const,
	detail: (id: string) => [...usersKeys.all, 'detail', id] as const,
	/** What marking a member as left would do (ADR 0077): read while the mark-as-left dialog is open. */
	handoverPreview: (id: string) => [...usersKeys.all, 'handover-preview', id] as const,
	/** The prefix of every member detail: a change that moves several members re-reads them all. */
	details: () => [...usersKeys.all, 'detail'] as const,
	membershipSearch: (q: string, purpose: api.MemberSearchPurpose = 'lead') =>
		[...sharedKeys.memberSearches(), purpose, q] as const,
	/** The prefix of every picker search: a status change makes them stale (an inactive member is not offered). */
	membershipSearches: sharedKeys.memberSearches
};

/**
 * Typeahead search for memberships in the current tenant. Used by the
 * lead reassignment Combobox. Gated by `searchReady` (2 to 100 characters, as Go counts them) so the picker
 * doesn't blast the API on every keystroke. TanStack's stale-time
 * cache + `placeholderData: keepPreviousData` deliver the implicit
 * debounce — re-issuing the same key while typing returns instantly
 * from cache and only the trailing distinct query lands a request.
 */
export function membershipSearchQuery(
	getQuery: () => string,
	purpose: api.MemberSearchPurpose = 'lead'
) {
	return createQuery(() => {
		const q = getQuery().trim();
		return {
			queryKey: usersKeys.membershipSearch(q, purpose),
			queryFn: ({ signal }) => api.searchMembers(q, signal, purpose),
			enabled: searchReady(q),
			staleTime: 30_000
		};
	});
}

/** Members of `status` whose name, email, designation or department holds `q` (Go's directory search, one page of 20). */
export function directorySearchQuery(
	getQuery: () => string,
	getStatus: () => UserStatusFilter = () => 'active'
) {
	return createQuery(() => {
		const q = getQuery().trim();
		const status = getStatus();
		return {
			// under `list(status)`: a status change re-reads it with the rest
			queryKey: [...usersKeys.list(status), 'search', q] as const,
			queryFn: async ({ signal }: { signal: AbortSignal }) =>
				(await api.listUsersPage({ page_size: DIRECTORY_HITS }, signal, status, { q })).items,
			enabled: searchReady(q),
			staleTime: 30_000
		};
	});
}
const DIRECTORY_HITS = 20;

/**
 * The members the Team list shows, keyset-paged (Go's `status`, `reports_to`, `manager`, `role`), loaded a page at a
 * time as the list scrolls. `getParams` is read reactively: another filter is another list. Under `list(status)`,
 * so one invalidation of `list()` re-reads it with the rest. The status chips' counts are its `meta` (the whole
 * company's, on every first page): no read of their own.
 */
/** The Team list's read of one status and filters: its key and its page read (the list, and the first screen). */
export const membersRead = (
	{ status, filters }: { status: UserStatusFilter; filters: UserFilters },
	via?: LoadTransport
) => ({
	queryKey: [...usersKeys.list(status), 'pages', filters] as const,
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listUsersPage({ cursor, page_size: TEAM_PAGE_SIZE }, signal, status, filters, via)
});

export function membersList(
	getParams: () => { status: UserStatusFilter; filters: UserFilters }
): InfiniteList<UserDto, api.UserStatusCounts> {
	return createInfiniteList<UserDto, api.UserStatusCounts>({
		queryKey: () => membersRead(getParams()).queryKey,
		queryFn: (ctx) => membersRead(getParams()).queryFn(ctx)
	});
}

/**
 * The members still reporting to a leaver (`GET /users?manager=left`): the Team list's "Manager
 * has left" flag and its "Move reports" counts. Go decides who has left.
 */
/** Who still reports to a leaver (the read behind the "Manager left" flag). */
export const leaverReportsRead = (via?: LoadTransport) => ({
	queryKey: usersKeys.leaverReports(),
	queryFn: ({ signal }: { signal: AbortSignal }) =>
		api.listAllUsers('active', signal, { manager: 'left' }, via)
});

export function leaverReportsQuery(enabled: () => boolean = () => true) {
	return createQuery(() => ({
		...leaverReportsRead(),
		enabled: enabled(),
		select: (r: api.UsersRead) => r.items
	}));
}

/** Every direct report of one member, whatever their status (`GET /users?reports_to=`). */
export function directReportsQuery(getId: () => string | undefined) {
	return createQuery(() => {
		const id = getId() ?? '';
		return {
			queryKey: usersKeys.filtered('all', { reports_to: id }),
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				api.listAllUsers('all', signal, { reports_to: id }),
			enabled: Boolean(id),
			select: (r: api.UsersRead) => r.items
		};
	});
}

/**
 * Names for `ids`, cached PER ID (`['users','names','id',<id>]`, `null` for an id Go does not know, so it is not
 * asked twice): only the ids not cached yet are requested, so a screen that grows (load more, another tab) asks for
 * the new ids and nothing else. An entry marked stale is asked again: deactivate, reactivate and a transfer of
 * reports invalidate `names()` (the name carries the status). Returns every requested id that resolved.
 */
export async function resolveMemberNames(
	qc: QueryClient,
	ids: readonly string[],
	signal?: AbortSignal
): Promise<Map<string, MemberName>> {
	const out = new Map<string, MemberName>();
	const missing: string[] = [];
	for (const id of ids) {
		const key = usersKeys.name(id);
		const cached = qc.getQueryData<MemberName | null>(key);
		if (cached === undefined || qc.getQueryState(key)?.isInvalidated) missing.push(id);
		else if (cached) out.set(id, cached);
	}
	if (missing.length > 0) {
		const found = await api.getMemberNames(missing, signal);
		for (const id of missing) {
			const name = found.get(id) ?? null;
			qc.setQueryData(usersKeys.name(id), name);
			if (name) out.set(id, name);
		}
	}
	return out;
}

/**
 * Names for the ids of one screen (`GET /users/names`), by id; a member who left still resolves. Cached per id and
 * `keepPreviousData`: when the id set grows the names already on screen stay, and only the new ids are fetched.
 */
export function memberNamesQuery(
	getIds: () => readonly string[],
	enabled: () => boolean = () => true
) {
	const qc = useQueryClient();
	return createQuery(() => {
		const ids = [...new Set(getIds())].sort();
		return {
			queryKey: [...usersKeys.names(), 'set', ids] as const,
			queryFn: ({ signal }: { signal: AbortSignal }) => resolveMemberNames(qc, ids, signal),
			enabled: enabled() && ids.length > 0,
			staleTime: 60_000,
			placeholderData: keepPreviousData
		};
	});
}

/** A member's reporting-line history (`GET /users/{id}/reporting-history`), loaded page by page as the list scrolls. */
export function reportingHistoryList(getId: () => string): InfiniteList<ReportingChange> {
	return createInfiniteList<ReportingChange>({
		queryKey: () => usersKeys.reportingHistory(getId()),
		queryFn: ({ cursor, signal }) => api.listReportingHistory(getId(), { cursor }, signal),
		enabled: () => Boolean(getId())
	});
}

/**
 * The member's detail read. When a re-read finds their hand-over in another state (it settled, or needs
 * attention), the lists are marked stale too: the Team list's "Work waiting" flag follows the detail instead of
 * waiting for the next list read (LVR-M16).
 */
function userDetailOptions(qc: QueryClient, id: string) {
	return {
		queryKey: usersKeys.detail(id),
		queryFn: async ({ signal }: { signal: AbortSignal }) => {
			const before = qc.getQueryData<UserDto>(usersKeys.detail(id))?.handover?.status;
			const member = await api.getUser(id, signal);
			if (before && member.handover?.status !== before)
				void qc.invalidateQueries({ queryKey: usersKeys.list() });
			return member;
		},
		enabled: Boolean(id)
	};
}

/**
 * Single-membership detail — GET /v1/users/{membershipId}. A leaver's work moves from the outbox within seconds
 * (ADR 0077): while their hand-over runs it is asked again, less often each time, and never past a cap or once it
 * has settled or needs attention (`handoverPollDelay`).
 */
export function userDetailQuery(getId: () => string) {
	const qc = useQueryClient();
	return createQuery(() => ({
		...userDetailOptions(qc, getId()),
		refetchInterval: (query: { state: { data?: UserDto; dataUpdateCount: number } }) =>
			handoverPollDelay(query.state.data?.handover?.status, query.state.dataUpdateCount)
	}));
}

/**
 * Re-send a leaver's hand-over that needs attention (LVR-I4: a kind of work did not report in time). The answer
 * is the member, hand-over running again, so the detail is written and polled again; the lists re-read.
 */
export function retryHandoverMutation() {
	return createResourceMutation({
		fn: (id: string) => api.retryHandover(id),
		writes: (id, member) => [[usersKeys.detail(id), member]],
		invalidate: () => [usersKeys.list()],
		successToast: 'Hand-over sent again'
	});
}

/** What deactivating the member would do, read while the dialog is open (an empty id reads nothing). */
export function handoverPreviewQuery(getId: () => string | undefined) {
	return createQuery(() => ({
		queryKey: usersKeys.handoverPreview(getId() ?? ''),
		queryFn: ({ signal }: { signal: AbortSignal }) => api.getHandoverPreview(getId() ?? '', signal),
		enabled: Boolean(getId()),
		staleTime: 0
	}));
}

/**
 * The live copy of the member a sheet was opened on. The sheet's `user` is a snapshot (a list row); this
 * reads the member's detail while the sheet is open, and every mutation here refreshes that detail, so
 * the sheet follows them without a reopen. Read fresh on each open (`staleTime: 0`; the sheets stay
 * mounted, so opening changes the key and is no mount): a cached detail older than the row the sheet
 * opened on must not win. `member` is the detail, and the row until the read lands.
 */
export function memberDetailWhileOpen<Row extends { membership_id: string }>(
	isOpen: () => boolean,
	getRow: () => Row | null | undefined
) {
	const qc = useQueryClient();
	const query = createQuery(() => {
		const row = getRow();
		return {
			...userDetailOptions(qc, isOpen() && row ? row.membership_id : ''),
			// a key change is not a mount, so only a zero stale time re-reads on open
			staleTime: 0
		};
	});
	return {
		query,
		get member() {
			return query.data ?? getRow() ?? null;
		}
	};
}

export function createUserMutation() {
	return createResourceMutation({
		// the variables hold a one-shot holder: the typed password does not stay in the mutation cache
		fn: (req: OneShot<CreateUserRequest>) => api.createUser(req.take()),
		invalidate: () => [usersKeys.list()],
		successToast: 'Member added',
		inlineErrors: true
	});
}

// A member write answers the member as GET returns it (ADR 0074) or 204 (`null`): `writes` puts the answer
// into the member's detail, which is re-read only on a 204. The lists that show the member stay in `invalidate`.

export function markMemberLeftMutation() {
	return createResourceMutation({
		fn: ({ id, ...body }: { id: string } & MarkUserLeftRequest) => api.markMemberLeft(id, body),
		writes: ({ id }, member) => [[usersKeys.detail(id), member]],
		// `names()`: the attribution names carry the status ("(left)"), cached per id until marked stale here
		invalidate: () => [
			usersKeys.list(),
			usersKeys.membershipSearches(),
			usersKeys.names(),
			usersKeys.leaverReports()
		],
		successToast: 'Member marked as left',
		inlineErrors: true
	});
}

export function switchOffMemberMutation() {
	return createResourceMutation({
		fn: ({ id, reason }: { id: string; reason: string }) => api.switchOffMember(id, reason),
		writes: ({ id }, member) => [[usersKeys.detail(id), member]],
		invalidate: () => [
			usersKeys.list(),
			usersKeys.membershipSearches(),
			usersKeys.names(),
			usersKeys.leaverReports()
		],
		successToast: 'Member switched off',
		inlineErrors: true
	});
}

/**
 * Activate switched-off members (ADR 0079). The answer is the outcome per member, not a member, so nothing is written:
 * lists, details, names and searches are read again. The result dialog says it, so no toast.
 */
export function activateMembersMutation() {
	return createResourceMutation({
		fn: (req: ActivateUsersRequest) => api.activateMembers(req),
		invalidate: () => [
			usersKeys.list(),
			usersKeys.details(),
			usersKeys.membershipSearches(),
			usersKeys.names(),
			usersKeys.leaverReports()
		],
		successToast: '',
		inlineErrors: true,
		gcTime: 0
	});
}

/**
 * A company admin's account recovery on a member (ADR 0078): the gateway's two calls and the keys a change refreshes
 * (the lists and the names show the address). The shared actions make the mutations from it.
 */
export const memberRecovery: RecoveryTarget<UserDto> = {
	change: (id, email) => api.changeMemberEmail(id, email),
	reset: (id) => api.resetMemberPassword(id),
	detail: usersKeys.detail,
	lists: () => [usersKeys.list(), usersKeys.membershipSearches(), usersKeys.names()]
};

/**
 * Bring a leaver back (ADR 0078, re-review 2). The answer is a one-time temporary password, not the member, so nothing
 * is written into the cache (no `writes`): the member's detail is read again with the lists. The reset dialog shows the
 * password; no toast says it, and the mutation's answer is dropped the moment the dialog lets go (`gcTime: 0`).
 */
export function reactivateUserMutation() {
	const reread = (id: string) => [
		usersKeys.list(),
		usersKeys.membershipSearches(),
		usersKeys.names(),
		usersKeys.leaverReports(),
		usersKeys.detail(id)
	];
	return createResourceMutation({
		fn: (id: string) => api.reactivateUser(id),
		invalidate: reread,
		// 409 user_already_active: nothing was issued, the member was already brought back: read it again
		invalidateOnError: (id, error) =>
			error instanceof ApiError && error.code === 'user_already_active' ? reread(id) : [],
		successToast: '',
		inlineErrors: true,
		gcTime: 0
	});
}

/**
 * Move a leaver's direct reports (ADR 0076 L8). The answer is `{ moved, skipped }`, not a member, so the lists
 * and every member detail (the reports moved) are re-read. The dialog shows the outcome itself (it names each
 * report that stayed), so there is no toast; `inlineErrors` for the 422 it renders.
 */
export function transferReportsMutation() {
	return createResourceMutation({
		fn: ({ id, managerId, reason }: { id: string; managerId?: string; reason: string }) =>
			api.transferReports(id, { manager_id: managerId, reason }),
		invalidate: () => [
			usersKeys.list(),
			usersKeys.details(),
			usersKeys.reportingHistories(),
			usersKeys.names(),
			usersKeys.leaverReports()
		],
		successToast: '',
		inlineErrors: true
	});
}

export function assignRoleMutation() {
	return createResourceMutation({
		fn: ({ id, roleId }: { id: string; roleId: string }) => api.assignRole(id, { role_id: roleId }),
		writes: ({ id }, member) => [[usersKeys.detail(id), member]],
		refreshesCapabilities: true,
		invalidate: () => [usersKeys.list()],
		successToast: 'Role assigned',
		inlineErrors: true
	});
}

export function revokeRoleMutation() {
	return createResourceMutation({
		fn: ({ id, roleId }: { id: string; roleId: string }) => api.revokeRole(id, roleId),
		writes: ({ id }, member) => [[usersKeys.detail(id), member]],
		refreshesCapabilities: true,
		invalidate: () => [usersKeys.list()],
		successToast: 'Role revoked',
		inlineErrors: true
	});
}

export function replacePermissionOverridesMutation() {
	return createResourceMutation({
		fn: ({ id, body }: { id: string; body: ReplacePermissionOverridesRequest }) =>
			api.replacePermissionOverrides(id, body),
		writes: ({ id }, member) => [[usersKeys.detail(id), member]],
		refreshesCapabilities: true,
		invalidate: () => [],
		successToast: 'Permission overrides saved',
		inlineErrors: true
	});
}

export function assignManagerMutation() {
	return createResourceMutation({
		fn: ({ id, managerId, reason }: { id: string; managerId: string; reason?: string }) =>
			api.assignManager(id, { manager_id: managerId, reason: reason || undefined }),
		writes: ({ id }, member) => [[usersKeys.detail(id), member]],
		invalidate: () => [usersKeys.list(), usersKeys.reportingHistories(), usersKeys.leaverReports()],
		successToast: 'Manager assigned',
		inlineErrors: true
	});
}

/** `inlineErrors`: the caller renders the failure itself (the drawer does; the detail tab does not). */
export function removeManagerMutation({ inlineErrors = false }: { inlineErrors?: boolean } = {}) {
	return createResourceMutation({
		fn: (id: string) => api.removeManager(id),
		writes: (id, member) => [[usersKeys.detail(id), member]],
		invalidate: () => [usersKeys.list(), usersKeys.reportingHistories(), usersKeys.leaverReports()],
		successToast: 'Manager removed',
		inlineErrors
	});
}
