<script lang="ts">
	/**
	 * The toaster as the root layout mounts it: fetched once the page has started (`LazyComponent`), so svelte-sonner's
	 * toaster stays out of every page's first load. `toast()` is svelte-sonner's own state and works from the start: a
	 * toast posted before the toaster arrives waits in that state and shows when it mounts.
	 *
	 * Such a toast would arrive together with the toaster's live region, and a region is only heard for what changes in
	 * it after it exists. So this live region is in the server's HTML, and on arrival it reads out the toasts that
	 * waited; every later toast is the toaster's own region's. The text is dropped after it has been heard
	 * (`ANNOUNCE_CLEAR_MS`), as established announcers do, so it never lingers as a second copy of a toast.
	 *
	 * A toaster that failed to arrive (offline at start, a deploy replaced its chunk) is asked for again when the browser
	 * is back online or the next toast is posted, so one failed fetch never silences the rest of the session. Its own
	 * failure posts no toast (`quiet`): nobody opened anything, and the toasts that wait are what it will show. The
	 * failure toast is shared by every lazy piece, so dismissing it here would take away a sheet's "Couldn't open that".
	 */
	import { onMount } from 'svelte';
	import { toast, type ToasterProps } from 'svelte-sonner';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';

	// how long the announced text stays in the region (react-aria's LiveAnnouncer default)
	const ANNOUNCE_CLEAR_MS = 7000;

	// the root layout's one setting (the look's mode); the rest is `sonner.svelte`'s own
	let { theme }: { theme?: ToasterProps['theme'] } = $props();

	let started = $state(false);
	// after a failed fetch: the toasts that were waiting then (a new one asks again; back online clears it)
	let failedWith: ReadonlySet<string | number> | null = $state.raw(null);
	// the toaster is wanted once the page has started, and again after a failed fetch when a new toast waits
	const wanted = $derived(
		started && (failedWith === null || toast.getActiveToasts().some((t) => !failedWith?.has(t.id)))
	);
	let waited = $state('');
	let clearTimer: ReturnType<typeof setTimeout> | undefined;
	onMount(() => {
		started = true;
		return () => {
			clearTimeout(clearTimer);
			waited = '';
		};
	});

	function failed() {
		failedWith = new Set(toast.getActiveToasts().map((t) => t.id));
	}

	function arrived() {
		failedWith = null;
		announceWaiting();
	}

	function announceWaiting() {
		waited = toast
			.getActiveToasts()
			.map((t) => (typeof t.title === 'string' ? t.title : ''))
			.filter(Boolean)
			.join('. ');
		clearTimeout(clearTimer);
		clearTimer = setTimeout(() => (waited = ''), ANNOUNCE_CLEAR_MS);
	}
</script>

<svelte:window ononline={() => (failedWith = null)} />
<div role="status" aria-live="polite" class="sr-only" data-slot="toast-announcer">{waited}</div>
<LazyComponent
	load={() => import('./sonner.svelte')}
	when={wanted}
	props={{ theme }}
	onload={arrived}
	onerror={failed}
	quiet
/>
