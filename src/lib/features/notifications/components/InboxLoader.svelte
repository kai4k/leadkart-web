<script lang="ts">
	/**
	 * The inbox as the bell mounts it (only while its overlay is open): the inbox itself (`Inbox.svelte`, with its
	 * list, rows and their writes) is loaded on the first open (`createLazyComponent`), so it stays out of every
	 * page's first load.
	 */
	import { createLazyComponent } from '#lib/hooks/use-lazy-component.svelte.ts';

	let { unread, canManage = true }: { unread: number; canManage?: boolean } = $props();

	const inbox = createLazyComponent(() => import('./Inbox.svelte'));
	$effect(() => inbox.load());
</script>

{#if inbox.current}
	<inbox.current {unread} {canManage} />
{/if}
