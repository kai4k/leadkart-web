/**
 * TanStack Query hooks for permission-elevation requests.
 *
 * Two list scopes:
 *   role=requester (default) — the caller's own history
 *   role=approver           — the caller's approval queue
 */
import {
	createQuery,
	useQueryClient,
	type InfiniteData,
	type QueryClient
} from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/client.ts';
import type { Page } from '#lib/api/pagination.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { paramsKey, type RequestListParams } from '#lib/components/data/request-list-config.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { CreatePermissionRequest, PermissionRequestDto } from './schemas';
import type { ListRole } from './api';

const permissionRequestsKeys = {
	all: queryRoots.permissionRequests,
	/** The prefix of every list scope (own history, approver queue). */
	lists: () => [...permissionRequestsKeys.all, 'list'] as const,
	/** every filtered or sorted read of one box */
	box: (role: ListRole) => [...permissionRequestsKeys.lists(), role] as const,
	list: (role: ListRole, params: RequestListParams) =>
		[...permissionRequestsKeys.box(role), ...paramsKey(params)] as const,
	detail: (id: string) => [...permissionRequestsKeys.all, 'detail', id] as const,
	queueItems: () => [...permissionRequestsKeys.all, 'queue-item'] as const,
	queueItem: (id: string) => [...permissionRequestsKeys.queueItems(), id] as const
};

/**
 * What a decision changes (ADR 0074: it answers the request as GET returns it, or 204 `null`): the answer
 * fills the detail (a 204 re-reads it), and every list and the approver-queue copy re-read.
 */
const decisionCache = {
	writes: (id: string, request: unknown) => [[permissionRequestsKeys.detail(id), request]] as const,
	invalidate: () => [permissionRequestsKeys.lists(), permissionRequestsKeys.queueItems()]
};

/** One box's list read: its key and its page read (the list, and the first screen a load reads). */
export const permissionRequestsRead = (
	role: ListRole,
	via?: LoadTransport,
	params: RequestListParams = {}
) => ({
	queryKey: permissionRequestsKeys.list(role, params),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listPermissionRequests({ ...params, role, cursor }, signal, via)
});

/** Every page of the caller's requests, loaded as the list scrolls; `getRole` is read reactively. */
export function permissionRequestsList(
	getRole: () => ListRole = () => 'requester',
	/** holds the list back while another section of the Approvals app is the open one */
	enabled: () => boolean = () => true,
	getParams: () => RequestListParams = () => ({})
): InfiniteList<PermissionRequestDto, { sort?: string }> {
	return createInfiniteList<PermissionRequestDto, { sort?: string }>({
		read: () => permissionRequestsRead(getRole(), undefined, getParams()),
		enabled
	});
}

export function permissionRequestDetailQuery(getId: () => string) {
	return createQuery(() => {
		const id = getId();
		return {
			queryKey: permissionRequestsKeys.detail(id),
			queryFn: ({ signal }) => api.getPermissionRequest(id, signal),
			enabled: Boolean(id)
		};
	});
}

/**
 * The request as the approver queue lists it (null = not listed: no say over it). Only fetched once
 * the detail says it is a pending request someone else submitted; this is where `can_approve` lives.
 * A request opened from the "Awaiting my decision" box is already on a loaded page of that list, so
 * it is taken from there; only a request opened another way (a notification link) scans the queue.
 */
export function permissionRequestQueueItemQuery(getId: () => string, getEnabled: () => boolean) {
	const qc = useQueryClient();
	return createQuery(() => {
		const id = getId();
		return {
			queryKey: permissionRequestsKeys.queueItem(id),
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				Promise.resolve(loadedInQueue(qc, id) ?? api.findInApproverQueue(id, signal)),
			enabled: Boolean(id) && getEnabled()
		};
	});
}

/** The request on a page of the approver queue already in the cache, if any. */
function loadedInQueue(qc: QueryClient, id: string): PermissionRequestDto | undefined {
	const queues = qc.getQueriesData<InfiniteData<Page<PermissionRequestDto>>>({
		queryKey: permissionRequestsKeys.box('approver')
	});
	for (const page of queues.flatMap(([, queue]) => queue?.pages ?? [])) {
		const hit = page.items.find((r) => r.id === id);
		if (hit) return hit;
	}
	return undefined;
}

export function createPermissionRequestMutation() {
	return createResourceMutation({
		fn: (req: CreatePermissionRequest) => api.createPermissionRequest(req),
		invalidate: () => [permissionRequestsKeys.all],
		successToast: 'Request submitted',
		inlineErrors: true
	});
}

export function approvePermissionRequestMutation() {
	return createResourceMutation({
		fn: ({ id, decision_reason }: { id: string; decision_reason?: string }) =>
			api.approvePermissionRequest(id, decision_reason ? { decision_reason } : {}),
		refreshesCapabilities: true,
		writes: ({ id }, request) => decisionCache.writes(id, request),
		invalidate: decisionCache.invalidate,
		successToast: 'Request approved',
		inlineErrors: true
	});
}

export function denyPermissionRequestMutation() {
	return createResourceMutation({
		fn: ({ id, decision_reason }: { id: string; decision_reason: string }) =>
			api.denyPermissionRequest(id, { decision_reason }),
		writes: ({ id }, request) => decisionCache.writes(id, request),
		invalidate: decisionCache.invalidate,
		successToast: 'Request denied',
		inlineErrors: true
	});
}

export function cancelPermissionRequestMutation() {
	return createResourceMutation({
		fn: (id: string) => api.cancelPermissionRequest(id),
		writes: (id, request) => decisionCache.writes(id, request),
		invalidate: decisionCache.invalidate,
		successToast: 'Request cancelled'
	});
}
