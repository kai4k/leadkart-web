<script lang="ts">
	/**
	 * The tab bar on the contexts AppShell gives it (shell context, bottom slot), with a list's bulk bar beside
	 * it so a test can tick rows and watch the bulk bar take the tab bar's place.
	 */
	import type { ComponentProps } from 'svelte';
	import { BulkActionBar } from '#lib/components/data/index.ts';
	import type { BulkSelection } from '#lib/hooks/index.ts';
	import TabBar from '#lib/layouts/TabBar.svelte';
	import {
		setShellBottomSlot,
		type ShellBottomSlot
	} from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { setShellContext, type ShellContext } from '#lib/layouts/shell-context.svelte.ts';

	let {
		slot,
		shell,
		selection,
		...tabs
	}: {
		slot: ShellBottomSlot;
		shell: ShellContext;
		selection?: BulkSelection<{ id: string }>;
	} & ComponentProps<typeof TabBar> = $props();

	// svelte-ignore state_referenced_locally
	setShellBottomSlot(slot);
	// svelte-ignore state_referenced_locally
	setShellContext(shell);
</script>

<TabBar {...tabs} />
{#if selection}
	<BulkActionBar {selection} actions={[{ id: 'archive', label: 'Archive', onClick: () => {} }]} />
{/if}
