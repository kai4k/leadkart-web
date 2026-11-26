/**
 * TanStack Query hooks for permission-elevation requests.
 *
 * Two list scopes:
 *   role=requester (default) — the caller's own history
 *   role=approver           — the caller's approval queue
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { CreatePermissionRequest, PermissionRequestDto } from './schemas';
import type { ListRole } from './api';

const permissionRequestsKeys = {
	all: queryRoots.permissionRequests,
	/** The prefix of every list scope (own history, approver queue). */
	lists: () => [...permissionRequestsKeys.all, 'list'] as const,
	list: (role: ListRole = 'requester') => [...permissionRequestsKeys.lists(), role] as const,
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

/** Every page of the caller's requests, loaded as the list scrolls; `getRole` is read reactively. */
export function permissionRequestsInfiniteQuery(
	getRole: () => ListRole = () => 'requester'
): InfiniteList<PermissionRequestDto> {
	return createInfiniteList<PermissionRequestDto>({
		queryKey: () => permissionRequestsKeys.list(getRole()),
		queryFn: ({ cursor, signal }) => api.listPermissionRequests({ role: getRole(), cursor }, signal)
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
 */
export function permissionRequestQueueItemQuery(getId: () => string, getEnabled: () => boolean) {
	return createQuery(() => {
		const id = getId();
		return {
			queryKey: permissionRequestsKeys.queueItem(id),
			queryFn: ({ signal }) => api.findInApproverQueue(id, signal),
			enabled: Boolean(id) && getEnabled()
		};
	});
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
