<script lang="ts">
	/**
	 * The top bar's bell, wired: the unread count (one cheap read, off when nobody is signed in), the inbox in
	 * its glass overlay, and the shell's open state (so the phone's More sheet can open the same overlay). The
	 * overlay closes when a notice has taken the person to its page. Without a session the bell is the inert one.
	 */
	import { afterNavigate } from '$app/navigation';
	import { session } from '#lib/features/auth/index.ts';
	import { Inbox, unreadCountQuery } from '#lib/features/notifications/index.ts';
	import BellButton from './BellButton.svelte';
	import { getShellContext } from './shell-context.svelte.ts';

	const shell = getShellContext();
	const unread = unreadCountQuery(() => session.isAuthenticated);
	const count = $derived(session.isAuthenticated ? (unread.data ?? 0) : 0);

	$effect(() => shell.setUnreadCount(count));
	afterNavigate(() => shell.setInboxOpen(false));
</script>

{#if session.isAuthenticated}
	<BellButton {count} bind:open={() => shell.inboxOpen, (o) => shell.setInboxOpen(o)}>
		<Inbox />
	</BellButton>
{:else}
	<BellButton />
{/if}
