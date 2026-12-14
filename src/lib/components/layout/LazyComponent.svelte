<script lang="ts" module>
	/**
	 * Fetch a chunk once the page is idle after it has started, before anyone needs it (an overlay whose first open
	 * should be instant): `LazyComponent`'s `preload`, and an owner that mounts its `LazyComponent` only once open (the
	 * inbox, inside its popover). A failed fetch is forgotten: the browser asks again when it is needed. Stops on unmount.
	 */
	export function preloadWhenIdle(start: () => unknown): () => void {
		const run = () => void Promise.resolve(start()).catch(() => {});
		if (typeof requestIdleCallback === 'function') {
			const id = requestIdleCallback(run, { timeout: 5000 });
			return () => cancelIdleCallback(id);
		}
		const id = setTimeout(run, 2000);
		return () => clearTimeout(id);
	}

	/** The one toast a lazy piece that failed to arrive shows (one id: two failures read as one toast). */
	export const LAZY_FAILED_TOAST = 'lazy-failed';
</script>

<script lang="ts" generics="P extends Record<string, unknown>">
	/**
	 * LazyComponent: a component that is fetched when it is first needed, not with the page that names it. `load` is a
	 * dynamic `import()`; nothing is fetched until `when` is true (a sheet: when it is first opened), and the component
	 * stays once it has arrived (closing a sheet does not unmount it, so its close animation and its form state survive).
	 * What the page shows meanwhile is `fallback`. This is how an app keeps its route chunk to what a person sees, and
	 * how the shell keeps its overlays (the palette, the inbox, the shortcut sheet) and the toaster out of every page's
	 * first load.
	 *
	 * `preload` fetches it once the page is idle after it has started, so a first open is instant (an overlay a person
	 * opens with a key or a click); it still shows only once `when`. A chunk that fails to arrive while it is needed
	 * (offline, a deploy replaced it) says so in a toast and calls `onerror`, where the owner closes what it opened (so
	 * focus goes back to where it was, and the control that opened it works again); it is asked for again the next time
	 * it is needed. So an owner that passes `when` must pass `onerror` (the type holds it), and so must an owner that
	 * mounts it only while open, with no `when` (`NotificationBell`'s popover: the type cannot see it). A piece that is
	 * always shown (a page, a card) is `LazyPage`'s, whose failure offers Try again in place. A failed preload stays
	 * quiet.
	 */
	import { onMount, type Component, type Snippet } from 'svelte';
	import { toast } from 'svelte-sonner';

	type Common = {
		load: () => Promise<{ default: Component<P> }>;
		/** the props the loaded component takes */
		props: P;
		/** fetch it when the page is idle, before it is needed */
		preload?: boolean;
		/** the component has arrived */
		onload?: () => void;
		/** a failure posts no toast: the toaster's own loader, whose failure is nobody's news (and the toast is shared) */
		quiet?: boolean;
		fallback?: Snippet;
	};
	type Props = Common &
		(
			| {
					/** false holds the fetch back (a sheet that is not open yet) */
					when: boolean;
					/** the chunk failed while it was needed: close what was opened for it, so its control works again */
					onerror: () => void;
			  }
			| { when?: undefined; onerror?: () => void }
		);
	let {
		load,
		props,
		when = true,
		preload = false,
		quiet = false,
		onerror,
		onload,
		fallback
	}: Props = $props();

	let Loaded = $state.raw<Component<P> | null>(null);
	// it has been needed once: from then on it stays (a preloaded one shows only once needed)
	let needed = $state(false);
	let requested = false;

	function request() {
		if (requested) return;
		requested = true;
		void load().then(
			(m) => {
				Loaded = m.default;
				onload?.();
			},
			() => {
				requested = false;
				// only a load someone waits for is news; the toast names no chunk
				if (!when) return;
				if (!quiet)
					toast.error("Couldn't open that. Check your connection and try again.", {
						id: LAZY_FAILED_TOAST
					});
				onerror?.();
			}
		);
	}

	$effect(() => {
		if (!when) return;
		needed = true;
		request();
	});

	onMount(() => (preload ? preloadWhenIdle(request) : undefined));
</script>

{#if Loaded && needed}
	<Loaded {...props} />
{:else if fallback}
	{@render fallback()}
{/if}
