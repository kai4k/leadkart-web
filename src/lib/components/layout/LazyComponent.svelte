<script lang="ts" generics="P extends Record<string, unknown>">
	/**
	 * LazyComponent: a component that is fetched when it is first needed, not with the page that names it. `load` is a
	 * dynamic `import()`; nothing is fetched until `when` is true (a sheet: when it is first opened), and the component
	 * stays once it has arrived (closing a sheet does not unmount it, so its close animation and its form state survive).
	 * What the page shows meanwhile is `fallback`. This is how an app keeps its route chunk to what a person sees.
	 */
	import type { Component, Snippet } from 'svelte';

	type Props = {
		load: () => Promise<{ default: Component<P> }>;
		/** the props the loaded component takes */
		props: P;
		/** false holds the fetch back (a sheet that is not open yet) */
		when?: boolean;
		fallback?: Snippet;
	};
	let { load, props, when = true, fallback }: Props = $props();

	let Loaded = $state.raw<Component<P> | null>(null);
	let requested = false;

	$effect(() => {
		if (!when || requested) return;
		requested = true;
		// a chunk that failed to arrive (offline) is asked for again the next time it is needed
		void load()
			.then((m) => (Loaded = m.default))
			.catch(() => (requested = false));
	});
</script>

{#if Loaded}
	<Loaded {...props} />
{:else if fallback}
	{@render fallback()}
{/if}
