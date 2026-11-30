/**
 * Notifications feature barrel: the caller's inbox (`/v1/notifications`). The bell in the top bar shows the unread
 * count and opens `Inbox`; `InboxPanel` is its presentational body, for the catalogue.
 */
export { default as Inbox } from './components/Inbox.svelte';
export { default as InboxPanel } from './components/InboxPanel.svelte';
export { unreadCountQuery } from './queries.ts';
export { groupByDay } from './view-models.ts';
export type { InboxGroup, InboxRow } from './view-models.ts';
export type { NotificationDto } from './schemas.ts';
