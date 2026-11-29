/**
 * TanStack Query hooks for the caller's inbox.
 *
 * The badge is ONE cheap read (`unread-count`), kept by the app's defaults: it is fresh for 30 s and is read
 * again when the tab regains focus once stale, and after every mark-read / mark-all / dismiss. Nothing polls.
 * The list is read only while the inbox is open (the panel mounts it), a keyset page at a time.
 *
 * Marking read and dismissing answer 204 and mark-all answers a count, none of them a record, so each write
 * re-reads the two things it moves: the badge and the list.
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api.ts';
import type { NotificationDto } from './schemas.ts';

const notificationKeys = {
	all: queryRoots.notifications,
	count: () => [...queryRoots.notifications, 'unread-count'] as const,
	list: () => [...queryRoots.notifications, 'list'] as const
};

/** The unread count for the bell (and the phone's More entry); off for a signed-out shell. */
export function unreadCountQuery(getEnabled: () => boolean) {
	return createQuery(() => ({
		queryKey: notificationKeys.count(),
		queryFn: ({ signal }: { signal: AbortSignal }) => api.getUnreadCount(signal),
		enabled: getEnabled()
	}));
}

/** Every page of the inbox, newest first, loaded as the panel scrolls. */
export function inboxList(): InfiniteList<NotificationDto> {
	return createInfiniteList<NotificationDto>({
		queryKey: () => notificationKeys.list(),
		queryFn: ({ cursor, signal }) => api.listNotifications({ cursor }, signal)
	});
}

const rereadInbox = () => [notificationKeys.count(), notificationKeys.list()];

/** The three writes of the inbox. A failure reaches the global handler's toast. */
export function inboxMutations() {
	return {
		markRead: createResourceMutation<string>({
			fn: api.markNotificationRead,
			invalidate: rereadInbox
		}),
		markAllRead: createResourceMutation<void, number>({
			fn: () => api.markAllNotificationsRead(),
			invalidate: rereadInbox
		}),
		dismiss: createResourceMutation<string>({
			fn: api.dismissNotification,
			invalidate: rereadInbox
		})
	};
}
