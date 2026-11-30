/**
 * TanStack Query hooks for the caller's inbox.
 *
 * The badge is ONE cheap read (`unread-count`), kept by the app's defaults: it is fresh for 30 s, is read again
 * when the tab regains focus once stale, when the person navigates once stale (`NotificationBell`), and after
 * every mark-read / mark-all / dismiss. Nothing polls.
 * The list is read only while the inbox is open (the panel mounts it), a keyset page at a time.
 *
 * Marking read and dismissing answer 204 and mark-all answers a count: the answer is deterministic, so a write
 * PROJECTS its result into the pages already loaded (the row changes at the click) and re-reads only the badge.
 * The list is marked stale without a re-read, so the next open reads it fresh; re-reading every loaded page
 * after each click would cost (pages + 1) calls per write.
 */
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, useOptimisticMutation, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api.ts';
import type { NotificationDto } from './schemas.ts';
import { showsARow, withAllRead, withNoticeState, type InboxPages } from './view-models.ts';

const notificationKeys = {
	all: queryRoots.notifications,
	count: () => [...queryRoots.notifications, 'unread-count'] as const,
	list: () => [...queryRoots.notifications, 'list'] as const
};

/** The unread count for the bell; off for a signed-out shell or one the caller may not read. */
export function unreadCountQuery(getEnabled: () => boolean) {
	return createQuery(() => ({
		queryKey: notificationKeys.count(),
		queryFn: ({ signal }: { signal: AbortSignal }) => api.getUnreadCount(signal),
		enabled: getEnabled()
	}));
}

/** Every page of the inbox, newest first, loaded as the panel scrolls. */
export function inboxList(): InfiniteList<NotificationDto> {
	// TODO(go-contract: INB-C1): Go's list keeps dismissed notices and `state` takes one value, so "everything but
	// dismissed" cannot be asked for. Until the list leaves them out by default, the view-model drops them and a
	// page that shows nothing stops the auto-loading (the "Show older" button steps on).
	return createInfiniteList<NotificationDto>({
		queryKey: () => notificationKeys.list(),
		queryFn: ({ cursor, signal }) => api.listNotifications({ cursor }, signal),
		continuesAfter: showsARow
	});
}

/**
 * One write of the inbox: `project` rewrites every loaded page at the click (and is rolled back on a failure), the
 * badge is re-read, the list is only marked stale. A failure reaches the global handler's toast.
 */
function inboxWrite<TVars, TData = void>(
	fn: (vars: TVars) => Promise<TData>,
	project: (data: InboxPages, vars: TVars) => InboxPages
) {
	const qc = useQueryClient();
	return useOptimisticMutation<TVars, TData>({
		fn,
		cancelKeys: () => [notificationKeys.count(), notificationKeys.list()],
		onMutate: () => undefined,
		applyOptimistic: () => {},
		rollback: () => {},
		projectInLists: {
			queryKey: () => [notificationKeys.list()],
			project: (data, vars) => project(data as InboxPages, vars)
		},
		invalidate: () => [],
		// not awaited: focus and the spoken status follow the click, not the badge's round trip
		onSuccess: () => {
			void qc.invalidateQueries({ queryKey: notificationKeys.count() });
			void qc.invalidateQueries({ queryKey: notificationKeys.list(), refetchType: 'none' });
		}
	});
}

/** The three writes of the inbox. */
export function inboxMutations() {
	return {
		markRead: inboxWrite<string>(api.markNotificationRead, (data, id) =>
			withNoticeState(data, id, 'read')
		),
		markAllRead: inboxWrite<void, number>(
			() => api.markAllNotificationsRead(),
			(data) => withAllRead(data)
		),
		dismiss: inboxWrite<string>(api.dismissNotification, (data, id) =>
			withNoticeState(data, id, 'dismissed')
		)
	};
}
