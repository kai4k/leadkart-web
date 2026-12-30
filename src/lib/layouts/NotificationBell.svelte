<script lang="ts">
	/**
	 * The top bar's bell, wired: the unread count (one cheap read) and the inbox in its glass overlay, which
	 * closes when a notice has taken the person to its page. The bell lives in the persistent top bar, so a
	 * client-side navigation never remounts it: each navigation re-reads the count when it has gone stale (at
	 * most one read per `staleTime`, only while the person moves about; no timer), and the same key serves every
	 * observer. Without a session or while a forced password change is pending (Go answers each 403) the bell
	 * is the inert one and reads nothing. Your own inbox needs no permission.
	 */
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createExport } from '#lib/hooks/index.ts';
	import { loadInbox, unreadCountQuery } from '#lib/features/notifications/index.ts';
	import LazyComponent, { preloadWhenIdle } from '#lib/components/layout/LazyComponent.svelte';
	import BellButton from './BellButton.svelte';

	/** Another glass overlay is open (the command palette): one overlay at a time, so the inbox closes under it. */
	let { yieldTo = false }: { yieldTo?: boolean } = $props();

	// Go answers every notification route 403 `password_change_required` until the forced change is made, and the
	// shell is still drawn then: the bell waits, inert, like a signed-out one
	const live = $derived(
		session.isAuthenticated && session.capabilities?.must_change_password !== true
	);
	// Dismiss, Mark all read and mark-read-on-open are Go's `notifications.inbox.manage`
	const canManage = $derived(session.can(P.notificationsManage));
	const unread = unreadCountQuery(() => live);
	const count = $derived(live ? (unread.data ?? 0) : 0);

	let open = $state(false);
	// owned here, not by the inbox: choosing a notice closes the overlay, which would stop the download
	const exports = createExport();
	const mayDownload = $derived(
		offers(session.capabilities, 'GET /v1/exports/{id}') &&
			offers(session.capabilities, 'GET /v1/exports/{id}/file')
	);
	function download(id: string): void {
		open = false;
		void exports.open(id);
	}
	$effect(() => {
		if (yieldTo) open = false;
	});

	// the inbox's chunk is fetched on idle, so the first open shows it at once; it never loads with the page
	onMount(() => (live ? preloadWhenIdle(loadInbox) : undefined));

	afterNavigate(() => {
		open = false;
		if (live && unread.isSuccess && unread.isStale && !unread.isFetching) void unread.refetch();
	});
</script>

{#if live}
	<BellButton {count} ready={unread.isSuccess} bind:open>
		<LazyComponent
			load={loadInbox}
			props={{ unread: count, canManage, onExport: mayDownload ? download : undefined }}
			onerror={() => (open = false)}
		/>
	</BellButton>
{:else}
	<BellButton />
{/if}
