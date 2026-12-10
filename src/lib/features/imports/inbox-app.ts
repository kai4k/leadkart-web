/**
 * The Import inbox, fetched when an app's inbox page opens (`src/routes/(app)/ImportInboxRoute.svelte` mounts it with
 * `LazyComponent`): its chunks are the `imports` area of `scripts/size/areas.mjs`, never on an app's first load. Its own
 * code is the `inbox/` folder; this is its one door, as `app.ts` is the wizard's.
 */
export { default as ImportInbox } from './inbox/components/ImportInbox.svelte';
export type { InboxApp } from './inbox/view-models';
