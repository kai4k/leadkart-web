/**
 * Notifications feature barrel: the caller's inbox (`/v1/notifications`). The bell in the top bar shows the unread
 * count and opens the inbox, fetched on idle or that first open (`loadInbox`, through `LazyComponent`), never with
 * the page. The catalogue's pieces (the presentational body, the day grouping) are `notifications-screens.ts`.
 */
export const loadInbox = () => import('./components/Inbox.svelte');
export { unreadCountQuery } from './queries.ts';
export type { InboxGroup, InboxRow } from './view-models.ts';
export type { NotificationDto } from './schemas.ts';
