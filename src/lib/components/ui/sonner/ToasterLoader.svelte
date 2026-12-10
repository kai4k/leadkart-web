<script lang="ts">
	/**
	 * The toaster as the root layout mounts it: fetched once the page has started (`LazyComponent`), so svelte-sonner's
	 * toaster stays out of every page's first load. `toast()` is svelte-sonner's own state and works from the start: a
	 * toast posted before the toaster arrives waits in that state and shows when it mounts.
	 *
	 * Such a toast would arrive together with the toaster's live region, and a region is only heard for what changes in
	 * it after it exists. So this live region is in the server's HTML, and on arrival it reads out the toasts that
	 * waited; every later toast is the toaster's own region's.
	 */
	import { onMount } from 'svelte';
	import { toast, type ToasterProps } from 'svelte-sonner';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';

	// the root layout's one setting (the look's mode); the rest is `sonner.svelte`'s own
	let { theme }: { theme?: ToasterProps['theme'] } = $props();

	let started = $state(false);
	let waited = $state('');
	onMount(() => (started = true));

	function announceWaiting() {
		waited = toast
			.getActiveToasts()
			.map((t) => (typeof t.title === 'string' ? t.title : ''))
			.filter(Boolean)
			.join('. ');
	}
</script>

<div role="status" aria-live="polite" class="sr-only" data-slot="toast-announcer">{waited}</div>
<LazyComponent
	load={() => import('./sonner.svelte')}
	when={started}
	props={{ theme }}
	onload={announceWaiting}
/>
