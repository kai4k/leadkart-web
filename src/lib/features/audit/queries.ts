/**
 * Query hooks for the audit activity feeds. Both are keyset-paged lists (`createInfiniteList`): the first page on
 * arrival, the rest as the end of the list comes into view. The filters are part of the key, so a different filter
 * is a different list.
 */
import type { LoadTransport } from '#lib/api/bff-client.ts';
import type { Page } from '#lib/api/pagination.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { ActivityParams } from './api';
import type { ActivityDto, ActivityListResponse } from './schemas';

const activityKeys = {
	tenant: (tenantId: string, params?: ActivityParams) =>
		['activity', 'tenant', tenantId, params ?? {}] as const,
	me: () => ['activity', 'me'] as const
};

/** The gateway's page as the list reads a page: a next cursor means there is more. */
function asPage(res: ActivityListResponse): Page<ActivityDto> {
	return res.next_cursor
		? { items: res.items, has_more: true, next_cursor: res.next_cursor }
		: { items: res.items, has_more: false };
}

/** A company's feed; `params` (actor, from, to) is read reactively. Asked only once there is a company. */
export function tenantActivityList(
	tenantId: () => string,
	params: () => ActivityParams | undefined = () => undefined
): InfiniteList<ActivityDto> {
	return createInfiniteList<ActivityDto>({
		read: () => tenantActivityRead(tenantId(), params()),
		enabled: () => Boolean(tenantId())
	});
}

/** One company's feed read for one filter: its key and its page read (the list, and the first screen a load reads). */
export const tenantActivityRead = (
	tenantId: string,
	params: ActivityParams | undefined,
	via?: LoadTransport
) => ({
	queryKey: activityKeys.tenant(tenantId, params),
	queryFn: async ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		asPage(await api.listTenantActivity(tenantId, { ...params, cursor }, signal, via))
});

/** The caller's own feed. */
/** The caller's own feed: its key and its page read (the list, and the first screen a load reads). */
export const myActivityRead = (via?: LoadTransport) => ({
	queryKey: activityKeys.me(),
	queryFn: async ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		asPage(await api.listMyActivity({ cursor }, signal, via))
});

export function myActivityList(): InfiniteList<ActivityDto> {
	return createInfiniteList<ActivityDto>({ read: () => myActivityRead() });
}
