/**
 * TanStack Query hooks for the caller's inbox.
 *
 * The badge is ONE cheap read (`unread-count`): it is read again every minute while the tab is open and visible (not
 * while it is hidden), when the tab regains focus once stale (fresh for 30 s), when the person navigates once stale
 * (`NotificationBell`), and after every mark-read / mark-all / dismiss. A newest notice (`latest_id`) that changed
 * since the last read also reads the inbox list again when the inbox is open (a closed one is only marked stale).
 * The list is read only while the inbox is open (the panel mounts it), a keyset page at a time.
 *
 * Marking read and dismissing answer 204 and mark-all answers a count: the answer is deterministic, so a write
 * PROJECTS its result into the pages already loaded (the row changes at the click) and re-reads only the badge.
 * The list is marked stale without a re-read, so the next open reads it fresh; re-reading every loaded page
 * after each click would cost (pages + 1) calls per write.
 */
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { createInfiniteList, useOptimisticMutation, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api.ts';
import { categoriesOf, type NoticeGroup } from './notification-categories.ts';
import type { NotificationDto, UnreadCount } from './schemas.ts';
import { withAllRead, withNoticeState, type InboxPages } from './inbox-cache.ts';

const notificationKeys = {
	all: queryRoots.notifications,
	count: () => [...queryRoots.notifications, 'unread-count'] as const,
	list: () => [...queryRoots.notifications, 'list'] as const,
	preferences: () => [...queryRoots.notifications, 'preferences'] as const
};

/** How often the badge asks again while the tab is open and visible. */
const POLL_MS = 60_000;

/** The unread count for the bell; off for a signed-out shell or one the caller may not read. */
export function unreadCountQuery(getEnabled: () => boolean) {
	const qc = useQueryClient();
	return createQuery(() => ({
		queryKey: notificationKeys.count(),
		queryFn: async ({ signal }: { signal: AbortSignal }) => {
			const before = qc.getQueryData<UnreadCount>(notificationKeys.count());
			const now = await api.getUnreadCount(signal);
			// something new arrived: the open inbox shows it (a closed one has no observer, so it is only marked stale)
			if (before && now.latest_id !== before.latest_id) {
				void qc.invalidateQueries({ queryKey: notificationKeys.list() });
			}
			return now;
		},
		select: (body: UnreadCount) => body.unread_count,
		enabled: getEnabled(),
		// the bell reads `isStale` only from its navigation callback, which property tracking would never see change
		notifyOnChangeProps: 'all',
		refetchInterval: POLL_MS,
		// a hidden tab asks nothing: it reads once when shown again (the focus refetch of the app's defaults)
		refetchIntervalInBackground: false
	}));
}

/** Every page of the inbox (or of one kind of it), newest first, loaded as the panel scrolls. */
export function inboxList(
	getKind: () => NoticeGroup | null = () => null
): InfiniteList<NotificationDto> {
	// Go's list leaves dismissed notices out by default (INB-C1), so every row of a page is one to show
	return createInfiniteList<NotificationDto>({
		read: () => {
			const kind = getKind();
			const category = kind ? categoriesOf(kind) : undefined;
			return {
				queryKey: kind ? [...notificationKeys.list(), kind] : notificationKeys.list(),
				queryFn: ({ cursor, signal }) => api.listNotifications({ cursor, category }, signal)
			};
		}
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

export function preferencesQuery() {
	return createQuery(() => ({
		queryKey: notificationKeys.preferences(),
		queryFn: ({ signal }: { signal: AbortSignal }) => api.listNotificationPreferences(signal)
	}));
}

/** One category off or on; 204, so the list is read again. */
export function preferenceMutation() {
	return createResourceMutation<{ category: string; muted: boolean }>({
		fn: ({ category, muted }) => api.setNotificationPreference(category, muted),
		invalidate: () => [notificationKeys.preferences()]
	});
}
