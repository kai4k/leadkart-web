<script lang="ts">
	/**
	 * The signed-in person's inbox: reads the notices a page at a time (while this is mounted, i.e. while the
	 * bell's overlay is open), and wires the panel's events to the three writes. Opening a notice marks it read
	 * (the overlay closes when the page it opened has loaded: `NotificationBell`); the badge and the list re-read after every write (`queries.ts`).
	 */
	import { _ } from 'svelte-i18n';
	import InboxPanel from './InboxPanel.svelte';
	import { groupByDay, type InboxRow } from '../view-models.ts';
	import { inboxList, inboxMutations, unreadCountQuery } from '../queries.ts';

	const list = inboxList();
	const count = unreadCountQuery(() => true);
	const writes = inboxMutations();

	const groups = $derived(groupByDay(list.items));
	let status = $state('');
	let panel = $state<ReturnType<typeof InboxPanel> | null>(null);

	function open(row: InboxRow): void {
		if (row.unread) writes.markRead.mutate(row.id);
	}

	function dismiss(row: InboxRow): void {
		writes.dismiss.mutate(row.id, {
			onSuccess: () => {
				status = $_('notifications.dismissed');
				// the row that held focus is gone
				panel?.focusHeading();
			}
		});
	}

	function markAllRead(): void {
		writes.markAllRead.mutate(undefined, {
			onSuccess: () => {
				status = $_('notifications.allRead');
			}
		});
	}
</script>

<InboxPanel
	bind:this={panel}
	bind:sentinelRef={list.sentinelRef}
	bind:rootRef={list.rootRef}
	{groups}
	phase={list.state}
	error={list.error}
	unread={count.data ?? 0}
	hasMore={list.hasNextPage}
	loadingMore={list.isFetchingNextPage}
	{status}
	onOpen={open}
	onDismiss={dismiss}
	onMarkAllRead={markAllRead}
	onMore={() => void list.query.fetchNextPage()}
	onRetry={() => void list.query.refetch()}
/>
