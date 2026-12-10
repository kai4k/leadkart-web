<script lang="ts">
	/**
	 * The command palette as the top bar mounts it on every page: nothing until it first opens, then the palette
	 * (`CommandPalette.svelte`, loaded on that first open; `createLazyComponent`). Its search, its company entry and
	 * its icons stay out of every page's first load.
	 */
	import { createLazyComponent } from '#lib/hooks/use-lazy-component.svelte.ts';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), onOpenChange }: Props = $props();

	const palette = createLazyComponent(() => import('./CommandPalette.svelte'));
	$effect(() => {
		if (open) palette.load();
	});
</script>

{#if palette.current}
	<palette.current bind:open {onOpenChange} />
{/if}
