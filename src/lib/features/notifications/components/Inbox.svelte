<script lang="ts">
	/**
	 * The signed-in person's inbox: reads the notices a page at a time (while this is mounted, i.e. while the
	 * bell's overlay is open), and wires the panel's events to the three writes. Opening a notice marks it read
	 * (the overlay closes when the page it opened has loaded: `NotificationBell`). A write changes the loaded rows
	 * at the click and re-reads only the badge (`queries.ts`), so focus and the spoken status follow the click.
	 *
	 * The unread count is the bell's own read, handed in: one observer for one value. Without `canManage` (the
	 * caller may read the inbox but not change it, Go's `notifications.inbox.manage`) the rows only open and
	 * nothing is written. A notice about a member opens them in Team as page state (`paneEntryClick`).
	 */
	import type { ResolvedPathname } from '$app/types';
	import { tick } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { paneEntryClick } from '#lib/hooks/index.ts';
	import InboxPanel from './InboxPanel.svelte';
	import type { NoticeGroup } from '../notification-categories.ts';
	import { groupByDay, type InboxRow } from '../view-models.ts';
	import { inboxList, inboxMutations } from '../queries.ts';

	let {
		unread,
		canManage = true,
		onExport
	}: {
		unread: number;
		canManage?: boolean;
		/** An export notice was chosen: the host downloads the file (it outlives this overlay). */
		onExport?: (id: string) => void;
	} = $props();

	/** The kind the inbox is narrowed to; null is All. */
	let kind = $state<NoticeGroup | null>(null);
	const list = inboxList(() => kind);
	const writes = inboxMutations();

	const groups = $derived(groupByDay(list.items));
	let status = $state('');
	let panel = $state<ReturnType<typeof InboxPanel> | null>(null);

	/** A live region says nothing when its text is unchanged: clear it first so a repeated action is heard again. */
	async function announce(message: string): Promise<void> {
		status = '';
		await tick();
		status = message;
	}

	function open(row: InboxRow, event: MouseEvent): void {
		if (canManage && row.unread) writes.markRead.mutate(row.id);
		if (row.exportId) onExport?.(row.exportId);
		// a member opens in Team as page state, never with their id in the URL (rule 10; owner decision 4)
		if (row.href && row.pane)
			paneEntryClick(row.href as ResolvedPathname, row.pane.key, row.pane.id)(event);
	}

	function dismiss(row: InboxRow): void {
		writes.dismiss.mutate(row.id, {
			onSuccess: () => {
				void announce($_('notifications.dismissed'));
				// the row that held focus is gone
				panel?.focusHeading();
			}
		});
	}

	function markAllRead(): void {
		writes.markAllRead.mutate(undefined, {
			onSuccess: () => void announce($_('notifications.allRead'))
		});
	}
</script>

<InboxPanel
	bind:this={panel}
	bind:sentinelRef={list.sentinelRef}
	bind:rootRef={list.rootRef}
	bind:kind
	{groups}
	phase={list.state}
	error={list.error}
	{unread}
	{canManage}
	hasMore={list.hasNextPage}
	loadingMore={list.isFetchingNextPage}
	{status}
	onOpen={open}
	onDismiss={dismiss}
	onMarkAllRead={markAllRead}
	onMore={() => void list.query.fetchNextPage()}
	onRetry={() => void list.query.refetch()}
/>
