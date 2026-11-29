<script lang="ts">
	/**
	 * The top bar's bell, wired: the unread count (one cheap read, off when nobody is signed in), the inbox in
	 * its glass overlay, and the shell's open state (so the phone's More sheet can open the same overlay). The
	 * overlay closes when a notice has taken the person to its page. Without a session, or while a forced password
	 * change is pending, the bell is the inert one.
	 */
	import { afterNavigate } from '$app/navigation';
	import { session } from '#lib/features/auth/index.ts';
	import { Inbox, unreadCountQuery } from '#lib/features/notifications/index.ts';
	import BellButton from './BellButton.svelte';
	import { getShellContext } from './shell-context.svelte.ts';

	const shell = getShellContext();
	// Go answers every notification route 403 `password_change_required` until the forced change is made, and the
	// shell is still drawn then: the bell waits, inert, like a signed-out one
	const live = $derived(
		session.isAuthenticated && session.capabilities?.must_change_password !== true
	);
	const unread = unreadCountQuery(() => live);
	const count = $derived(live ? (unread.data ?? 0) : 0);

	$effect(() => shell.setUnreadCount(count));
	afterNavigate(() => shell.setInboxOpen(false));
</script>

{#if live}
	<BellButton {count} bind:open={() => shell.inboxOpen, (o) => shell.setInboxOpen(o)}>
		<Inbox />
	</BellButton>
{:else}
	<BellButton />
{/if}
