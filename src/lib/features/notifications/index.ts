/**
 * Notifications feature barrel: the caller's inbox (`/v1/notifications`). The bell in the top bar shows the unread
 * count and opens `Inbox`, which loads the inbox on that first open (`components/InboxLoader.svelte`). The
 * catalogue's pieces (the presentational body, the day grouping) are `app.ts`.
 */
export { default as Inbox } from './components/InboxLoader.svelte';
export { unreadCountQuery } from './queries.ts';
export type { InboxGroup, InboxRow } from './view-models.ts';
export type { NotificationDto } from './schemas.ts';
