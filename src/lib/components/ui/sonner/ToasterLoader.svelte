<script lang="ts">
	/**
	 * The toaster as the root layout mounts it: loaded once the page has started (`createLazyComponent`), so
	 * svelte-sonner's toaster stays out of every page's first load. `toast()` is svelte-sonner's own state and works
	 * from the start: a toast posted before the toaster arrives waits in that state and shows when it mounts.
	 */
	import { onMount } from 'svelte';
	import type { ToasterProps } from 'svelte-sonner';
	import { createLazyComponent } from '#lib/hooks/use-lazy-component.svelte.ts';

	let props: ToasterProps = $props();

	const toaster = createLazyComponent(() => import('./sonner.svelte'));
	onMount(() => toaster.load());
</script>

{#if toaster.current}
	<toaster.current {...props} />
{/if}
