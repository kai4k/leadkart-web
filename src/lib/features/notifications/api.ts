/**
 * Gateway for the caller's notification inbox (`/v1/notifications`). Recipient scoping is Go's: a caller only
 * ever reads their own. Marking read and dismissing answer 204 (no body); mark-all answers how many it flipped.
 */
import { api } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	listNotificationsResponseSchema,
	markAllReadSchema,
	preferencesSchema,
	unreadCountSchema,
	type NotificationDto,
	type NotificationPreferenceDto,
	type UnreadCount
} from './schemas.ts';

/** One keyset page of the inbox, newest first (Go leaves the dismissed ones out unless `include=dismissed` is asked). */
export async function listNotifications(
	params: CursorParams & { category?: string[] } = {},
	signal?: AbortSignal
): Promise<Page<NotificationDto>> {
	return toPage(
		await api.get('/v1/notifications', listNotificationsResponseSchema, {
			query: { ...cursorQuery(params), category: params.category },
			signal
		}),
		'items'
	);
}

/** The badge: one cheap read. */
export function getUnreadCount(signal?: AbortSignal): Promise<UnreadCount> {
	return api.get('/v1/notifications/unread-count', unreadCountSchema, { signal });
}

export function markNotificationRead(id: string): Promise<void> {
	return api.post(`/v1/notifications/${seg(id)}/read`);
}

/** How many it flipped. */
export async function markAllNotificationsRead(): Promise<number> {
	const body = await api.postJson('/v1/notifications/read-all', {}, markAllReadSchema);
	return body.marked_read;
}

export function dismissNotification(id: string): Promise<void> {
	return api.post(`/v1/notifications/${seg(id)}/dismiss`);
}

/** Every category and whether the caller has muted it. */
export async function listNotificationPreferences(
	signal?: AbortSignal
): Promise<NotificationPreferenceDto[]> {
	const body = await api.get('/v1/notifications/preferences', preferencesSchema, { signal });
	return body.items;
}

export function setNotificationPreference(category: string, muted: boolean): Promise<void> {
	return api.put(`/v1/notifications/preferences/${seg(category)}`, { muted });
}
