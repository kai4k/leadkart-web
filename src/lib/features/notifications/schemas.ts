/**
 * Notification inbox schemas, derived from Go's generated contract (leadkart-go/api/openapi.yaml via
 * `npm run openapi:codegen`); nothing here restates a generated shape.
 *
 * One deliberate widening: `category` is read as a plain string. Go adds categories as modules ship, and a
 * web build that predates one must still show the notice (generically, without a link), never fail the whole
 * inbox on an enum it does not know. `KnownCategory` is the generated list, which keeps the category map
 * (`notification-categories.ts`) exhaustive at compile time.
 */
import { z } from 'zod';
import {
	ListNotificationPreferencesResponse,
	ListNotificationsResponse as ListNotificationsResponseContract,
	MarkAllReadResponse,
	NotificationDto as NotificationDtoContract,
	UnreadCountResponse
} from '#lib/api/generated/contract/notifications.ts';

/** The categories this build was generated with. */
export type KnownCategory = z.output<typeof NotificationDtoContract>['category'];

export const notificationSchema = NotificationDtoContract.extend({ category: z.string() });
export type NotificationDto = z.output<typeof notificationSchema>;

export const listNotificationsResponseSchema = ListNotificationsResponseContract.extend({
	items: z.array(notificationSchema)
});

/** Every category and whether the caller muted it; `category` widened like the notice's. */
export const preferencesSchema = ListNotificationPreferencesResponse.extend({
	items: z.array(
		ListNotificationPreferencesResponse.shape.items.element.extend({ category: z.string() })
	)
});
export type NotificationPreferenceDto = z.output<typeof preferencesSchema>['items'][number];

export const unreadCountSchema = UnreadCountResponse;
export type UnreadCount = z.output<typeof unreadCountSchema>;
export const markAllReadSchema = MarkAllReadResponse;
